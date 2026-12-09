import { useCallback, useContext } from 'react';

import { camelCaseObject, SiteContext } from '@openedx/frontend-base';
import { queryOptions, useQuery } from '@tanstack/react-query';

import { appId } from '@src/constants';
import DiscussionContext from '@src/discussions/common/context';
import { useCourseConfig } from '@src/discussions/data/apiHooks';
import { useCourseTopics } from '@src/discussions/topics/data/apiHooks';
import { getCourseBlocks } from './api';
import { DiscussionProvider } from './constants';
import { referenceDataDefaults } from './queryClient';

export function normaliseCourseBlocks({
  root,
  blocks,
}) {
  // This normalisation code is goes through the block structure and converts it
  // to a format that's easier for the app to use.
  // It does a couple of things:
  // 1. It creates record of all topic ids, and their position in the course
  //    structure, i.e. their section, sub-section, and unit.
  // 2. It keeps a record of all the topic ids under each part of the course. So
  //    the app can easily query all the topic ids under any section, subsection
  //    so it can display posts from all of them if needed.
  // 3. It creates a list of chapters/sections so there is a place to start
  //    navigating the course structure.
  const topics = {};
  const chapters = [];
  const blockData = {};
  blocks[root].children?.forEach(chapterId => {
    const chapterData = camelCaseObject(blocks[chapterId]);
    chapterData.parent = root;
    blockData[chapterId] = chapterData;
    chapterData.topics = [];

    blocks[chapterId].children?.forEach(sequentialId => {
      blockData[sequentialId] = camelCaseObject(blocks[sequentialId]);
      blockData[sequentialId].parent = chapterId;
      blockData[sequentialId].topics = [];

      blocks[sequentialId].children?.forEach(verticalId => {
        blockData[verticalId] = camelCaseObject(blocks[verticalId]);
        blockData[verticalId].parent = sequentialId;
        blockData[verticalId].topics = [];
        const { discussionsId } = blockData[verticalId];

        if (discussionsId) {
          chapterData.topics.push(blockData[verticalId].discussionsId);
          blockData[sequentialId].topics.push(blockData[verticalId].discussionsId);
          blockData[verticalId].topics.push(blockData[verticalId].discussionsId);
          topics[discussionsId] = {
            chapterName: blockData[chapterId].displayName,
            verticalName: blockData[sequentialId].displayName,
            unitName: blockData[verticalId].displayName,
            unitLink: blockData[verticalId].lmsWebUrl,
          };
        } else {
          blocks[verticalId].children?.forEach(discussionId => {
            const discussion = camelCaseObject(blocks[discussionId]);
            const { topicId } = discussion.studentViewData || {};
            if (topicId) {
              blockData[discussionId] = discussion;
              // Add this topic id to the list of topics for the current chapter, sequential, and vertical
              chapterData.topics.push(topicId);
              blockData[sequentialId].topics.push(topicId);
              blockData[verticalId].topics.push(topicId);
              // Store the topic's context in the course in a map
              topics[topicId] = {
                chapterName: blockData[chapterId].displayName,
                verticalName: blockData[sequentialId].displayName,
                unitName: blockData[verticalId].displayName,
                unitLink: blockData[verticalId].lmsWebUrl,
              };
            }
          });
        }
      });
    });
    if (chapterData.topics.length > 0) {
      chapters.push(chapterData.id);
    }
  });
  return {
    chapters,
    blocks: blockData,
    topics,
  };
}

export const courseBlocksQuery = (courseId, username) => queryOptions({
  ...referenceDataDefaults,
  queryKey: [appId, 'blocks', courseId, username],
  queryFn: async () => normaliseCourseBlocks(await getCourseBlocks(courseId, username)),
});

/**
 * The course blocks query, for its single fetching owner.  `refetchOnMount` is passed on when given.
 */
export const useCourseBlocksQuery = (courseId, username, { enabled = true, refetchOnMount } = {}) => useQuery({
  ...courseBlocksQuery(courseId, username),
  enabled,
  ...(refetchOnMount !== undefined && { refetchOnMount }),
});

const EMPTY_COURSE_BLOCKS = {
  blocks: {},
  topics: {},
  chapters: [],
};

/**
 * Passive reader of the current course's normalised blocks.
 * @returns {{blocks: Object, topics: Object, chapters: string[]}} empty until loaded.
 */
export const useCourseBlocks = () => {
  const { courseId } = useContext(DiscussionContext);
  const { authenticatedUser } = useContext(SiteContext);
  const { data } = useCourseBlocksQuery(courseId, authenticatedUser?.username, { enabled: false });
  return data ?? EMPTY_COURSE_BLOCKS;
};

/**
 * The position of a topic in the course: `{ chapterName, verticalName, unitName, unitLink }`.
 */
export const useTopicContext = (topicId) => useCourseBlocks().topics[topicId];

/**
 * A function that returns the parent block of the given block key.
 */
export const useUnitSubsection = () => {
  const { blocks } = useCourseBlocks();
  return useCallback(key => blocks[blocks[key]?.parent], [blocks]);
};

/**
 * If subsection grouping is enabled and `category` is a unit, its subsection. Otherwise `category`.
 */
export const useCurrentCategoryGrouping = (category) => {
  const { provider, groupAtSubsection } = useCourseConfig();
  const { blocks } = useCourseBlocks();
  return (provider !== 'openedx' || !groupAtSubsection || blocks[category]?.type !== 'vertical')
    ? category
    : blocks[category].parent;
};

/**
 * The ids of the topics under a category: from the v1 topics for the legacy provider,
 * otherwise from the course blocks. `undefined` until that data has loaded.
 */
export const useTopicsUnderCategory = (category) => {
  const { provider } = useCourseConfig();
  const { blocks } = useCourseBlocks();
  const { topicsInCategory } = useCourseTopics();
  return provider === DiscussionProvider.LEGACY
    ? topicsInCategory?.[category]
    : blocks[category]?.topics;
};
