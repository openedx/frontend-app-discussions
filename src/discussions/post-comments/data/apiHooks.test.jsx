import { act, renderHook, waitFor } from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { Factory } from 'rosie';

import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import { logError } from '@edx/frontend-platform/logging';
import { initializeMockApp } from '@edx/frontend-platform/testing';

import { createTestQueryClient, seedQueryData } from '../../../tests/queryClient';
import { createWrapper } from '../../../tests/render';
import { courseConfigQuery, DEFAULT_CONFIG } from '../../data/apiHooks';
import { getThreadsApiUrl } from '../../posts/data/api';
import { threadKeys } from '../../posts/data/apiHooks';
import { getCommentsApiUrl } from './api';
import {
  commentKeys,
  commentResponsesQuery,
  threadCommentsQuery,
  useAddComment,
  useCommentResponses,
  useDeleteComment,
  useEditComment,
  useEndorseComment,
  useThreadComments,
} from './apiHooks';
import { useCommentsContext } from './CommentsContext';

import '../../posts/data/__factories__';
import './__factories__';

jest.mock('@edx/frontend-platform/logging', () => ({
  ...jest.requireActual('@edx/frontend-platform/logging'),
  logError: jest.fn(),
}));

const courseId = 'course-v1:edX+DemoX+Demo_Course';
const threadId = 'test-thread';
const commentsApiUrl = getCommentsApiUrl();
const responsesUrl = (commentId) => `${commentsApiUrl}${commentId}/`;
const threadUrl = `${getThreadsApiUrl()}${threadId}/`;
const threadParams = { reverseOrder: true, threadType: 'discussion', enableInContextSidebar: false };

let axiosMock;
let queryClient;

const render = (hook, discussionContext = {}) => renderHook(hook, {
  wrapper: createWrapper({ queryClient, discussionContext: { courseId, ...discussionContext } }),
});

// Pages of `pageSize` comments out of `count`.
const mockCommentPages = (url, { count = 3, pageSize = 2, ...options } = {}) => {
  axiosMock.onGet(url).reply((config) => [200, Factory.build('commentsResult', {}, {
    count, pageSize, page: config.params.page, ...options,
  })]);
};

const requests = (url) => axiosMock.history.get.filter(request => request.url === url);

const comment = (id, attrs = {}) => ({
  id, threadId, parentId: null, endorsed: false, voted: false, ...attrs,
});

const listData = (...comments) => ({
  pages: [{ comments, pagination: { next: null, numPages: 1 } }],
  pageParams: [1],
});

const idsIn = (key) => queryClient.getQueryData(key)?.pages.flatMap(page => page.comments.map(item => item.id));

describe('post-comments apiHooks', () => {
  beforeEach(() => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3, username: 'abc123', administrator: true, roles: [],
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

  describe('threadCommentsQuery', () => {
    it('requests a page of the thread comments with the list parameters', async () => {
      mockCommentPages(commentsApiUrl);

      await queryClient.fetchInfiniteQuery(threadCommentsQuery(threadId, {
        reverseOrder: false, threadType: 'question', enableInContextSidebar: true,
      }));

      const [request] = requests(commentsApiUrl);
      expect(request.params).toEqual({
        thread_id: threadId,
        page: 1,
        reverse_order: false,
        requested_fields: 'profile_image',
        enable_in_context_sidebar: true,
        merge_question_type_responses: true,
      });
      expect(request.signal).toBeInstanceOf(AbortSignal);
    });

    it('does not merge question responses for discussions', async () => {
      mockCommentPages(commentsApiUrl);

      await queryClient.fetchInfiniteQuery(threadCommentsQuery(threadId, threadParams));

      expect(requests(commentsApiUrl)[0].params.merge_question_type_responses).toBeNull();
    });

    it('returns camelCased pages and knows when there is a next one', async () => {
      mockCommentPages(commentsApiUrl, { count: 3, pageSize: 2 });
      const options = threadCommentsQuery(threadId, threadParams);

      const data = await queryClient.fetchInfiniteQuery(options);

      expect(options.queryKey).toEqual(commentKeys.thread(threadId, threadParams));
      expect(data.pages[0].comments).toHaveLength(2);
      expect(data.pages[0].comments[0]).toMatchObject({ threadId, renderedBody: expect.any(String) });
      expect(data.pages[0].pagination).toMatchObject({ numPages: 2, next: expect.any(String) });
      expect(options.getNextPageParam(data.pages[0], data.pages, 1)).toBe(2);
      expect(options.getNextPageParam({ ...data.pages[0], pagination: { next: null } }, data.pages, 2))
        .toBeUndefined();
    });

    it('cancels the request through its signal', async () => {
      let signal;
      axiosMock.onGet(commentsApiUrl).reply((config) => {
        ({ signal } = config);
        return new Promise(() => {});
      });

      queryClient.prefetchInfiniteQuery(threadCommentsQuery(threadId, threadParams));
      await waitFor(() => expect(signal).toBeDefined());
      await queryClient.cancelQueries({ queryKey: commentKeys.threads() });

      expect(signal.aborted).toBe(true);
    });
  });

  describe('commentResponsesQuery', () => {
    it('requests a page of a comment responses', async () => {
      mockCommentPages(responsesUrl('comment-1'), { parentId: 'comment-1' });
      const options = commentResponsesQuery('comment-1', { reverseOrder: false });

      const data = await queryClient.fetchInfiniteQuery(options);

      const [request] = requests(responsesUrl('comment-1'));
      expect(request.params).toEqual({ page: 1, requested_fields: 'profile_image', reverse_order: false });
      expect(request.signal).toBeInstanceOf(AbortSignal);
      expect(options.queryKey).toEqual(commentKeys.responses('comment-1', { reverseOrder: false }));
      expect(data.pages[0].comments.every(item => item.parentId === 'comment-1')).toBe(true);
    });
  });

  describe('useThreadComments', () => {
    it('fetches with the sort order and sidebar flag from the contexts, page by page', async () => {
      mockCommentPages(commentsApiUrl, { count: 3, pageSize: 2 });
      const { result } = render(
        () => useThreadComments(threadId, { threadType: 'discussion' }),
        { enableInContextSidebar: true },
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(requests(commentsApiUrl)[0].params).toMatchObject({
        reverse_order: true, enable_in_context_sidebar: true,
      });
      expect(result.current.comments.map(item => item.id)).toEqual(['comment-1', 'comment-2']);
      expect(result.current.hasNextPage).toBe(true);

      await act(() => result.current.fetchNextPage());

      expect(requests(commentsApiUrl)[1].params).toMatchObject({ page: 2, enable_in_context_sidebar: true });
      await waitFor(() => expect(result.current.comments.map(item => item.id))
        .toEqual(['comment-1', 'comment-2', 'comment-3']));
      expect(result.current.hasNextPage).toBe(false);
    });

    it('refetches when the sort order changes', async () => {
      mockCommentPages(commentsApiUrl);
      const { result } = render(() => ({
        list: useThreadComments(threadId, { threadType: 'discussion' }),
        context: useCommentsContext(),
      }));
      await waitFor(() => expect(result.current.list.isSuccess).toBe(true));

      act(() => result.current.context.setSortOrder(false));

      await waitFor(() => expect(requests(commentsApiUrl)).toHaveLength(2));
      expect(requests(commentsApiUrl)[1].params.reverse_order).toBe(false);
    });

    it('de-duplicates comments across pages', () => {
      seedQueryData(queryClient, commentKeys.thread(threadId, threadParams), {
        pages: [
          { comments: [comment('a'), comment('b')], pagination: { next: 'x' } },
          { comments: [comment('b'), comment('c')], pagination: { next: null } },
        ],
        pageParams: [1, 2],
      });

      const { result } = render(() => useThreadComments(threadId, { threadType: 'discussion' }));

      expect(result.current.comments.map(item => item.id)).toEqual(['a', 'b', 'c']);
    });

    it('does not fetch when disabled or without a thread', () => {
      render(() => useThreadComments(threadId, { threadType: 'discussion', enabled: false }));
      const { result } = render(() => useThreadComments(undefined, { threadType: 'discussion' }));

      expect(axiosMock.history.get).toHaveLength(0);
      expect(result.current.comments).toEqual([]);
    });

    it('does not retry a 4xx', async () => {
      axiosMock.onGet(commentsApiUrl).reply(403);
      const { result } = render(() => useThreadComments(threadId, { threadType: 'discussion' }));

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(requests(commentsApiUrl)).toHaveLength(1);
    });
  });

  describe('useCommentResponses', () => {
    it('fetches the responses in the current sort order', async () => {
      mockCommentPages(responsesUrl('comment-1'), { parentId: 'comment-1' });
      const { result } = render(() => useCommentResponses('comment-1'));

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(requests(responsesUrl('comment-1'))[0].params.reverse_order).toBe(true);
      expect(result.current.comments).toHaveLength(2);
    });

    it('reads the cache when disabled', () => {
      queryClient.setQueryData(
        commentKeys.responses('comment-1', { reverseOrder: true }),
        listData(comment('reply-1', { parentId: 'comment-1' })),
      );

      const { result } = render(() => useCommentResponses('comment-1', { enabled: false }));

      expect(result.current.comments.map(item => item.id)).toEqual(['reply-1']);
      expect(axiosMock.history.get).toHaveLength(0);
    });
  });

  describe('useAddComment', () => {
    it('posts a response and adds it to the thread lists', async () => {
      const key = commentKeys.thread(threadId, threadParams);
      queryClient.setQueryData(key, listData(comment('comment-1')));
      axiosMock.onPost(commentsApiUrl).reply(200, Factory.build('comment', { id: 'new', thread_id: threadId }));
      const { result } = render(() => useAddComment());

      let created;
      await act(async () => {
        created = await result.current.mutateAsync({
          comment: 'Hello', threadId, enableInContextSidebar: true, recaptchaToken: 'token',
        });
      });

      expect(JSON.parse(axiosMock.history.post[0].data)).toEqual({
        thread_id: threadId,
        raw_body: 'Hello',
        parent_id: null,
        enable_in_context_sidebar: true,
        captcha_token: 'token',
      });
      expect(created).toMatchObject({ id: 'new', threadId });
      expect(idsIn(key)).toEqual(['comment-1', 'new']);
    });

    it('takes the sidebar flag from the context by default', async () => {
      axiosMock.onPost(commentsApiUrl).reply(200, Factory.build('comment'));
      const { result } = render(() => useAddComment(), { enableInContextSidebar: true });

      await act(() => result.current.mutateAsync({ comment: 'Hello', threadId }));

      expect(JSON.parse(axiosMock.history.post[0].data)).toMatchObject({
        enable_in_context_sidebar: true, captcha_token: '',
      });
    });

    it('shows the first reply to a comment that had none', async () => {
      axiosMock.onPost(commentsApiUrl).reply(200, Factory.build('comment', {
        id: 'reply-1', parent_id: 'comment-1',
      }));
      const { result } = render(() => ({
        add: useAddComment(),
        responses: useCommentResponses('comment-1', { enabled: false }),
      }));

      await act(() => result.current.add.mutateAsync({ comment: 'Hi', threadId, parentId: 'comment-1' }));
      await waitFor(() => expect(result.current.responses.comments.map(item => item.id)).toEqual(['reply-1']));
      expect(axiosMock.history.get).toHaveLength(0);
    });

    it.each([
      ['a response', null, commentsApiUrl, () => useThreadComments(threadId, { threadType: 'discussion' })],
      ['a reply', 'comment-1', responsesUrl('comment-1'), () => useCommentResponses('comment-1')],
    ])('keeps %s posted before loading the next page in place, once', async (_, parentId, url, useList) => {
      // The server sorts, so the new comment comes back on the next page too.
      const comments = Factory.buildList('comment', 4, { thread_id: threadId, parent_id: parentId });
      axiosMock.onGet(url).reply((config) => [200, config.params.page === 1
        ? { results: comments.slice(0, 3), pagination: { count: 5, num_pages: 2, next: 'page-2' } }
        : { results: comments.slice(3, 6), pagination: { count: 6, num_pages: 2, next: null } }]);
      const { result } = render(() => ({ add: useAddComment(), list: useList() }));
      await waitFor(() => expect(result.current.list.isSuccess).toBe(true));

      const posted = Factory.build('comment', { thread_id: threadId, parent_id: parentId });
      comments.push(posted);
      axiosMock.onPost(commentsApiUrl).reply(200, posted);
      await act(() => result.current.add.mutateAsync({ comment: 'Hi', threadId, parentId }));
      // Somebody else posts too.
      comments.push(Factory.build('comment', { thread_id: threadId, parent_id: parentId }));
      await act(() => result.current.list.fetchNextPage());

      const ids = comments.map(item => item.id);
      await waitFor(() => expect(result.current.list.comments.map(item => item.id))
        .toEqual([ids[0], ids[1], ids[2], ids[4], ids[3], ids[5]]));
    });

    it('sets the rate-limit flag on a 429, logs and rejects', async () => {
      seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, DEFAULT_CONFIG);
      axiosMock.onPost(commentsApiUrl).reply(429);
      const { result } = render(() => useAddComment());

      await act(async () => {
        await expect(result.current.mutateAsync({ comment: 'Hi', threadId })).rejects.toThrow();
      });

      expect(queryClient.getQueryData(courseConfigQuery(courseId).queryKey).contentCreationRateLimited).toBe(true);
      expect(logError).toHaveBeenCalledTimes(1);
    });

    it('logs and rejects on other errors, without the rate-limit flag', async () => {
      seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, DEFAULT_CONFIG);
      axiosMock.onPost(commentsApiUrl).reply(403);
      const { result } = render(() => useAddComment());

      await act(async () => {
        await expect(result.current.mutateAsync({ comment: 'Hi', threadId })).rejects.toThrow();
      });

      expect(queryClient.getQueryData(courseConfigQuery(courseId).queryKey).contentCreationRateLimited).toBe(false);
      expect(logError).toHaveBeenCalledTimes(1);
    });
  });

  describe('useEditComment', () => {
    it('sends the changes and patches the cached comment', async () => {
      const key = commentKeys.thread(threadId, threadParams);
      queryClient.setQueryData(key, listData(comment('comment-1')));
      axiosMock.onPatch(responsesUrl('comment-1')).reply(200, Factory.build('comment', {
        id: 'comment-1', voted: true, rendered_body: 'Edited',
      }));
      const { result } = render(() => useEditComment());

      await act(() => result.current.mutateAsync({
        commentId: 'comment-1', comment: 'Edited', voted: true, editReasonCode: 'reason',
      }));

      expect(JSON.parse(axiosMock.history.patch[0].data)).toEqual({
        raw_body: 'Edited', voted: true, edit_reason_code: 'reason',
      });
      expect(queryClient.getQueryData(key).pages[0].comments[0])
        .toMatchObject({ id: 'comment-1', voted: true, renderedBody: 'Edited' });
    });

    it('logs a failure', async () => {
      axiosMock.onPatch(responsesUrl('comment-1')).reply(500);
      const { result } = render(() => useEditComment());

      await act(async () => {
        await expect(result.current.mutateAsync({ commentId: 'comment-1', flagged: true })).rejects.toThrow();
      });

      expect(logError).toHaveBeenCalledTimes(1);
    });
  });

  describe('useEndorseComment', () => {
    const listKey = threadKeys.list(courseId, { endpoint: 'threads' });

    beforeEach(() => {
      queryClient.setQueryData(commentKeys.thread(threadId, threadParams), listData(comment('comment-1')));
      queryClient.setQueryData(listKey, {
        pages: [{ threads: [{ id: threadId, hasEndorsed: false }], pagination: {}, textSearchRewrite: null }],
        pageParams: [1],
      });
      axiosMock.onPatch(responsesUrl('comment-1')).reply(200, Factory.build('comment', {
        id: 'comment-1', endorsed: true,
      }));
    });

    it('endorses, then refetches the thread so the lists show it as answered', async () => {
      axiosMock.onGet(threadUrl).reply(200, Factory.build('thread', { id: threadId, has_endorsed: true }));
      const { result } = render(() => useEndorseComment());

      await act(() => result.current.mutateAsync({ commentId: 'comment-1', endorsed: true }));

      expect(JSON.parse(axiosMock.history.patch[0].data)).toEqual({ endorsed: true });
      expect(queryClient.getQueryData(commentKeys.thread(threadId, threadParams)).pages[0].comments[0].endorsed)
        .toBe(true);
      expect(requests(threadUrl)).toHaveLength(1);
      expect(queryClient.getQueryData(listKey).pages[0].threads[0].hasEndorsed).toBe(true);
      expect(queryClient.getQueryData(threadKeys.detail(threadId)).hasEndorsed).toBe(true);
    });

    it('still resolves when the thread refetch fails', async () => {
      axiosMock.onGet(threadUrl).reply(404);
      const { result } = render(() => useEndorseComment());

      await act(() => result.current.mutateAsync({ commentId: 'comment-1', endorsed: true, threadId }));

      expect(queryClient.getQueryData(commentKeys.thread(threadId, threadParams)).pages[0].comments[0].endorsed)
        .toBe(true);
      expect(result.current.isSuccess).toBe(true);
    });

    it('logs a failed endorsement and does not refetch the thread', async () => {
      axiosMock.onPatch(responsesUrl('comment-1')).reply(403);
      const { result } = render(() => useEndorseComment());

      await act(async () => {
        await expect(result.current.mutateAsync({ commentId: 'comment-1', endorsed: true, threadId }))
          .rejects.toThrow();
      });

      expect(logError).toHaveBeenCalledTimes(1);
      expect(requests(threadUrl)).toHaveLength(0);
    });
  });

  describe('useDeleteComment', () => {
    it('deletes the comment and removes it from the cache', async () => {
      const key = commentKeys.responses('comment-1', { reverseOrder: true });
      queryClient.setQueryData(key, listData(comment('reply-1', { parentId: 'comment-1' }), comment('reply-2')));
      axiosMock.onDelete(responsesUrl('reply-1')).reply(204);
      const { result } = render(() => useDeleteComment());

      await act(() => result.current.mutateAsync({ commentId: 'reply-1' }));

      expect(idsIn(key)).toEqual(['reply-2']);
    });

    it('logs a failure and keeps the comment', async () => {
      const key = commentKeys.responses('comment-1', { reverseOrder: true });
      queryClient.setQueryData(key, listData(comment('reply-1', { parentId: 'comment-1' })));
      axiosMock.onDelete(responsesUrl('reply-1')).reply(403);
      const { result } = render(() => useDeleteComment());

      await act(async () => {
        await expect(result.current.mutateAsync({ commentId: 'reply-1' })).rejects.toThrow();
      });

      expect(logError).toHaveBeenCalledTimes(1);
      expect(idsIn(key)).toEqual(['reply-1']);
    });
  });
});
