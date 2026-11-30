import { renderHook, waitFor } from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { Factory } from 'rosie';

import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import { initializeMockApp } from '@edx/frontend-platform/testing';

import { createTestQueryClient, seedQueryData } from '../../../tests/queryClient';
import { createWrapper } from '../../../tests/render';
import { courseConfigQuery, DEFAULT_CONFIG } from '../../data/apiHooks';
import { getCohortsApiUrl } from './api';
import { courseCohortsQuery, useCourseCohorts } from './apiHooks';

import './__factories__';

const courseId = 'course-v1:edX+TestX+Test_Course';
const courseId2 = 'course-v1:edX+TestX+Test_Course2';
let axiosMock;
let queryClient;

const seedConfig = (config) => seedQueryData(
  queryClient,
  courseConfigQuery(courseId).queryKey,
  { ...DEFAULT_CONFIG, ...config },
);

const renderCohorts = () => renderHook(() => useCourseCohorts(), {
  wrapper: createWrapper({ queryClient, discussionContext: { courseId } }),
});

describe('cohorts apiHooks', () => {
  beforeEach(() => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username: 'abc123',
        administrator: true,
        roles: [],
      },
    });
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    Factory.resetAll();
    queryClient = createTestQueryClient();
  });

  afterEach(() => {
    axiosMock.reset();
  });

  it('fetches the cohorts, camelCased', async () => {
    axiosMock.onGet(getCohortsApiUrl(courseId)).reply(200, Factory.buildList('cohort', 2));

    const cohorts = await queryClient.fetchQuery(courseCohortsQuery(courseId));

    expect(cohorts).toEqual([
      expect.objectContaining({ id: 'cohort-1', groupId: 'group-1', userCount: 0 }),
      expect.objectContaining({ id: 'cohort-2', groupId: 'group-2', userCount: 0 }),
    ]);
  });

  it('keeps the cohorts of each course apart', async () => {
    axiosMock.onGet(getCohortsApiUrl(courseId)).reply(200, Factory.buildList('cohort', 3));
    axiosMock.onGet(getCohortsApiUrl(courseId2)).reply(404);

    await queryClient.fetchQuery(courseCohortsQuery(courseId));
    await expect(queryClient.fetchQuery(courseCohortsQuery(courseId2))).rejects.toThrow();

    expect(queryClient.getQueryData(courseCohortsQuery(courseId2).queryKey)).toBeUndefined();
  });

  it('fetches for moderators', async () => {
    seedConfig({ hasModerationPrivileges: true });
    axiosMock.onGet(getCohortsApiUrl(courseId)).reply(200, Factory.buildList('cohort', 3));

    const { result } = renderCohorts();

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.cohorts.map(cohort => cohort.id)).toEqual(['cohort-1', 'cohort-2', 'cohort-3']);
  });

  it('does not fetch, and is not loading, for other users', () => {
    seedConfig({ hasModerationPrivileges: false });

    const { result } = renderCohorts();

    expect(result.current).toEqual(expect.objectContaining({ cohorts: [], isLoading: false }));
    expect(axiosMock.history.get).toHaveLength(0);
  });

  it('does not fetch before the config loads', () => {
    const { result } = renderCohorts();

    expect(result.current.isLoading).toBe(false);
    expect(axiosMock.history.get).toHaveLength(0);
  });

  it('shares one request between callers', async () => {
    seedConfig({ hasModerationPrivileges: true });
    axiosMock.onGet(getCohortsApiUrl(courseId)).reply(200, Factory.buildList('cohort', 1));

    const { result } = renderHook(() => [useCourseCohorts(), useCourseCohorts()], {
      wrapper: createWrapper({ queryClient, discussionContext: { courseId } }),
    });

    await waitFor(() => expect(result.current[1].cohorts).toHaveLength(1));
    expect(result.current[0].cohorts).toBe(result.current[1].cohorts);
    expect(axiosMock.history.get).toHaveLength(1);
  });

  it('returns no cohorts when the request fails', async () => {
    seedConfig({ hasModerationPrivileges: true });
    axiosMock.onGet(getCohortsApiUrl(courseId)).reply(404);

    const { result } = renderCohorts();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.cohorts).toEqual([]);
  });
});
