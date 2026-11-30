import { renderHook, waitFor } from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';

import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import { initializeMockApp } from '@edx/frontend-platform/testing';

import { courseConfigQuery, DEFAULT_CONFIG } from '../discussions/data/apiHooks';
import { courseTopicsQuery, DEFAULT_COURSE_TOPICS } from '../discussions/topics/data/apiHooks';
import { createTestQueryClient, seedQueryData } from '../tests/queryClient';
import { createWrapper } from '../tests/render';
import getBlocksAPIResponse from './__factories__/blocks';
import { getBlocksAPIURL } from './api';
import {
  courseBlocksQuery,
  normaliseCourseBlocks,
  useCourseBlocks,
  useCourseBlocksQuery,
  useCurrentCategoryGrouping,
  useTopicContext,
  useTopicsUnderCategory,
  useUnitSubsection,
} from './apiHooks';

const courseId = 'course-v1:edX+DemoX+Demo_Course';
const username = 'abc123';
const chapterId = 'block-v1:edX+DemoX+Demo_Course+type@chapter+block@interactive_demonstrations';
const sequentialId = 'block-v1:edX+DemoX+Demo_Course+type@sequential+block@19a30717eff543078a5d94ae9d6c18a5';
const verticalId = 'block-v1:edX+DemoX+Demo_Course+type@vertical+block@3dc16db8d14842e38324e95d4030b8a0';
const topicId = '98d8feb5971041a085512ae22b398613';

let axiosMock;
let queryClient;

const renderPassive = (hook) => renderHook(hook, {
  wrapper: createWrapper({ queryClient, discussionContext: { courseId } }),
});

const seedBlocks = () => seedQueryData(
  queryClient,
  courseBlocksQuery(courseId, username).queryKey,
  normaliseCourseBlocks(getBlocksAPIResponse()),
);

const seedConfig = (config) => seedQueryData(
  queryClient,
  courseConfigQuery(courseId).queryKey,
  { ...DEFAULT_CONFIG, ...config },
);

describe('course blocks apiHooks', () => {
  beforeEach(() => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username,
        administrator: true,
        roles: [],
      },
    });
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    queryClient = createTestQueryClient();
  });

  afterEach(() => {
    axiosMock.reset();
  });

  describe('normaliseCourseBlocks', () => {
    it('lists the chapters that have topics', () => {
      const { chapters } = normaliseCourseBlocks(getBlocksAPIResponse());

      expect(chapters).toEqual([
        'block-v1:edX+DemoX+Demo_Course+type@chapter+block@interactive_demonstrations',
        'block-v1:edX+DemoX+Demo_Course+type@chapter+block@graded_interactions',
        'block-v1:edX+DemoX+Demo_Course+type@chapter+block@social_integration',
        'block-v1:edX+DemoX+Demo_Course+type@chapter+block@1414ffd5143b4b508f739b563ab468b7',
      ]);
    });

    it('maps every topic to its place in the course', () => {
      const { topics } = normaliseCourseBlocks(getBlocksAPIResponse());

      expect(Object.keys(topics)).toHaveLength(30);
      expect(topics[topicId]).toEqual({
        chapterName: 'Example Week 1: Getting Started',
        unitLink: `http://localhost:18000/courses/course-v1:edX+DemoX+Demo_Course/jump_to/${verticalId}`,
        unitName: 'Videos on edX',
        verticalName: 'Lesson 1 - Getting Started',
      });
      Object.values(topics).forEach(topic => {
        expect(topic.chapterName).not.toEqual(undefined);
        expect(topic.unitName).not.toEqual(undefined);
        expect(topic.verticalName).not.toEqual(undefined);
        expect(topic.unitLink).not.toEqual(undefined);
      });
    });

    it('links blocks to their parents and lists the topics under each', () => {
      const { blocks } = normaliseCourseBlocks(getBlocksAPIResponse());

      expect(blocks[verticalId].parent).toEqual(sequentialId);
      expect(blocks[sequentialId].parent).toEqual(chapterId);
      expect(blocks[verticalId].topics).toEqual([topicId]);
      expect(blocks[chapterId].topics).toContain(topicId);
    });
  });

  describe('courseBlocksQuery', () => {
    it('fetches and normalises the blocks', async () => {
      axiosMock.onGet(getBlocksAPIURL()).reply(200, getBlocksAPIResponse());

      const data = await queryClient.fetchQuery(courseBlocksQuery(courseId, username));

      expect(data).toEqual(normaliseCourseBlocks(getBlocksAPIResponse()));
      expect(axiosMock.history.get[0].params).toEqual(expect.objectContaining({ course_id: courseId, username }));
    });

    it('fails once on a 403', async () => {
      axiosMock.onGet(getBlocksAPIURL()).reply(403, {});

      await expect(queryClient.fetchQuery(courseBlocksQuery(courseId, username))).rejects.toThrow();
      expect(axiosMock.history.get).toHaveLength(1);
    });

    it('retries a network error', async () => {
      axiosMock.onGet(getBlocksAPIURL()).networkError();

      await expect(queryClient.fetchQuery(courseBlocksQuery(courseId, username))).rejects.toThrow();
      expect(axiosMock.history.get).toHaveLength(4);
    });
  });

  describe('useCourseBlocks', () => {
    it('is empty, without fetching, until the blocks load', () => {
      const { result } = renderPassive(() => useCourseBlocks());

      expect(result.current).toEqual({ blocks: {}, topics: {}, chapters: [] });
      expect(axiosMock.history.get).toHaveLength(0);
    });

    it('reads what the owner fetched for the current user', async () => {
      axiosMock.onGet(getBlocksAPIURL()).reply(200, getBlocksAPIResponse());

      const { result } = renderPassive(() => {
        useCourseBlocksQuery(courseId, username);
        return useCourseBlocks();
      });

      await waitFor(() => expect(result.current.chapters).toHaveLength(4));
      expect(axiosMock.history.get).toHaveLength(1);
    });

    it('does not fetch when the owner is disabled', () => {
      renderPassive(() => useCourseBlocksQuery(courseId, username, { enabled: false }));

      expect(axiosMock.history.get).toHaveLength(0);
    });
  });

  describe('useTopicContext', () => {
    it('returns the topic context', () => {
      seedBlocks();

      const { result } = renderPassive(() => useTopicContext(topicId));

      expect(result.current.unitName).toEqual('Videos on edX');
    });

    it('returns undefined before the blocks load', () => {
      const { result } = renderPassive(() => useTopicContext(topicId));

      expect(result.current).toBeUndefined();
    });
  });

  describe('useUnitSubsection', () => {
    it('returns a function that finds the parent of a block', () => {
      seedBlocks();

      const { result } = renderPassive(() => useUnitSubsection());

      expect(result.current(verticalId).id).toEqual(sequentialId);
      expect(result.current('unknown')).toBeUndefined();
    });
  });

  describe('useCurrentCategoryGrouping', () => {
    it('returns the subsection of a unit when grouping at subsection', () => {
      seedBlocks();
      seedConfig({ provider: 'openedx', groupAtSubsection: true });

      const { result } = renderPassive(() => useCurrentCategoryGrouping(verticalId));

      expect(result.current).toEqual(sequentialId);
    });

    it.each([
      ['not grouping at subsection', { provider: 'openedx', groupAtSubsection: false }, verticalId],
      ['the legacy provider', { provider: 'legacy', groupAtSubsection: true }, verticalId],
      ['not a unit', { provider: 'openedx', groupAtSubsection: true }, sequentialId],
    ])('returns the category itself for %s', (_, config, category) => {
      seedBlocks();
      seedConfig(config);

      const { result } = renderPassive(() => useCurrentCategoryGrouping(category));

      expect(result.current).toEqual(category);
    });
  });

  describe('useTopicsUnderCategory', () => {
    const seedTopics = () => seedQueryData(queryClient, courseTopicsQuery(courseId).queryKey, {
      ...DEFAULT_COURSE_TOPICS,
      categoryIds: ['Week 1'],
      topicsInCategory: { 'Week 1': ['topic-1', 'topic-2'] },
    });

    it('reads the v1 topics for the legacy provider', () => {
      seedConfig({ provider: 'legacy' });
      seedBlocks();
      seedTopics();

      const { result } = renderPassive(() => useTopicsUnderCategory('Week 1'));

      expect(result.current).toEqual(['topic-1', 'topic-2']);
    });

    it('reads the blocks for the openedx provider', () => {
      seedConfig({ provider: 'openedx' });
      seedBlocks();
      seedTopics();

      const { result } = renderPassive(() => useTopicsUnderCategory(verticalId));

      expect(result.current).toEqual([topicId]);
    });

    it.each([
      ['legacy', 'Week 1'],
      ['openedx', verticalId],
    ])('is undefined for the %s provider until its data loads', (provider, category) => {
      seedConfig({ provider });

      const { result } = renderPassive(() => useTopicsUnderCategory(category));

      expect(result.current).toBeUndefined();
      expect(axiosMock.history.get).toHaveLength(0);
    });

    it('is undefined for an unknown category', () => {
      seedConfig({ provider: 'openedx' });
      seedBlocks();

      const { result } = renderPassive(() => useTopicsUnderCategory('unknown'));

      expect(result.current).toBeUndefined();
    });
  });
});
