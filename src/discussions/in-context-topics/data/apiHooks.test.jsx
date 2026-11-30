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
  courseTopicsV3Query,
  getArchivedTopic,
  getCourseWareThreadsCount,
  getFilteredTopics,
  getSubsection,
  getSubsectionUnits,
  getTotalTopicsThreadsCount,
  normalizeTopicsV3,
  useCourseTopicsV3,
  useCourseTopicsV3Query,
} from './apiHooks';

import './__factories__';

const courseId = 'course-v1:edX+DemoX+Demo_Course';
const topicsUrl = `${getCourseTopicsApiUrl()}${courseId}`;

let axiosMock;

// One general topic, two sections and the archive.
const buildResponse = () => Factory.buildList('topic', 1, null, {
  topicPrefix: 'noncourseware-topic',
  enabledInContext: true,
  topicNamePrefix: 'general-topic',
  usageKey: '',
  courseware: false,
  discussionCount: 1,
  questionCount: 1,
}).concat(Factory.buildList('section', 2, null, { topicPrefix: 'courseware' }))
  .concat(Factory.buildList('archived-topics', 2, null));

const DEFAULTS = {
  topics: [],
  coursewareTopics: [],
  nonCoursewareTopics: [],
  nonCoursewareIds: [],
  units: [],
  archivedTopics: [],
};

describe('normalizeTopicsV3', () => {
  it('splits the topics into units, courseware, non-courseware and archived topics', () => {
    const topics = [
      {
        id: 'chapter',
        courseware: true,
        children: [{
          id: 'seq', displayName: 'Sequence', children: [{ id: 'unit', name: 'Unit' }],
        }, { id: 'empty-seq' }],
      },
      { id: 'general', courseware: false, enabledInContext: true },
      { id: 'hidden', courseware: false, enabledInContext: false },
      { id: 'archived', children: [{ id: 'old' }] },
    ];

    expect(normalizeTopicsV3(topics)).toEqual({
      topics,
      units: [{
        id: 'unit', name: 'Unit', parentId: 'seq', parentTitle: 'Sequence',
      }],
      coursewareTopics: [topics[0]],
      nonCoursewareTopics: [topics[1]],
      nonCoursewareIds: ['general'],
      archivedTopics: [{ id: 'old' }],
    });
  });
});

describe('Topics v3 api hooks', () => {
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
    expect(courseTopicsV3Query(courseId).queryKey).toEqual([APP_ID, 'topics', 'v3', courseId]);
  });

  it('fetches and normalises the topics', async () => {
    const response = buildResponse();
    axiosMock.onGet(topicsUrl).reply(200, response);
    const queryClient = createTestQueryClient();

    const { result } = renderHook(() => useCourseTopicsV3Query(courseId), {
      wrapper: createWrapper({ queryClient }),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(normalizeTopicsV3(camelCaseObject(response)));
    expect(result.current.data.nonCoursewareIds).toEqual(['noncourseware-topic-1']);
    expect(result.current.data.coursewareTopics.map(t => t.id))
      .toEqual(['courseware-topic-1-v3', 'courseware-topic-2-v3']);
    expect(result.current.data.archivedTopics.map(t => t.id)).toEqual(['archived-1', 'archived-2']);
    expect(axiosMock.history.get).toHaveLength(1);
  });

  it('does not fetch when disabled', () => {
    const queryClient = createTestQueryClient();

    const { result } = renderHook(() => useCourseTopicsV3Query(courseId, { enabled: false }), {
      wrapper: createWrapper({ queryClient }),
    });

    expect(result.current.isLoading).toBe(false);
    expect(axiosMock.history.get).toHaveLength(0);
  });

  it('does not retry a 403', async () => {
    axiosMock.onGet(topicsUrl).reply(403);
    const queryClient = createTestQueryClient();

    const { result } = renderHook(() => useCourseTopicsV3Query(courseId), {
      wrapper: createWrapper({ queryClient }),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(axiosMock.history.get).toHaveLength(1);
  });

  describe('useCourseTopicsV3', () => {
    it('returns the defaults without fetching while nothing is cached', () => {
      const queryClient = createTestQueryClient();

      const { result } = renderHook(() => useCourseTopicsV3(), {
        wrapper: createWrapper({ queryClient, discussionContext: { courseId } }),
      });

      expect(result.current).toEqual({ ...DEFAULTS, isLoading: false, isSuccess: false });
      expect(axiosMock.history.get).toHaveLength(0);
    });

    it('reads the cached topics of the current course', () => {
      const queryClient = createTestQueryClient();
      const data = normalizeTopicsV3(camelCaseObject(buildResponse()));
      seedQueryData(queryClient, courseTopicsV3Query(courseId).queryKey, data);

      const { result } = renderHook(() => useCourseTopicsV3(), {
        wrapper: createWrapper({ queryClient, discussionContext: { courseId } }),
      });

      expect(result.current).toEqual({ ...data, isLoading: false, isSuccess: true });
    });

    it('updates when the owner finishes loading', async () => {
      axiosMock.onGet(topicsUrl).reply(200, buildResponse());
      const queryClient = createTestQueryClient();

      const { result } = renderHook(() => {
        useCourseTopicsV3Query(courseId);
        return useCourseTopicsV3();
      }, {
        wrapper: createWrapper({ queryClient, discussionContext: { courseId } }),
      });

      expect(result.current.isLoading).toBe(true);
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.units).toHaveLength(8);
      expect(axiosMock.history.get).toHaveLength(1);
    });
  });
});

describe('Topics v3 pure functions', () => {
  let courseTopics;

  beforeEach(() => {
    Factory.resetAll();
    courseTopics = normalizeTopicsV3(camelCaseObject(buildResponse()));
  });

  it('getSubsectionUnits returns the units of a subsection', () => {
    const units = getSubsectionUnits(courseTopics, 'section-topic-1');
    expect(units).toHaveLength(4);
    units.forEach(unit => expect(unit.parentId).toEqual('section-topic-1'));
    expect(getSubsectionUnits(DEFAULTS, 'section-topic-1')).toEqual([]);
  });

  it('getSubsection finds a subsection of any section', () => {
    expect(getSubsection(courseTopics, 'section-topic-1').id).toEqual('section-topic-1');
    expect(getSubsection(courseTopics, 'missing')).toBeUndefined();
  });

  it('getArchivedTopic finds an archived topic', () => {
    expect(getArchivedTopic(courseTopics, 'archived-1').id).toEqual('archived-1');
    expect(getArchivedTopic(courseTopics, 'missing')).toBeUndefined();
  });

  it('getFilteredTopics filters units and non-courseware topics by name', () => {
    const filtered = getFilteredTopics(courseTopics, 'general');
    expect(filtered.map(t => t.id)).toEqual(['noncourseware-topic-1']);
    expect(getFilteredTopics(courseTopics, 'introduction')).toHaveLength(8);
    expect(getFilteredTopics(courseTopics, 'nothing matches')).toEqual([]);
  });

  it('getFilteredTopics returns a falsy value when there is no filter', () => {
    expect(getFilteredTopics(courseTopics, '')).toBeFalsy();
  });

  it('getTotalTopicsThreadsCount adds up the counts of units and non-courseware topics', () => {
    expect(getTotalTopicsThreadsCount(courseTopics)).toEqual(18);
    expect(getTotalTopicsThreadsCount(DEFAULTS)).toEqual(0);
  });

  it('getCourseWareThreadsCount adds up the counts of a subsection', () => {
    expect(getCourseWareThreadsCount(courseTopics, 'section-topic-1')).toEqual(8);
    expect(getCourseWareThreadsCount(courseTopics, 'missing')).toEqual(0);
  });
});
