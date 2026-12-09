import { useContext } from 'react';

import { queryOptions, useQuery } from '@tanstack/react-query';

import { camelCaseObject } from '@openedx/frontend-base';

import { appId } from '@src/constants';
import { referenceDataDefaults } from '@src/data/queryClient';
import DiscussionContext from '@src/discussions/common/context';
import { getCourseTopics } from './api';

export function normaliseTopics(data) {
  const topicsInCategory = {};
  const topics = {};
  const categoryIds = [];
  data.coursewareTopics.forEach(category => {
    topicsInCategory[category.name] = category.children.map(topic => {
      topics[topic.id] = { ...topic, categoryId: category.name };
      return topic.id;
    });
    categoryIds.push(category.name);
  });
  const nonCoursewareIds = data.nonCoursewareTopics.map(topic => {
    topics[topic.id] = topic;
    return topic.id;
  });
  return {
    categoryIds, topicsInCategory, topics, nonCoursewareIds,
  };
}

// What readers get until the topics have loaded.
export const DEFAULT_COURSE_TOPICS = {
  topics: {},
  nonCoursewareIds: [],
  categoryIds: [],
  topicsInCategory: {},
};

export const courseTopicsQuery = (courseId) => queryOptions({
  ...referenceDataDefaults,
  queryKey: [appId, 'topics', 'v1', courseId],
  queryFn: async () => normaliseTopics(camelCaseObject(await getCourseTopics(courseId))),
});

// For the single fetching owner.  `refetchOnMount` is passed on when given.
export const useCourseTopicsQuery = (courseId, { enabled = true, refetchOnMount } = {}) => useQuery({
  ...courseTopicsQuery(courseId),
  enabled,
  ...(refetchOnMount !== undefined && { refetchOnMount }),
});

// Passive reader: never fetches, reads what the owner loaded.
export const useCourseTopics = () => {
  const { courseId } = useContext(DiscussionContext);
  const { data, isLoading, isSuccess } = useCourseTopicsQuery(courseId, { enabled: false });
  return {
    ...DEFAULT_COURSE_TOPICS,
    ...data,
    isLoading,
    isSuccess,
  };
};

// Pure functions over the value `useCourseTopics()` returns.

export const getTopic = (courseTopics, topicId) => courseTopics.topics[topicId];

export const getTopicsById = (courseTopics, topicIds) => (
  topicIds.map(topicId => courseTopics.topics[topicId]).filter(Boolean)
);

export const getTopicsInCategoryIds = (courseTopics, categoryId) => (
  courseTopics.topicsInCategory[categoryId] || []
);

export const getTopicsInCategory = (courseTopics, categoryId) => (
  courseTopics.topicsInCategory[categoryId]?.map(id => courseTopics.topics[id]) || []
);

export const getCoursewareTopics = ({ categoryIds, topicsInCategory, topics }) => (
  categoryIds.map(category => ({
    id: category,
    name: category,
    topics: topicsInCategory[category].map(id => topics[id]),
  }))
);

export const getNonCoursewareTopics = (courseTopics) => (
  courseTopics.nonCoursewareIds?.map(id => courseTopics.topics[id]) || []
);
