import { useContext } from 'react';

import { queryOptions, useQuery } from '@tanstack/react-query';
import { reduce } from 'lodash';

import { appId } from '@src/constants';
import { referenceDataDefaults } from '@src/data/queryClient';
import DiscussionContext from '@src/discussions/common/context';
import { getCourseTopicsV3 } from './api';

export function normalizeTopicsV3(topics) {
  const coursewareUnits = reduce(topics, (arrayOfUnits, chapter) => {
    if (chapter?.children) {
      return [
        ...arrayOfUnits,
        ...reduce(chapter.children, (units, sequential) => {
          if (sequential?.children) {
            return [
              ...units,
              ...sequential.children.map((unit) => ({
                ...unit,
                parentId: sequential.id,
                parentTitle: sequential.displayName,
              })),
            ];
          }
          return units;
        }, []),
      ];
    }
    return arrayOfUnits;
  }, []);

  const archivedTopics = reduce(topics, (arrayOfArchivedTopics, topic) => {
    if (topic.id === 'archived') {
      return topic.children;
    }
    return arrayOfArchivedTopics;
  }, []);

  const coursewareTopics = topics.filter((topic) => topic.courseware);
  const nonCoursewareTopics = topics.filter((topic) => !topic.courseware && topic.enabledInContext);
  const nonCoursewareIds = nonCoursewareTopics?.map((topic) => topic.id);

  return {
    topics,
    units: coursewareUnits,
    coursewareTopics,
    nonCoursewareTopics,
    nonCoursewareIds,
    archivedTopics,
  };
}

// What readers get until the topics have loaded.
export const DEFAULT_COURSE_TOPICS_V3 = {
  topics: [],
  coursewareTopics: [],
  nonCoursewareTopics: [],
  nonCoursewareIds: [],
  units: [],
  archivedTopics: [],
};

export const courseTopicsV3Query = (courseId) => queryOptions({
  ...referenceDataDefaults,
  queryKey: [appId, 'topics', 'v3', courseId],
  queryFn: async () => normalizeTopicsV3(await getCourseTopicsV3(courseId)),
});

// For the single fetching owner.  `refetchOnMount` is passed on when given.
export const useCourseTopicsV3Query = (courseId, { enabled = true, refetchOnMount } = {}) => useQuery({
  ...courseTopicsV3Query(courseId),
  enabled,
  ...(refetchOnMount !== undefined && { refetchOnMount }),
});

// Passive reader: never fetches, reads what the owner loaded.
export const useCourseTopicsV3 = () => {
  const { courseId } = useContext(DiscussionContext);
  const { data, isLoading, isSuccess } = useCourseTopicsV3Query(courseId, { enabled: false });
  return {
    ...DEFAULT_COURSE_TOPICS_V3,
    ...data,
    isLoading,
    isSuccess,
  };
};

// Pure functions over the value `useCourseTopicsV3()` returns.

export const getSubsectionUnits = ({ units }, subsectionId) => units?.filter(
  unit => unit.parentId === subsectionId,
);

export const getSubsection = ({ coursewareTopics }, category) => (
  coursewareTopics?.map((topic) => topic?.children)?.flat()?.find((topic) => topic.id === category)
);

export const getArchivedTopic = ({ archivedTopics }, topicId) => (
  archivedTopics?.find((archivedTopic) => archivedTopic.id === topicId)
);

// `filter` is the normalised filter, from `useInContextTopicFilter()`. Returns a falsy
// value (not a list) when the filter is empty.
export const getFilteredTopics = ({ units, nonCoursewareTopics }, filter) => (
  (units && nonCoursewareTopics && filter) && [...units, ...nonCoursewareTopics]?.filter(
    topic => topic.name.toLowerCase().includes(filter),
  )
);

export const getTotalTopicsThreadsCount = ({ units, nonCoursewareTopics }) => (
  (units && nonCoursewareTopics) && [...units, ...nonCoursewareTopics]?.reduce((total, topic) => (
    total + topic.threadCounts.discussion + topic.threadCounts.question
  ), 0)
);

export const getCourseWareThreadsCount = (courseTopics, category) => (
  getSubsectionUnits(courseTopics, category)?.reduce((total, unit) => (
    total + unit.threadCounts.discussion + unit.threadCounts.question
  ), 0)
);
