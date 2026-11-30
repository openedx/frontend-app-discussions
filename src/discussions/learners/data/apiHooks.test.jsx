import { act, renderHook, waitFor } from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { Factory } from 'rosie';

import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import { initializeMockApp } from '@edx/frontend-platform/testing';

import { APP_ID } from '../../../data/queryClient';
import { createTestQueryClient, seedQueryData } from '../../../tests/queryClient';
import { createWrapper } from '../../../tests/render';
import { courseConfigQuery, DEFAULT_CONFIG } from '../../data/apiHooks';
import { getUserProfileApiUrl, learnersApiUrl } from './api';
import { fetchLearnersPage, learnersQuery, useLearners } from './apiHooks';
import { useLearnersContext } from './LearnersContext';

import './__factories__';

const courseId = 'course-v1:edX+DemoX+Demo_Course';

let axiosMock;

// Two pages of three learners each. Profiles are built for whichever usernames are asked for.
const mockLearners = ({ status = 200 } = {}) => {
  axiosMock.onGet(learnersApiUrl(courseId)).reply((config) => [
    status,
    {
      ...Factory.build('learnersResult', {}, {
        count: 6, pageSize: 3, page: config.params.page, courseId,
      }),
      pagination: {
        next: null, prev: null, count: 6, num_pages: 2,
      },
    },
  ]);
  axiosMock.onGet(new RegExp(`^${getUserProfileApiUrl()}`)).reply((config) => [
    200,
    Factory.build('learnersProfile', {}, {
      usernames: new URL(config.url).searchParams.get('username').split(','),
    }).profiles,
  ]);
};

const learnerRequests = () => axiosMock.history.get.filter(
  request => request.url === learnersApiUrl(courseId),
);

const renderUseLearners = ({ config, enabled } = {}) => {
  const queryClient = createTestQueryClient();
  if (config) {
    seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, { ...DEFAULT_CONFIG, ...config });
  }
  const rendered = renderHook(() => ({
    ...useLearners(enabled === undefined ? undefined : { enabled }),
    context: useLearnersContext(),
  }), {
    wrapper: createWrapper({ queryClient, discussionContext: { courseId } }),
  });
  return { ...rendered, queryClient };
};

describe('Learners api hooks', () => {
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

  it('keys the list by course, order and search', () => {
    expect(learnersQuery(courseId, { orderBy: 'activity', usernameSearch: null }).queryKey)
      .toEqual([APP_ID, 'learners', courseId, { orderBy: 'activity', usernameSearch: null }]);
  });

  it('keys an empty search as no search', () => {
    expect(learnersQuery(courseId, { orderBy: 'activity', usernameSearch: '' }).queryKey)
      .toEqual(learnersQuery(courseId, { orderBy: 'activity', usernameSearch: null }).queryKey);
  });

  describe('fetchLearnersPage', () => {
    it('fetches a page of stats, then the profiles of its learners', async () => {
      mockLearners();

      const page = await fetchLearnersPage(courseId, { orderBy: 'activity', page: 1 });

      expect(learnerRequests()[0].params).toEqual({ order_by: 'activity', page: 1 });
      expect(page.learners.map(l => l.username)).toEqual(['learner-1', 'learner-2', 'learner-3']);
      expect(page.learners[0]).toMatchObject({ threads: 1, responses: 3, replies: 0 });
      expect(page.pagination).toMatchObject({ count: 6, numPages: 2 });
      expect(Object.keys(page.learnerProfiles)).toEqual(['learner-1', 'learner-2', 'learner-3']);
      expect(page.learnerProfiles['learner-1'].profileImage.imageUrlSmall)
        .toEqual('http://localhost:18000/static/images/profiles/default_30.png');
    });

    it('sends the username only when searching', async () => {
      mockLearners();

      await fetchLearnersPage(courseId, { orderBy: 'activity', page: 1, usernameSearch: '' });
      await fetchLearnersPage(courseId, { orderBy: 'activity', page: 2, usernameSearch: 'learner' });

      expect(learnerRequests()[0].params).toEqual({ order_by: 'activity', page: 1 });
      expect(learnerRequests()[1].params).toEqual({ order_by: 'activity', page: 2, username: 'learner' });
    });
  });

  describe('useLearners', () => {
    it('loads the first page, sorted by activity for learners', async () => {
      mockLearners();
      const { result } = renderUseLearners({ config: {} });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(learnerRequests()).toHaveLength(1);
      expect(learnerRequests()[0].params).toEqual({ order_by: 'activity', page: 1 });
      expect(result.current.learners).toHaveLength(3);
      expect(result.current.hasNextPage).toBe(true);
    });

    it('sorts by flags for moderators', async () => {
      mockLearners();
      const { result } = renderUseLearners({ config: { hasModerationPrivileges: true } });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(learnerRequests()).toHaveLength(1);
      expect(learnerRequests()[0].params).toEqual({ order_by: 'flagged', page: 1 });
    });

    it('flattens the pages and merges the profiles', async () => {
      mockLearners();
      const { result } = renderUseLearners({ config: {} });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      act(() => { result.current.fetchNextPage(); });

      await waitFor(() => expect(result.current.learners).toHaveLength(6));
      expect(learnerRequests()[1].params).toEqual({ order_by: 'activity', page: 2 });
      expect(result.current.learners.map(l => l.username)).toEqual([
        'learner-1', 'learner-2', 'learner-3', 'learner-4', 'learner-5', 'learner-6',
      ]);
      expect(Object.keys(result.current.learnerProfiles)).toHaveLength(6);
      expect(result.current.hasNextPage).toBe(false);
    });

    it('refetches from the first page when the search changes', async () => {
      mockLearners();
      const { result } = renderUseLearners({ config: {} });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      act(() => result.current.context.setUsernameSearch('learner-2'));

      await waitFor(() => expect(learnerRequests()).toHaveLength(2));
      expect(learnerRequests()[1].params).toEqual({ order_by: 'activity', page: 1, username: 'learner-2' });
    });

    it('refetches from the first page when the sort changes', async () => {
      mockLearners();
      const { result } = renderUseLearners({ config: {} });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      act(() => { result.current.fetchNextPage(); });
      await waitFor(() => expect(result.current.learners).toHaveLength(6));

      act(() => result.current.context.setSortedBy('recency'));

      await waitFor(() => expect(learnerRequests()).toHaveLength(3));
      expect(learnerRequests()[2].params).toEqual({ order_by: 'recency', page: 1 });
      await waitFor(() => expect(result.current.learners).toHaveLength(3));
    });

    it('does not fetch when disabled', () => {
      mockLearners();
      const { result } = renderUseLearners({ config: {}, enabled: false });

      expect(result.current.learners).toEqual([]);
      expect(result.current.learnerProfiles).toEqual({});
      expect(result.current.isLoading).toBe(false);
      expect(learnerRequests()).toHaveLength(0);
    });

    it('does not retry a 403', async () => {
      mockLearners({ status: 403 });
      const { result } = renderUseLearners({ config: {} });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(learnerRequests()).toHaveLength(1);
    });
  });
});
