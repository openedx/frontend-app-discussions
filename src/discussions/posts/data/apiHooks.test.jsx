import { act, renderHook, waitFor } from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { Factory } from 'rosie';

import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import { logError } from '@edx/frontend-platform/logging';
import { initializeMockApp } from '@edx/frontend-platform/testing';

import getBlocksAPIResponse from '../../../data/__factories__/blocks';
import { courseBlocksQuery, normaliseCourseBlocks } from '../../../data/apiHooks';
import {
  PostsStatusFilter, ThreadOrdering, ThreadType,
} from '../../../data/constants';
import { createTestQueryClient, seedQueryData } from '../../../tests/queryClient';
import { createWrapper } from '../../../tests/render';
import { courseConfigQuery, DEFAULT_CONFIG } from '../../data/apiHooks';
import { learnerPostsApiUrl } from '../../learners/data/api';
import { DEFAULT_LEARNER_POST_FILTER, useLearnersContext } from '../../learners/data/LearnersContext';
import { courseTopicsQuery, DEFAULT_COURSE_TOPICS } from '../../topics/data/apiHooks';
import { getThreadsApiUrl } from './api';
import {
  accountActivationEmailMutationKey,
  fetchThreadListPage,
  getLearnerPostsRequestOptions,
  getThreadsRequestOptions,
  sortPinnedFirst,
  threadKeys,
  threadListQuery,
  threadQuery,
  useAccountActivationEmailStatus,
  useAuthorAvatar,
  useCreateThread,
  useCurrentThreadList,
  useDeleteThread,
  useMarkThreadAsRead,
  useSendAccountActivationEmail,
  useThread,
  useThreadListParams,
  useUpdateThread,
  withDirectLinkThread,
} from './apiHooks';
import { DEFAULT_POSTS_FILTERS, usePostsContext } from './PostsContext';

import './__factories__';

jest.mock('@edx/frontend-platform/logging', () => ({
  ...jest.requireActual('@edx/frontend-platform/logging'),
  logError: jest.fn(),
}));

const courseId = 'course-v1:edX+DemoX+Demo_Course';
const username = 'abc123';
const threadsApiUrl = getThreadsApiUrl();
const learnerApiUrl = learnerPostsApiUrl(courseId);
const activationEmailUrl = 'http://localhost:18000/api/send_account_activation_email';
const sequentialId = 'block-v1:edX+DemoX+Demo_Course+type@sequential+block@19a30717eff543078a5d94ae9d6c18a5';
const verticalId = 'block-v1:edX+DemoX+Demo_Course+type@vertical+block@3dc16db8d14842e38324e95d4030b8a0';
const blockTopicId = '98d8feb5971041a085512ae22b398613';

const postsParams = {
  endpoint: 'threads',
  topicIds: null,
  orderBy: ThreadOrdering.BY_LAST_ACTIVITY,
  filters: DEFAULT_POSTS_FILTERS,
  author: null,
  countFlagged: undefined,
};

let axiosMock;
let queryClient;

const seedConfig = (config = {}) => seedQueryData(
  queryClient,
  courseConfigQuery(courseId).queryKey,
  { ...DEFAULT_CONFIG, ...config },
);

const seedBlocks = () => seedQueryData(
  queryClient,
  courseBlocksQuery(courseId, username).queryKey,
  normaliseCourseBlocks(getBlocksAPIResponse()),
);

const seedTopics = () => seedQueryData(queryClient, courseTopicsQuery(courseId).queryKey, {
  ...DEFAULT_COURSE_TOPICS,
  categoryIds: ['Week 1'],
  topicsInCategory: { 'Week 1': ['topic-1', 'topic-2'] },
});

const render = (hook, discussionContext = {}) => renderHook(hook, {
  wrapper: createWrapper({ queryClient, discussionContext: { courseId, ...discussionContext } }),
});

// Pages of three threads out of `count`, whatever the endpoint.
const mockThreadPages = (url, { count = 6, threadAttrs = {}, status = 200 } = {}) => {
  axiosMock.onGet(url).reply((config) => [
    status,
    Factory.build('threadsResult', {}, {
      count, page: config.params.page, pageSize: 3, courseId, threadAttrs,
    }),
  ]);
};

const requests = (url) => axiosMock.history.get.filter(request => request.url === url);

const fetchList = (params) => queryClient.fetchInfiniteQuery(threadListQuery(courseId, params));

describe('posts apiHooks', () => {
  beforeEach(() => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3, username, administrator: true, roles: [],
      },
    });
    Factory.resetAll();
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    queryClient = createTestQueryClient();
    logError.mockClear();
  });

  afterEach(() => {
    axiosMock.reset();
  });

  describe('getThreadsRequestOptions', () => {
    const base = {
      topicIds: ['t1'], orderBy: 'voteCount', author: 'abc', countFlagged: true,
    };

    it('passes the list parameters and page', () => {
      expect(getThreadsRequestOptions({ ...base, filters: DEFAULT_POSTS_FILTERS }, 2)).toEqual({
        orderBy: 'voteCount', topicIds: ['t1'], page: 2, author: 'abc', countFlagged: true,
      });
    });

    it.each([
      [PostsStatusFilter.FOLLOWING, { following: true }],
      [PostsStatusFilter.UNREAD, { view: 'unread' }],
      [PostsStatusFilter.UNANSWERED, { view: 'unanswered' }],
      [PostsStatusFilter.UNRESPONDED, { view: 'unresponded' }],
      [PostsStatusFilter.REPORTED, { flagged: true }],
    ])('maps the %s status', (status, expected) => {
      const options = getThreadsRequestOptions({ ...base, filters: { ...DEFAULT_POSTS_FILTERS, status } }, 1);

      expect(options).toMatchObject(expected);
      expect(options.status).toBeUndefined();
    });

    it('maps the type, search and cohort', () => {
      expect(getThreadsRequestOptions({
        ...base,
        filters: {
          ...DEFAULT_POSTS_FILTERS, postType: ThreadType.QUESTION, search: 'abc', cohort: '3',
        },
      }, 1)).toMatchObject({ threadType: 'question', textSearch: 'abc', cohort: '3' });
    });
  });

  describe('getLearnerPostsRequestOptions', () => {
    const base = { orderBy: 'voteCount', author: 'abc', countFlagged: true };

    it('passes the list parameters and page, without topics', () => {
      expect(getLearnerPostsRequestOptions({ ...base, topicIds: ['t1'], filters: DEFAULT_POSTS_FILTERS }, 2)).toEqual({
        orderBy: 'voteCount', page: 2, author: 'abc', countFlagged: true,
      });
    });

    it.each([
      [PostsStatusFilter.UNREAD, 'unread'],
      [PostsStatusFilter.UNANSWERED, 'unanswered'],
      [PostsStatusFilter.UNRESPONDED, 'unresponded'],
      [PostsStatusFilter.REPORTED, 'flagged'],
      [PostsStatusFilter.FOLLOWING, undefined],
    ])('maps the %s status', (status, expected) => {
      const options = getLearnerPostsRequestOptions({ ...base, filters: { ...DEFAULT_POSTS_FILTERS, status } }, 1);

      expect(options.status).toEqual(expected);
      expect(options).not.toHaveProperty('view');
      expect(options).not.toHaveProperty('following');
      expect(options).not.toHaveProperty('flagged');
    });

    it('maps the type, search and cohort', () => {
      expect(getLearnerPostsRequestOptions({
        ...base,
        filters: {
          ...DEFAULT_POSTS_FILTERS, postType: ThreadType.DISCUSSION, search: 'abc', cohort: '3',
        },
      }, 1)).toMatchObject({ threadType: 'discussion', textSearch: 'abc', cohort: '3' });
    });
  });

  describe('threadListQuery', () => {
    it('keys the list by course and parameters', () => {
      expect(threadListQuery(courseId, postsParams).queryKey).toEqual(threadKeys.list(courseId, postsParams));
    });

    it('fetches the threads endpoint and returns a page', async () => {
      axiosMock.onGet(threadsApiUrl).reply(200, {
        ...Factory.build('threadsResult', {}, { count: 6, pageSize: 3 }),
        text_search_rewrite: 'rewritten',
      });

      const data = await fetchList({ ...postsParams, topicIds: ['a', 'b'], countFlagged: true });

      expect(requests(threadsApiUrl)[0].params).toMatchObject({
        course_id: courseId, page: 1, topic_id: 'a,b', order_by: 'last_activity_at', count_flagged: true,
      });
      expect(data.pages[0].threads.map(t => t.id)).toEqual(['thread-1', 'thread-2', 'thread-3']);
      expect(data.pages[0].threads[0]).toHaveProperty('topicId');
      expect(data.pages[0].pagination).toMatchObject({ count: 6, numPages: 2 });
      expect(data.pages[0].textSearchRewrite).toEqual('rewritten');
    });

    it('fetches the learner endpoint', async () => {
      mockThreadPages(learnerApiUrl);

      const data = await fetchList({
        ...postsParams,
        endpoint: 'learner',
        author: 'someone',
        filters: { ...DEFAULT_POSTS_FILTERS, status: PostsStatusFilter.REPORTED },
      });

      expect(requests(learnerApiUrl)[0].params).toMatchObject({
        page: 1, username: 'someone', status: 'flagged', order_by: 'last_activity_at',
      });
      expect(requests(threadsApiUrl)).toHaveLength(0);
      expect(data.pages[0].threads).toHaveLength(3);
      expect(data.pages[0].textSearchRewrite).toBeNull();
    });

    it('syncs the detail entries and merges the avatars after each page', async () => {
      mockThreadPages(threadsApiUrl, {
        threadAttrs: { users: { test_user: { profile: { image: { image_url_small: 'small.png' } } } } },
      });
      queryClient.setQueryData(threadKeys.detail('thread-2'), { id: 'thread-2', title: 'stale' });

      await fetchList(postsParams);

      expect(queryClient.getQueryData(threadKeys.detail('thread-2')).title).not.toEqual('stale');
      expect(queryClient.getQueryData(threadKeys.detail('thread-1'))).toBeUndefined();
      expect(queryClient.getQueryData(threadKeys.avatars())).toEqual({
        testUser: { profile: { image: { imageUrlSmall: 'small.png' } } },
      });
    });

    it('does not retry a 403', async () => {
      mockThreadPages(threadsApiUrl, { status: 403 });

      await expect(fetchList(postsParams)).rejects.toThrow();
      expect(requests(threadsApiUrl)).toHaveLength(1);
    });
  });

  describe('fetchThreadListPage', () => {
    it('fetches the requested page', async () => {
      mockThreadPages(threadsApiUrl, { count: 5 });

      const page = await fetchThreadListPage(courseId, postsParams, 2);

      expect(requests(threadsApiUrl)[0].params.page).toEqual(2);
      expect(page.threads.map(t => t.id)).toEqual(['thread-1', 'thread-2']);
    });
  });

  describe('useThreadListParams', () => {
    const renderParams = (discussionContext) => render(() => ({
      params: useThreadListParams(),
      posts: usePostsContext(),
      learners: useLearnersContext(),
    }), discussionContext);

    it('is undefined until the config loads', () => {
      const { result } = renderParams({ page: 'posts' });

      expect(result.current.params).toBeUndefined();
    });

    it('is undefined without a course', () => {
      seedConfig();
      const { result } = renderParams({ courseId: null, page: 'posts' });

      expect(result.current.params).toBeUndefined();
    });

    it('is undefined for a page without a list', () => {
      seedConfig();
      const { result } = renderParams({ page: 'unknown' });

      expect(result.current.params).toBeUndefined();
    });

    describe('posts', () => {
      it('lists every thread, with the posts filters and order', () => {
        seedConfig();
        const { result } = renderParams({ page: 'posts' });

        expect(result.current.params).toEqual(postsParams);

        act(() => result.current.posts.setStatusFilter(PostsStatusFilter.UNREAD));
        act(() => result.current.posts.setSortedBy(ThreadOrdering.BY_VOTE_COUNT));

        expect(result.current.params).toEqual({
          ...postsParams,
          orderBy: ThreadOrdering.BY_VOTE_COUNT,
          filters: { ...DEFAULT_POSTS_FILTERS, status: PostsStatusFilter.UNREAD },
        });
      });

      it.each([
        ['moderators', { hasModerationPrivileges: true }],
        ['admins', { isUserAdmin: true }],
      ])('counts flags for %s', (_, config) => {
        seedConfig(config);
        const { result } = renderParams({ page: 'posts' });

        expect(result.current.params.countFlagged).toBe(true);
      });
    });

    describe('my-posts', () => {
      it('uses the learner endpoint for the current user without a search', () => {
        seedConfig();
        const { result } = renderParams({ page: 'my-posts' });

        expect(result.current.params).toEqual({ ...postsParams, endpoint: 'learner', author: username });
      });

      it('uses the threads endpoint for the current user with a search', () => {
        seedConfig();
        const { result } = renderParams({ page: 'my-posts' });

        act(() => result.current.posts.setSearchQuery('abc'));

        expect(result.current.params).toEqual({
          ...postsParams,
          endpoint: 'threads',
          author: username,
          filters: { ...DEFAULT_POSTS_FILTERS, search: 'abc' },
        });
      });
    });

    describe('topics', () => {
      it('lists the threads of the topic', () => {
        seedConfig();
        const { result } = renderParams({ page: 'topics', topicId: 'topic-1' });

        expect(result.current.params).toEqual({ ...postsParams, topicIds: ['topic-1'] });
      });

      it('is undefined without a topic', () => {
        seedConfig();
        const { result } = renderParams({ page: 'topics' });

        expect(result.current.params).toBeUndefined();
      });
    });

    describe('category', () => {
      it('lists the threads of the legacy topics in the category', () => {
        seedConfig({ provider: 'legacy' });
        seedTopics();
        const { result } = renderParams({ page: 'category', category: 'Week 1' });

        expect(result.current.params).toEqual({ ...postsParams, topicIds: ['topic-1', 'topic-2'] });
      });

      it('is undefined until the legacy topics load', () => {
        seedConfig({ provider: 'legacy' });
        const { result } = renderParams({ page: 'category', category: 'Week 1' });

        expect(result.current.params).toBeUndefined();
      });

      it('lists the threads of the blocks under the category', () => {
        seedConfig({ provider: 'openedx', groupAtSubsection: true });
        seedBlocks();
        const { result } = renderParams({ page: 'category', category: verticalId });

        expect(result.current.params).toEqual({ ...postsParams, topicIds: [blockTopicId] });
      });

      it('is undefined until the blocks load', () => {
        seedConfig({ provider: 'openedx' });
        const { result } = renderParams({ page: 'category', category: verticalId });

        expect(result.current.params).toBeUndefined();
      });

      it('groups at subsection in the in-context sidebar', () => {
        seedConfig({ provider: 'openedx', groupAtSubsection: true });
        seedBlocks();
        const { blocks } = normaliseCourseBlocks(getBlocksAPIResponse());
        const { result } = renderParams({ page: 'category', category: verticalId, enableInContextSidebar: true });

        expect(blocks[sequentialId].topics.length).toBeGreaterThan(1);
        expect(result.current.params).toEqual({ ...postsParams, topicIds: blocks[sequentialId].topics });
      });
    });

    describe('learners', () => {
      it('lists the learner\'s posts with the learner post filter and its order', () => {
        seedConfig();
        const { result } = renderParams({ page: 'learners', learnerUsername: 'someone' });

        expect(result.current.params).toEqual({
          endpoint: 'learner',
          topicIds: null,
          orderBy: ThreadOrdering.BY_LAST_ACTIVITY,
          filters: { postType: ThreadType.ALL, status: PostsStatusFilter.ALL, cohort: '' },
          author: 'someone',
          countFlagged: undefined,
        });

        act(() => result.current.learners.setPostFilter({
          ...DEFAULT_LEARNER_POST_FILTER, status: PostsStatusFilter.UNREAD, orderBy: ThreadOrdering.BY_VOTE_COUNT,
        }));

        expect(result.current.params).toMatchObject({
          orderBy: ThreadOrdering.BY_VOTE_COUNT,
          filters: { postType: ThreadType.ALL, status: PostsStatusFilter.UNREAD, cohort: '' },
        });
      });

      it('ignores the posts filters', () => {
        seedConfig();
        const { result } = renderParams({ page: 'learners', learnerUsername: 'someone' });

        act(() => result.current.posts.setSearchQuery('abc'));

        expect(result.current.params.filters).not.toHaveProperty('search');
      });

      it('is undefined without a learner', () => {
        seedConfig();
        const { result } = renderParams({ page: 'learners' });

        expect(result.current.params).toBeUndefined();
      });
    });
  });

  describe('useCurrentThreadList', () => {
    it('loads the current list, page by page', async () => {
      seedConfig();
      mockThreadPages(threadsApiUrl, { count: 5 });
      const { result } = render(() => useCurrentThreadList(), { page: 'posts' });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(requests(threadsApiUrl)).toHaveLength(1);
      expect(result.current.params).toEqual(postsParams);
      expect(result.current.threads.map(t => t.id)).toEqual(['thread-1', 'thread-2', 'thread-3']);
      expect(result.current.totalThreads).toEqual(5);
      expect(result.current.textSearchRewrite).toBeNull();
      expect(result.current.hasNextPage).toBe(true);

      act(() => { result.current.fetchNextPage(); });

      await waitFor(() => expect(result.current.threads).toHaveLength(5));
      expect(requests(threadsApiUrl)[1].params.page).toEqual(2);
      expect(result.current.hasNextPage).toBe(false);
    });

    it('drops threads already on an earlier page', async () => {
      seedConfig();
      axiosMock.onGet(threadsApiUrl).reply((config) => [200, {
        results: config.params.page === 1
          ? [Factory.build('thread', { id: 'a' }), Factory.build('thread', { id: 'b' })]
          : [Factory.build('thread', { id: 'b' }), Factory.build('thread', { id: 'c' })],
        pagination: { count: 4, num_pages: 2 },
      }]);
      const { result } = render(() => useCurrentThreadList(), { page: 'posts' });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      act(() => { result.current.fetchNextPage(); });

      await waitFor(() => expect(result.current.threads.map(t => t.id)).toEqual(['a', 'b', 'c']));
    });

    it('is empty and does not fetch until the config loads', () => {
      mockThreadPages(threadsApiUrl);
      const { result } = render(() => useCurrentThreadList(), { page: 'posts' });

      expect(result.current.threads).toEqual([]);
      expect(result.current.totalThreads).toBeNull();
      expect(result.current.isLoading).toBe(false);
      expect(axiosMock.history.get).toHaveLength(0);
    });

    it('lets passive readers share the owner\'s list', async () => {
      seedConfig();
      mockThreadPages(threadsApiUrl);
      const { result } = render(() => ({
        owner: useCurrentThreadList(),
        reader: useCurrentThreadList({ enabled: false }),
      }), { page: 'posts' });

      await waitFor(() => expect(result.current.reader.threads).toHaveLength(3));
      expect(result.current.reader.totalThreads).toEqual(6);
      expect(requests(threadsApiUrl)).toHaveLength(1);
    });

    it('does not fetch for a passive reader alone', () => {
      seedConfig();
      mockThreadPages(threadsApiUrl);
      const { result } = render(() => useCurrentThreadList({ enabled: false }), { page: 'posts' });

      expect(result.current.threads).toEqual([]);
      expect(result.current.isLoading).toBe(false);
      expect(axiosMock.history.get).toHaveLength(0);
    });

    it('loads a new list when a filter changes, and keeps the old one cached', async () => {
      seedConfig();
      mockThreadPages(threadsApiUrl);
      const { result } = render(() => ({
        list: useCurrentThreadList(),
        posts: usePostsContext(),
      }), { page: 'posts' });
      await waitFor(() => expect(result.current.list.isSuccess).toBe(true));

      act(() => result.current.posts.setPostsTypeFilter(ThreadType.QUESTION));

      await waitFor(() => expect(requests(threadsApiUrl)).toHaveLength(2));
      expect(requests(threadsApiUrl)[1].params).toMatchObject({ page: 1, thread_type: 'question' });
      expect(queryClient.getQueryData(threadKeys.list(courseId, postsParams))).toBeDefined();
    });

    it('loads the learner\'s posts on the learner endpoint', async () => {
      seedConfig();
      mockThreadPages(learnerApiUrl);
      const { result } = render(() => useCurrentThreadList(), { page: 'learners', learnerUsername: 'someone' });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(requests(learnerApiUrl)[0].params).toMatchObject({ username: 'someone', page: 1 });
      expect(requests(threadsApiUrl)).toHaveLength(0);
    });
  });

  describe('threadQuery', () => {
    it('fetches a thread and patches the lists that hold it', async () => {
      mockThreadPages(threadsApiUrl, { threadAttrs: { abuse_flagged_count: 3 } });
      await fetchList(postsParams);
      axiosMock.onGet(`${threadsApiUrl}thread-2/`).reply(200, Factory.build('thread', {
        id: 'thread-2', title: 'Fresh', users: { someone: { profile: { image: { image_url_small: 'x.png' } } } },
      }));

      const thread = await queryClient.fetchQuery(threadQuery('thread-2', courseId));

      expect(thread).toMatchObject({ id: 'thread-2', title: 'Fresh' });
      expect(axiosMock.history.get.at(-1).params).toEqual({ requested_fields: 'profile_image', course_id: courseId });
      const listThread = queryClient.getQueryData(threadKeys.list(courseId, postsParams)).pages[0].threads[1];
      expect(listThread).toMatchObject({ id: 'thread-2', title: 'Fresh', abuseFlaggedCount: 3 });
      expect(queryClient.getQueryData(threadKeys.avatars())).toHaveProperty('someone');
    });

    it('fails once on a 404', async () => {
      axiosMock.onGet(`${threadsApiUrl}thread-1/`).reply(404);

      await expect(queryClient.fetchQuery(threadQuery('thread-1', courseId))).rejects.toThrow();
      expect(axiosMock.history.get).toHaveLength(1);
    });
  });

  describe('useThread', () => {
    const threadUrl = `${threadsApiUrl}thread-2/`;

    it('takes a thread from a cached list without a request', async () => {
      mockThreadPages(threadsApiUrl);
      await fetchList(postsParams);
      axiosMock.onGet(threadUrl).reply(200, Factory.build('thread', { id: 'thread-2' }));

      const { result } = render(() => useThread('thread-2'));

      expect(result.current.data.id).toEqual('thread-2');
      expect(result.current.isSuccess).toBe(true);
      expect(requests(threadUrl)).toHaveLength(0);
    });

    it('fetches a thread that no list has (a direct link)', async () => {
      axiosMock.onGet(threadUrl).reply(200, Factory.build('thread', { id: 'thread-2' }));

      const { result } = render(() => useThread('thread-2'));

      expect(result.current.isLoading).toBe(true);
      await waitFor(() => expect(result.current.data?.id).toEqual('thread-2'));
      expect(requests(threadUrl)).toHaveLength(1);
      expect(requests(threadUrl)[0].params.course_id).toEqual(courseId);
    });

    it('refetches a listed thread with refetchOnMount: always', async () => {
      mockThreadPages(threadsApiUrl);
      await fetchList(postsParams);
      axiosMock.onGet(threadUrl).reply(200, Factory.build('thread', { id: 'thread-2', title: 'Fresh' }));

      const { result } = render(() => useThread('thread-2', { refetchOnMount: 'always' }));

      await waitFor(() => expect(result.current.data.title).toEqual('Fresh'));
      expect(requests(threadUrl)).toHaveLength(1);
    });

    it('does not fetch again once loaded', async () => {
      axiosMock.onGet(threadUrl).reply(200, Factory.build('thread', { id: 'thread-2' }));
      const first = render(() => useThread('thread-2'));
      await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
      first.unmount();

      const { result } = render(() => useThread('thread-2'));

      expect(result.current.isSuccess).toBe(true);
      expect(requests(threadUrl)).toHaveLength(1);
    });

    it('leaves no data when the thread cannot be fetched', async () => {
      axiosMock.onGet(threadUrl).reply(403);

      const { result } = render(() => useThread('thread-2'));

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.data).toBeUndefined();
      expect(requests(threadUrl)).toHaveLength(1);
    });

    it('does not fetch when disabled or without an id', () => {
      render(() => useThread('thread-2', { enabled: false }));
      render(() => useThread(undefined));

      expect(axiosMock.history.get).toHaveLength(0);
    });
  });

  describe('useCreateThread', () => {
    const variables = {
      courseId,
      topicId: 'topic-1',
      type: 'discussion',
      title: 'A title',
      content: 'Some content',
      following: true,
      anonymous: false,
      anonymousToPeers: false,
      cohort: '3',
      enableInContextSidebar: true,
      notifyAllLearners: false,
      recaptchaToken: 'token',
    };

    it('posts the thread, seeds its detail entry and invalidates the lists', async () => {
      mockThreadPages(threadsApiUrl);
      await fetchList(postsParams);
      axiosMock.onPost(threadsApiUrl).reply(200, Factory.build('thread', { id: 'new-thread', topic_id: 'topic-1' }));
      const { result } = render(() => useCreateThread());

      let thread;
      await act(async () => { thread = await result.current.mutateAsync(variables); });

      expect(thread).toMatchObject({ id: 'new-thread', topicId: 'topic-1' });
      expect(JSON.parse(axiosMock.history.post[0].data)).toMatchObject({
        course_id: courseId,
        topic_id: 'topic-1',
        type: 'discussion',
        title: 'A title',
        raw_body: 'Some content',
        following: true,
        group_id: '3',
        enable_in_context_sidebar: true,
        captcha_token: 'token',
      });
      expect(queryClient.getQueryData(threadKeys.detail('new-thread'))).toEqual(thread);
      expect(queryClient.getQueryState(threadKeys.list(courseId, postsParams)).isInvalidated).toBe(true);
      // Not spliced into the list: the server decides where it goes.
      expect(queryClient.getQueryData(threadKeys.list(courseId, postsParams)).pages[0].threads)
        .not.toContainEqual(expect.objectContaining({ id: 'new-thread' }));
    });

    it('defaults to the current course', async () => {
      axiosMock.onPost(threadsApiUrl).reply(200, Factory.build('thread'));
      const { result } = render(() => useCreateThread());

      await act(async () => { await result.current.mutateAsync({ ...variables, courseId: undefined }); });

      expect(JSON.parse(axiosMock.history.post[0].data).course_id).toEqual(courseId);
    });

    it('sets the rate-limit flag on a 429, logs and rejects', async () => {
      seedConfig();
      axiosMock.onPost(threadsApiUrl).reply(429);
      const { result } = render(() => useCreateThread());

      await act(async () => {
        await expect(result.current.mutateAsync(variables)).rejects.toThrow();
      });

      expect(queryClient.getQueryData(courseConfigQuery(courseId).queryKey).contentCreationRateLimited).toBe(true);
      expect(logError).toHaveBeenCalledTimes(1);
    });

    it('logs and rejects on other errors, without the rate-limit flag', async () => {
      seedConfig();
      axiosMock.onPost(threadsApiUrl).reply(500);
      const { result } = render(() => useCreateThread());

      await act(async () => {
        await expect(result.current.mutateAsync(variables)).rejects.toThrow();
      });

      expect(queryClient.getQueryData(courseConfigQuery(courseId).queryKey).contentCreationRateLimited).toBe(false);
      expect(logError).toHaveBeenCalledTimes(1);
    });
  });

  describe('useUpdateThread', () => {
    it('patches the lists and the detail with the response', async () => {
      mockThreadPages(threadsApiUrl, { threadAttrs: { abuse_flagged_count: 2 } });
      await fetchList(postsParams);
      queryClient.setQueryData(threadKeys.detail('thread-2'), { id: 'thread-2', voted: false });
      axiosMock.onPatch(`${threadsApiUrl}thread-2/`).reply(200, Factory.build('thread', { id: 'thread-2', voted: true }));
      const { result } = render(() => useUpdateThread());

      await act(async () => { await result.current.mutateAsync({ threadId: 'thread-2', voted: true }); });

      expect(JSON.parse(axiosMock.history.patch[0].data)).toEqual({ voted: true });
      const listThread = queryClient.getQueryData(threadKeys.list(courseId, postsParams)).pages[0].threads[1];
      expect(listThread).toMatchObject({ voted: true, abuseFlaggedCount: 2 });
      expect(queryClient.getQueryData(threadKeys.detail('thread-2')).voted).toBe(true);
    });

    it('logs a failure and leaves the list as it was', async () => {
      mockThreadPages(threadsApiUrl);
      await fetchList(postsParams);
      const before = queryClient.getQueryData(threadKeys.list(courseId, postsParams));
      axiosMock.onPatch(`${threadsApiUrl}thread-2/`).reply(500);
      const { result } = render(() => useUpdateThread());

      await act(async () => {
        await expect(result.current.mutateAsync({ threadId: 'thread-2', voted: true })).rejects.toThrow();
      });

      expect(logError).toHaveBeenCalledTimes(1);
      expect(queryClient.getQueryData(threadKeys.list(courseId, postsParams))).toBe(before);
    });
  });

  describe('useMarkThreadAsRead', () => {
    it('marks the thread as read at once, then patches it with the response', async () => {
      mockThreadPages(threadsApiUrl);
      await fetchList(postsParams);
      let respond;
      axiosMock.onPatch(`${threadsApiUrl}thread-2/`).reply(() => new Promise(resolve => { respond = resolve; }));
      const { result } = render(() => useMarkThreadAsRead());
      const listThread = () => queryClient.getQueryData(threadKeys.list(courseId, postsParams)).pages[0].threads[1];

      act(() => { result.current.mutate('thread-2'); });

      await waitFor(() => expect(listThread().read).toBe(true));
      expect(JSON.parse(axiosMock.history.patch[0].data)).toEqual({ read: true });

      await act(async () => {
        respond([200, Factory.build('thread', { id: 'thread-2', read: true, title: 'Updated' })]);
      });

      await waitFor(() => expect(listThread().title).toEqual('Updated'));
    });

    it('keeps the thread read when the request fails, and logs', async () => {
      mockThreadPages(threadsApiUrl);
      await fetchList(postsParams);
      axiosMock.onPatch(`${threadsApiUrl}thread-2/`).reply(500);
      const { result } = render(() => useMarkThreadAsRead());

      await act(async () => {
        await expect(result.current.mutateAsync('thread-2')).rejects.toThrow();
      });

      expect(queryClient.getQueryData(threadKeys.list(courseId, postsParams)).pages[0].threads[1].read).toBe(true);
      expect(logError).toHaveBeenCalledTimes(1);
    });
  });

  describe('useDeleteThread', () => {
    it('deletes the thread and removes it from the cache', async () => {
      mockThreadPages(threadsApiUrl);
      await fetchList(postsParams);
      queryClient.setQueryData(threadKeys.detail('thread-2'), { id: 'thread-2' });
      axiosMock.onDelete(`${threadsApiUrl}thread-2/`).reply(204);
      const { result } = render(() => useDeleteThread());

      await act(async () => { await result.current.mutateAsync('thread-2'); });

      expect(queryClient.getQueryData(threadKeys.list(courseId, postsParams)).pages[0].threads.map(t => t.id))
        .toEqual(['thread-1', 'thread-3']);
      expect(queryClient.getQueryData(threadKeys.detail('thread-2'))).toBeUndefined();
    });

    it('logs a failure and keeps the thread', async () => {
      mockThreadPages(threadsApiUrl);
      await fetchList(postsParams);
      axiosMock.onDelete(`${threadsApiUrl}thread-2/`).reply(403);
      const { result } = render(() => useDeleteThread());

      await act(async () => {
        await expect(result.current.mutateAsync('thread-2')).rejects.toThrow();
      });

      expect(queryClient.getQueryData(threadKeys.list(courseId, postsParams)).pages[0].threads).toHaveLength(3);
      expect(logError).toHaveBeenCalledTimes(1);
    });
  });

  describe('account activation email', () => {
    const renderShared = () => render(() => ({
      send: useSendAccountActivationEmail(),
      status: useAccountActivationEmailStatus(),
    }));

    it('starts idle', () => {
      const { result } = render(() => useAccountActivationEmailStatus());

      expect(result.current).toEqual('idle');
    });

    it('shares the latest status with every reader', async () => {
      axiosMock.onPost(activationEmailUrl).reply(200, {});
      const sender = renderShared();
      const reader = render(() => useAccountActivationEmailStatus());

      await act(async () => { await sender.result.current.send.mutateAsync(); });

      expect(axiosMock.history.post).toHaveLength(1);
      await waitFor(() => expect(sender.result.current.status).toEqual('success'));
      expect(reader.result.current).toEqual('success');
    });

    it('keeps the status for the session', async () => {
      axiosMock.onPost(activationEmailUrl).reply(200, {});
      const sender = renderShared();

      await act(async () => { await sender.result.current.send.mutateAsync(); });
      sender.unmount();

      const mutation = queryClient.getMutationCache().find({ mutationKey: accountActivationEmailMutationKey });
      expect(mutation.options.gcTime).toEqual(Infinity);
      expect(render(() => useAccountActivationEmailStatus()).result.current).toEqual('success');
    });

    it('reports pending while the request runs', async () => {
      let respond;
      axiosMock.onPost(activationEmailUrl).reply(() => new Promise(resolve => { respond = resolve; }));
      const { result } = renderShared();

      act(() => { result.current.send.mutate(); });

      await waitFor(() => expect(result.current.status).toEqual('pending'));
      await act(async () => { respond([200, {}]); });
      await waitFor(() => expect(result.current.status).toEqual('success'));
    });

    it('reports and logs an error', async () => {
      axiosMock.onPost(activationEmailUrl).reply(500);
      const { result } = renderShared();

      await act(async () => {
        await expect(result.current.send.mutateAsync()).rejects.toThrow();
      });

      await waitFor(() => expect(result.current.status).toEqual('error'));
      expect(logError).toHaveBeenCalledTimes(1);
    });
  });

  describe('useAuthorAvatar', () => {
    it('reads the avatar of a user seen in a thread, by camel-cased username', () => {
      queryClient.setQueryData(threadKeys.avatars(), {
        testUser: { profile: { image: { imageUrlSmall: 'small.png' } } },
      });

      const { result } = render(() => useAuthorAvatar('test_user'));

      expect(result.current).toEqual({ imageUrlSmall: 'small.png' });
    });

    it('is undefined for an unknown user, without fetching', () => {
      const { result } = render(() => useAuthorAvatar('nobody'));

      expect(result.current).toBeUndefined();
      expect(axiosMock.history.get).toHaveLength(0);
    });

    it('follows the avatars merged by a list fetch', async () => {
      mockThreadPages(threadsApiUrl, {
        threadAttrs: { users: { test_user: { profile: { image: { image_url_small: 'small.png' } } } } },
      });
      const { result } = render(() => useAuthorAvatar('test_user'));

      await act(async () => { await fetchList(postsParams); });

      await waitFor(() => expect(result.current).toEqual({ imageUrlSmall: 'small.png' }));
    });
  });

  describe('sortPinnedFirst', () => {
    it('puts pinned threads first, keeping the order otherwise', () => {
      const threads = [
        { id: 'a', pinned: false },
        { id: 'b', pinned: true },
        undefined,
        { id: 'c', pinned: false },
        { id: 'd', pinned: true },
      ];

      expect(sortPinnedFirst(threads).map(t => t.id)).toEqual(['b', 'd', 'a', 'c']);
    });
  });

  describe('withDirectLinkThread', () => {
    const threads = [{ id: 'a' }, { id: 'b' }];

    it('puts the open thread first when the list does not have it', () => {
      expect(withDirectLinkThread(threads, { id: 'z' }, false).map(t => t.id)).toEqual(['z', 'a', 'b']);
    });

    it('leaves the list alone when it has the open thread', () => {
      expect(withDirectLinkThread(threads, { id: 'b' }, false)).toBe(threads);
    });

    it('leaves the list alone when it is filtered', () => {
      expect(withDirectLinkThread(threads, { id: 'z' }, true)).toBe(threads);
    });

    it('leaves the list alone without an open thread', () => {
      expect(withDirectLinkThread(threads, undefined, false)).toBe(threads);
    });
  });
});
