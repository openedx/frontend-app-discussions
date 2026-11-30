import { renderHook, waitFor } from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { Factory } from 'rosie';

import { camelCaseObject } from '@edx/frontend-platform';
import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import { initializeMockApp } from '@edx/frontend-platform/testing';

import { APP_ID } from '../../../data/queryClient';
import { createTestQueryClient, seedQueryData } from '../../../tests/queryClient';
import { createWrapper } from '../../../tests/render';
import { getCourseTopicsApiUrl } from './api';
import {
  courseTopicsQuery,
  getCoursewareTopics,
  getNonCoursewareTopics,
  getTopic,
  getTopicsById,
  getTopicsInCategory,
  getTopicsInCategoryIds,
  normaliseTopics,
  useCourseTopics,
  useCourseTopicsQuery,
} from './apiHooks';

import './__factories__';

const courseId = 'course-v1:edX+TestX+Test_Course';
const topicsUrl = `${getCourseTopicsApiUrl()}${courseId}`;

let axiosMock;

const buildResponse = () => ({
  courseware_topics: Factory.buildList('category', 2),
  non_courseware_topics: Factory.buildList('topic', 3, {}, { topicPrefix: 'ncw-' }),
});

describe('normaliseTopics', () => {
  it('indexes topics by id and groups courseware topics by category', () => {
    const data = normaliseTopics({
      coursewareTopics: [
        { name: 'cat-a', children: [{ id: 't1', name: 'one' }, { id: 't2', name: 'two' }] },
        { name: 'cat-b', children: [] },
      ],
      nonCoursewareTopics: [{ id: 'n1', name: 'general' }],
    });

    expect(data).toEqual({
      categoryIds: ['cat-a', 'cat-b'],
      topicsInCategory: { 'cat-a': ['t1', 't2'], 'cat-b': [] },
      topics: {
        t1: { id: 't1', name: 'one', categoryId: 'cat-a' },
        t2: { id: 't2', name: 'two', categoryId: 'cat-a' },
        n1: { id: 'n1', name: 'general' },
      },
      nonCoursewareIds: ['n1'],
    });
  });
});

describe('Topics v1 api hooks', () => {
  beforeEach(() => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3, username: 'abc123', administrator: true, roles: [],
      },
    });
    Factory.resetAll();
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
  });

  afterEach(() => {
    axiosMock.reset();
  });

  it('uses a key under the app id', () => {
    expect(courseTopicsQuery(courseId).queryKey).toEqual([APP_ID, 'topics', 'v1', courseId]);
  });

  it('fetches and normalises the topics', async () => {
    const response = buildResponse();
    axiosMock.onGet(topicsUrl).reply(200, response);
    const queryClient = createTestQueryClient();

    const { result } = renderHook(() => useCourseTopicsQuery(courseId), {
      wrapper: createWrapper({ queryClient }),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(normaliseTopics(camelCaseObject(response)));
    expect(result.current.data.categoryIds).toEqual(['category-1', 'category-2']);
    expect(result.current.data.nonCoursewareIds).toHaveLength(3);
    expect(result.current.data.topicsInCategory['category-1']).toHaveLength(4);
    expect(axiosMock.history.get).toHaveLength(1);
  });

  it('does not fetch when disabled', async () => {
    axiosMock.onGet(topicsUrl).reply(200, buildResponse());
    const queryClient = createTestQueryClient();

    const { result } = renderHook(() => useCourseTopicsQuery(courseId, { enabled: false }), {
      wrapper: createWrapper({ queryClient }),
    });

    expect(result.current.isLoading).toBe(false);
    expect(axiosMock.history.get).toHaveLength(0);
  });

  it('does not retry a 403', async () => {
    axiosMock.onGet(topicsUrl).reply(403);
    const queryClient = createTestQueryClient();

    const { result } = renderHook(() => useCourseTopicsQuery(courseId), {
      wrapper: createWrapper({ queryClient }),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(axiosMock.history.get).toHaveLength(1);
  });

  describe('useCourseTopics', () => {
    it('returns the defaults without fetching while nothing is cached', () => {
      const queryClient = createTestQueryClient();

      const { result } = renderHook(() => useCourseTopics(), {
        wrapper: createWrapper({ queryClient, discussionContext: { courseId } }),
      });

      expect(result.current).toEqual({
        topics: {},
        nonCoursewareIds: [],
        categoryIds: [],
        topicsInCategory: {},
        isLoading: false,
        isSuccess: false,
      });
      expect(axiosMock.history.get).toHaveLength(0);
    });

    it('reads the cached topics of the current course', async () => {
      const queryClient = createTestQueryClient();
      const data = normaliseTopics(camelCaseObject(buildResponse()));
      seedQueryData(queryClient, courseTopicsQuery(courseId).queryKey, data);

      const { result } = renderHook(() => useCourseTopics(), {
        wrapper: createWrapper({ queryClient, discussionContext: { courseId } }),
      });

      expect(result.current).toEqual({ ...data, isLoading: false, isSuccess: true });
    });

    it('updates when the owner finishes loading', async () => {
      axiosMock.onGet(topicsUrl).reply(200, buildResponse());
      const queryClient = createTestQueryClient();

      const { result } = renderHook(() => {
        useCourseTopicsQuery(courseId);
        return useCourseTopics();
      }, {
        wrapper: createWrapper({ queryClient, discussionContext: { courseId } }),
      });

      expect(result.current.isLoading).toBe(true);
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.categoryIds).toHaveLength(2);
      expect(axiosMock.history.get).toHaveLength(1);
    });
  });
});

describe('Topics v1 pure functions', () => {
  const courseTopics = normaliseTopics({
    coursewareTopics: [
      { name: 'cat-a', children: [{ id: 't1', name: 'one' }, { id: 't2', name: 'two' }] },
    ],
    nonCoursewareTopics: [{ id: 'n1', name: 'general' }, { id: 'n2', name: 'other' }],
  });
  const empty = {
    topics: {}, nonCoursewareIds: [], categoryIds: [], topicsInCategory: {},
  };

  it('getTopic finds a topic by id', () => {
    expect(getTopic(courseTopics, 't2')).toEqual({ id: 't2', name: 'two', categoryId: 'cat-a' });
    expect(getTopic(courseTopics, 'missing')).toBeUndefined();
  });

  it('getTopicsById keeps only the topics it knows, in order', () => {
    expect(getTopicsById(courseTopics, ['n2', 'missing', 't1']).map(t => t.id)).toEqual(['n2', 't1']);
  });

  it('getTopicsInCategoryIds returns the ids or an empty list', () => {
    expect(getTopicsInCategoryIds(courseTopics, 'cat-a')).toEqual(['t1', 't2']);
    expect(getTopicsInCategoryIds(courseTopics, 'missing')).toEqual([]);
  });

  it('getTopicsInCategory returns the topics or an empty list', () => {
    expect(getTopicsInCategory(courseTopics, 'cat-a').map(t => t.id)).toEqual(['t1', 't2']);
    expect(getTopicsInCategory(courseTopics, 'missing')).toEqual([]);
  });

  it('getCoursewareTopics groups the topics by category', () => {
    expect(getCoursewareTopics(courseTopics)).toEqual([{
      id: 'cat-a',
      name: 'cat-a',
      topics: [courseTopics.topics.t1, courseTopics.topics.t2],
    }]);
    expect(getCoursewareTopics(empty)).toEqual([]);
  });

  it('getNonCoursewareTopics returns the non-courseware topics', () => {
    expect(getNonCoursewareTopics(courseTopics).map(t => t.id)).toEqual(['n1', 'n2']);
    expect(getNonCoursewareTopics(empty)).toEqual([]);
  });
});
