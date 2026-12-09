import { act, renderHook, waitFor } from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { Factory } from 'rosie';

import { getAuthenticatedHttpClient, initializeMockApp } from '@openedx/frontend-base';

import { getCourseMetadataApiUrl } from '@src/components/NavigationBar/data/api';
import { courseMetadataQuery, useCourseMetadata } from '@src/components/NavigationBar/data/apiHooks';
import getBlocksAPIResponse from '@src/data/__factories__/blocks';
import { getBlocksAPIURL } from '@src/data/api';
import { courseBlocksQuery, useCourseBlocks } from '@src/data/apiHooks';
import { ThreadOrdering } from '@src/data/constants';
import { createTestQueryClient, seedQueryData } from '@src/tests/queryClient';
import { createWrapper, renderWithProviders } from '@src/tests/render';
import { getCohortsApiUrl } from '@src/discussions/cohorts/data/api';
import { useCourseCohorts } from '@src/discussions/cohorts/data/apiHooks';
import { getCourseTopicsApiUrl as getCourseTopicsV3ApiUrl } from '@src/discussions/in-context-topics/data/api';
import { courseTopicsV3Query, useCourseTopicsV3 } from '@src/discussions/in-context-topics/data/apiHooks';
import PostCommentsContext from '@src/discussions/post-comments/postCommentsContext';
import { threadListQuery } from '@src/discussions/posts/data/apiHooks';
import { DEFAULT_POSTS_FILTERS } from '@src/discussions/posts/data/PostsContext';
import { getCourseTopicsApiUrl } from '@src/discussions/topics/data/api';
import { courseTopicsQuery, DEFAULT_COURSE_TOPICS, useCourseTopics } from '@src/discussions/topics/data/apiHooks';
import DiscussionsProductTour from '@src/discussions/tours/DiscussionsProductTour';
import { getDiscussionTourUrl } from '@src/discussions/tours/data/api';
import { discussionToursQuery, useDiscussionTours } from '@src/discussions/tours/data/apiHooks';
import { useToursContext } from '@src/discussions/tours/data/ToursContext';
import { getDiscussionsConfigUrl } from './api';
import { courseConfigQuery, DEFAULT_CONFIG, useCourseConfig } from './apiHooks';
import {
  useAlertBannerVisible,
  useCurrentDiscussionTopic,
  useDiscussionsData,
  useHasLikePermission,
  useSidebarVisible,
  useTotalTopicThreadCount,
  useTourConfiguration,
  useUserPostingEnabled,
} from './hooks';

import '@src/components/NavigationBar/data/__factories__';

const courseId = 'course-v1:edX+TestX+Test_Course';
const username = 'abc123';
let axiosMock;
let queryClient;

const seedConfig = (config = {}) => seedQueryData(
  queryClient,
  courseConfigQuery(courseId).queryKey,
  { ...DEFAULT_CONFIG, ...config },
);

const render = (hook, { discussionContext = {}, route } = {}) => renderHook(hook, {
  wrapper: createWrapper({ queryClient, route, discussionContext: { courseId, ...discussionContext } }),
});

const requestedUrls = () => axiosMock.history.get.map(request => request.url);

describe('Hooks', () => {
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
    Factory.resetAll();
    queryClient = createTestQueryClient();
  });

  afterEach(() => {
    axiosMock.reset();
  });

  describe('useDiscussionsData', () => {
    const configUrl = getDiscussionsConfigUrl(courseId);
    const metadataUrl = getCourseMetadataApiUrl(courseId);
    const topicsUrl = `${getCourseTopicsApiUrl()}${courseId}`;
    const topicsV3Url = `${getCourseTopicsV3ApiUrl()}${courseId}`;

    const mockConfig = (config = {}) => axiosMock.onGet(configUrl).reply(200, {
      provider: 'openedx',
      has_moderation_privileges: false,
      is_group_ta: false,
      is_user_admin: false,
      is_course_admin: false,
      is_course_staff: false,
      ...config,
    });
    const mockMetadata = (options = {}) => axiosMock.onGet(metadataUrl)
      .reply(200, Factory.build('navigationBar', 1, { isEnrolled: true, ...options }));
    const mockTopics = () => {
      axiosMock.onGet(topicsUrl).reply(200, { courseware_topics: [], non_courseware_topics: [] });
      axiosMock.onGet(topicsV3Url).reply(200, []);
    };

    const renderOwner = (enableInContextSidebar = false) => render(
      () => useDiscussionsData(courseId, enableInContextSidebar),
    );

    it('loads the config, then the course metadata, the blocks and the v3 topics', async () => {
      mockConfig();
      mockMetadata();
      axiosMock.onGet(getBlocksAPIURL()).reply(200, getBlocksAPIResponse());
      mockTopics();

      renderOwner();

      await waitFor(() => expect(queryClient.getQueryData(courseBlocksQuery(courseId, username).queryKey))
        .toBeDefined());
      await waitFor(() => expect(queryClient.getQueryData(courseTopicsV3Query(courseId).queryKey)).toBeDefined());
      const urls = requestedUrls();
      expect(urls.indexOf(configUrl)).toBeLessThan(urls.indexOf(metadataUrl));
      expect(urls.filter(url => url === configUrl)).toHaveLength(1);
      expect(urls.filter(url => url === metadataUrl)).toHaveLength(1);
      expect(urls.filter(url => url === getBlocksAPIURL())).toHaveLength(1);
      expect(urls.filter(url => url === topicsV3Url)).toHaveLength(1);
      expect(urls).not.toContain(topicsUrl);
    });

    it('waits for the config before requesting the course metadata', async () => {
      let respond;
      axiosMock.onGet(configUrl).reply(() => new Promise(resolve => { respond = resolve; }));
      mockMetadata();
      mockTopics();

      renderOwner();

      await waitFor(() => expect(requestedUrls()).toContain(configUrl));
      expect(requestedUrls()).not.toContain(metadataUrl);

      await act(async () => { respond([200, { provider: 'openedx' }]); });

      await waitFor(() => expect(requestedUrls()).toContain(metadataUrl));
    });

    it('requests the course metadata after the config fails, and no topics', async () => {
      axiosMock.onGet(configUrl).reply(403);
      mockMetadata();
      mockTopics();

      renderOwner();

      await waitFor(() => expect(queryClient.getQueryData(courseMetadataQuery(courseId).queryKey)).toBeDefined());
      expect(requestedUrls()).not.toContain(topicsUrl);
      expect(requestedUrls()).not.toContain(topicsV3Url);
    });

    it('loads the v1 topics for the legacy provider', async () => {
      mockConfig({ provider: 'legacy' });
      mockMetadata();
      axiosMock.onGet(getBlocksAPIURL()).reply(200, getBlocksAPIResponse());
      mockTopics();

      renderOwner();

      await waitFor(() => expect(queryClient.getQueryData(courseTopicsQuery(courseId).queryKey)).toBeDefined());
      expect(requestedUrls()).not.toContain(topicsV3Url);
    });

    it('loads the v3 topics for the legacy provider in the in-context sidebar', async () => {
      mockConfig({ provider: 'legacy' });
      mockMetadata();
      axiosMock.onGet(getBlocksAPIURL()).reply(200, getBlocksAPIResponse());
      mockTopics();

      renderOwner(true);

      await waitFor(() => expect(queryClient.getQueryData(courseTopicsV3Query(courseId).queryKey)).toBeDefined());
      expect(requestedUrls()).not.toContain(topicsUrl);
    });

    it('does not load the blocks for a learner who is not enrolled', async () => {
      mockConfig();
      mockMetadata({ isEnrolled: false });
      mockTopics();

      renderOwner();

      await waitFor(() => expect(queryClient.getQueryData(courseMetadataQuery(courseId).queryKey)).toBeDefined());
      await waitFor(() => expect(requestedUrls()).toContain(topicsV3Url));
      expect(requestedUrls()).not.toContain(getBlocksAPIURL());
    });

    it('loads the blocks for staff who are not enrolled', async () => {
      mockConfig({ is_course_staff: true });
      mockMetadata({ isEnrolled: false });
      axiosMock.onGet(getBlocksAPIURL()).reply(200, getBlocksAPIResponse());
      mockTopics();

      renderOwner();

      await waitFor(() => expect(requestedUrls()).toContain(getBlocksAPIURL()));
    });

    it('does not load the blocks without course access', async () => {
      mockConfig();
      mockMetadata({ hasCourseAccess: false });
      mockTopics();

      renderOwner();

      await waitFor(() => expect(queryClient.getQueryData(courseMetadataQuery(courseId).queryKey)).toBeDefined());
      expect(requestedUrls()).not.toContain(getBlocksAPIURL());
    });

    it.each([
      ['v3', 'openedx', topicsV3Url, courseTopicsV3Query],
      ['v1', 'legacy', topicsUrl, courseTopicsQuery],
    ])('refetches the cached config, course metadata, blocks and %s topics on mount', async (
      _version,
      provider,
      url,
      topicsQuery,
    ) => {
      mockConfig({ provider });
      mockMetadata();
      axiosMock.onGet(getBlocksAPIURL()).reply(200, getBlocksAPIResponse());
      mockTopics();

      // A previous visit: everything loaded, and fresh for good (reference data never goes stale).
      const first = renderOwner();
      await waitFor(() => expect(queryClient.getQueryData(topicsQuery(courseId).queryKey)).toBeDefined());
      await waitFor(() => expect(requestedUrls()).toContain(getBlocksAPIURL()));
      first.unmount();
      axiosMock.resetHistory();

      // The user confirmed their email elsewhere in the site, and comes back.
      mockMetadata({ isEnrolled: false });
      renderOwner();

      await waitFor(() => expect(queryClient.getQueryData(courseMetadataQuery(courseId).queryKey).isEnrolled)
        .toBe(false));
      await waitFor(() => expect(requestedUrls()).toContain(url));
      await waitFor(() => expect(requestedUrls()).toContain(getBlocksAPIURL()));
      [configUrl, metadataUrl, getBlocksAPIURL(), url].forEach(
        (each) => expect(requestedUrls().filter(requested => requested === each)).toHaveLength(1),
      );
    });

    it('refetches the cached tours each time the tour mounts', async () => {
      axiosMock.onGet(getDiscussionTourUrl()).reply(200, []);
      const renderTour = () => renderWithProviders(<DiscussionsProductTour />, {
        queryClient,
        discussionContext: { courseId },
      });

      const first = renderTour();
      await waitFor(() => expect(queryClient.getQueryData(discussionToursQuery().queryKey)).toBeDefined());
      first.unmount();
      axiosMock.resetHistory();

      renderTour();

      await waitFor(() => expect(requestedUrls()).toEqual([getDiscussionTourUrl()]));
    });

    it('does not refetch the cached cohorts when a filter bar mounts again', async () => {
      seedConfig({ hasModerationPrivileges: true });
      axiosMock.onGet(getCohortsApiUrl(courseId)).reply(200, []);

      const first = render(useCourseCohorts);
      await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
      first.unmount();
      axiosMock.resetHistory();

      const second = render(useCourseCohorts);

      expect(second.result.current.isSuccess).toBe(true);
      await act(async () => {});
      expect(requestedUrls()).toEqual([]);
    });

    it('does not refetch for a passive reader', async () => {
      mockConfig();
      mockMetadata();
      axiosMock.onGet(getBlocksAPIURL()).reply(200, getBlocksAPIResponse());
      mockTopics();
      axiosMock.onGet(getDiscussionTourUrl()).reply(200, []);
      await queryClient.fetchQuery(courseConfigQuery(courseId));
      await queryClient.fetchQuery(courseMetadataQuery(courseId));
      await queryClient.fetchQuery(courseBlocksQuery(courseId, username));
      await queryClient.fetchQuery(courseTopicsQuery(courseId));
      await queryClient.fetchQuery(courseTopicsV3Query(courseId));
      await queryClient.fetchQuery(discussionToursQuery());
      axiosMock.resetHistory();

      render(() => {
        useCourseConfig();
        useCourseMetadata();
        useCourseBlocks();
        useCourseTopics();
        useCourseTopicsV3();
        useDiscussionTours();
      });

      await act(async () => {});
      expect(requestedUrls()).toEqual([]);
    });
  });

  describe('useCurrentDiscussionTopic', () => {
    beforeEach(() => {
      seedConfig({ provider: 'openedx' });
      seedQueryData(queryClient, courseBlocksQuery(courseId, username).queryKey, {
        blocks: {
          'some-unit-key': { topics: ['some-topic-0'], parent: 'some-sequence-key' },
          'some-sequence-key': { topics: ['some-topic-0'] },
          'another-sequence-key': { topics: ['some-topic-1', 'some-topic-2'] },
          'empty-key': { topics: [] },
        },
        topics: {},
        chapters: [],
      });
    });

    const renderTopic = (discussionContext) => render(useCurrentDiscussionTopic, { discussionContext });

    test('when topicId is in context', () => {
      expect(renderTopic({ topicId: 'some-topic' }).result.current).toEqual('some-topic');
    });

    test('when the category is a unit', () => {
      expect(renderTopic({ category: 'some-unit-key' }).result.current).toEqual('some-topic-0');
    });

    test('when the category is a sequence with one unit', () => {
      expect(renderTopic({ category: 'some-sequence-key' }).result.current).toEqual('some-topic-0');
    });

    test('when the category is a sequence with multiple units', () => {
      expect(renderTopic({ category: 'another-sequence-key' }).result.current).toBeNull();
    });

    test('when the category is invalid', () => {
      expect(renderTopic({ category: 'invalid-key' }).result.current).toBeNull();
    });

    test('when the category has no topics', () => {
      expect(renderTopic({ category: 'empty-key' }).result.current).toBeNull();
    });
  });

  describe('useUserPostingEnabled', () => {
    test.each([
      [true, false, true],
      [true, true, true],
      [false, false, false],
      [false, true, true],
    ])('when posting enabled is %s and moderator is %s, returns %s', (isPostingEnabled, hasModerationPrivileges, expected) => {
      seedConfig({ isPostingEnabled, hasModerationPrivileges });

      expect(render(useUserPostingEnabled).result.current).toBe(expected);
    });

    test('group TAs can post when posting is disabled', () => {
      seedConfig({ isPostingEnabled: false, isGroupTa: true });

      expect(render(useUserPostingEnabled).result.current).toBe(true);
    });
  });

  describe('useTotalTopicThreadCount', () => {
    it('adds up the discussions and questions of every v1 topic', () => {
      seedQueryData(queryClient, courseTopicsQuery(courseId).queryKey, {
        ...DEFAULT_COURSE_TOPICS,
        topics: {
          'topic-1': { threadCounts: { discussion: 2, question: 1 } },
          'topic-2': { threadCounts: { discussion: 0, question: 4 } },
        },
      });

      expect(render(useTotalTopicThreadCount).result.current).toEqual(7);
    });

    it('is 0 without topics', () => {
      expect(render(useTotalTopicThreadCount).result.current).toEqual(0);
    });

    it('follows topics that load after the first render', async () => {
      const { result } = render(useTotalTopicThreadCount);
      expect(result.current).toEqual(0);

      act(() => {
        seedQueryData(queryClient, courseTopicsQuery(courseId).queryKey, {
          ...DEFAULT_COURSE_TOPICS,
          topics: {
            'topic-1': { threadCounts: { discussion: 2, question: 1 } },
          },
        });
      });

      await waitFor(() => expect(result.current).toEqual(3));
    });
  });

  describe('useSidebarVisible', () => {
    const postsParams = {
      endpoint: 'threads',
      topicIds: null,
      orderBy: ThreadOrdering.BY_LAST_ACTIVITY,
      filters: DEFAULT_POSTS_FILTERS,
      author: null,
      countFlagged: undefined,
    };

    const seedList = (count) => seedQueryData(queryClient, threadListQuery(courseId, postsParams).queryKey, {
      pages: [{ threads: [], pagination: { count, numPages: 1 }, textSearchRewrite: null }],
      pageParams: [1],
    });

    const renderSidebar = (route = `/${courseId}/posts`, page = 'posts') => render(useSidebarVisible, {
      route,
      discussionContext: { page },
    });

    it('is visible while the list has not loaded', () => {
      seedConfig();

      expect(renderSidebar().result.current).toBe(true);
    });

    it('is visible when the list has threads', () => {
      seedConfig();
      seedList(3);

      expect(renderSidebar().result.current).toBe(true);
    });

    it('is hidden when the list is empty and not filtered', () => {
      seedConfig();
      seedList(0);

      expect(renderSidebar().result.current).toBe(false);
    });

    it('is visible when viewing the learners', () => {
      seedConfig();
      seedList(0);

      expect(renderSidebar(`/${courseId}/learners`).result.current).toBe(true);
    });

    it('is visible in the in-context topics view', () => {
      seedConfig({ enableInContext: true });
      seedList(0);

      expect(renderSidebar(`/${courseId}/category/some-category`).result.current).toBe(true);
    });
  });

  describe('useAlertBannerVisible', () => {
    it('shows the reported banner to anyone', () => {
      seedConfig();

      expect(render(() => useAlertBannerVisible({ author: 'other', abuseFlagged: true })).result.current)
        .toBe(true);
    });

    it('hides an edit reason from other learners', () => {
      seedConfig();

      expect(render(() => useAlertBannerVisible({ author: 'other', lastEdit: { reason: 'x' } })).result.current)
        .toBeFalsy();
    });

    it('shows an edit reason to moderators, and a closed post to the author', () => {
      seedConfig({ hasModerationPrivileges: true });

      expect(render(() => useAlertBannerVisible({ author: 'other', lastEdit: { reason: 'x' } })).result.current)
        .toBe('x');
      expect(render(() => useAlertBannerVisible({ author: username, closed: true })).result.current).toBe(true);
    });
  });

  describe('useHasLikePermission', () => {
    const renderPermission = (content) => renderHook(() => useHasLikePermission(content), {
      wrapper: ({ children }) => (
        <PostCommentsContext.Provider value={{ postType: 'discussion' }}>{children}</PostCommentsContext.Provider>
      ),
    });

    it('is true when the content lets the user vote', () => {
      expect(renderPermission({ id: '1', editableFields: ['voted'] }).result.current).toBe(true);
    });

    it('is false otherwise', () => {
      expect(renderPermission({ id: '1', editableFields: ['abuse_flagged'] }).result.current).toBe(false);
    });
  });

  describe('useTourConfiguration', () => {
    const tours = [
      { id: 1, tourName: 'notify_all_learners', showTour: true },
      { id: 2, tourName: 'not_a_known_tour', showTour: true },
    ];

    const renderTours = (discussionContext = {}) => render(() => ({
      config: useTourConfiguration(),
      context: useToursContext(),
    }), { discussionContext });

    it('configures the known tours, enabled until a component disables them', () => {
      seedQueryData(queryClient, discussionToursQuery().queryKey, tours);
      const { result } = renderTours();

      expect(result.current.config[0]).toMatchObject({ tourId: 'notify_all_learners', enabled: true });
      expect(result.current.config[1]).toBe(false);

      act(() => { result.current.context.setTourEnabled('notify_all_learners', false); });

      expect(result.current.config[0].enabled).toBe(false);
    });

    it('disables every tour in the in-context sidebar', () => {
      seedQueryData(queryClient, discussionToursQuery().queryKey, tours);

      expect(renderTours({ enableInContextSidebar: true }).result.current.config[0].enabled).toBe(false);
    });

    it('dismisses a tour on the server and in the cache', async () => {
      seedQueryData(queryClient, discussionToursQuery().queryKey, tours);
      axiosMock.onPut(`${getDiscussionTourUrl()}1`).reply(200, { id: 1, tour_name: 'notify_all_learners', show_tour: false });
      const { result } = renderTours();

      act(() => { result.current.config[0].onDismiss(); });

      await waitFor(() => expect(result.current.config[0].enabled).toBe(false));
      expect(axiosMock.history.put).toHaveLength(1);
    });

    it('is empty without tours', () => {
      expect(renderTours().result.current.config).toEqual([]);
    });
  });
});
