import { useContext, useMemo } from 'react';

import {
  infiniteQueryOptions, useInfiniteQuery, useMutation, useQueryClient,
} from '@tanstack/react-query';

import { camelCaseObject } from '@edx/frontend-platform';
import { logError } from '@edx/frontend-platform/logging';

import { queryDefaults } from '../../../data/queryClient';
import DiscussionContext from '../../common/context';
import { setContentCreationRateLimited } from '../../data/apiHooks';
import { threadQuery } from '../../posts/data/apiHooks';
import { getHttpErrorStatus } from '../../utils';
import {
  deleteComment, getCommentResponses, getThreadComments, postComment, updateComment,
} from './api';
import {
  appendComment, commentKeys, patchComment, removeComment,
} from './commentCache';
import { useCommentsContext } from './CommentsContext';

export { commentKeys };

// One page of comments, camelCased.
const toCommentsPage = (data) => {
  const { results, pagination } = camelCaseObject(data);
  return { comments: results, pagination };
};

const getNextCommentsPageParam = (lastPage, allPages, lastPageParam) => (
  lastPage.pagination?.next ? lastPageParam + 1 : undefined
);

// Every comment of every loaded page, once each.
const flattenComments = (pages) => {
  const seen = new Set();
  return (pages ?? []).flatMap(page => page.comments).filter(comment => {
    if (seen.has(comment.id)) {
      return false;
    }
    seen.add(comment.id);
    return true;
  });
};

/**
 * The responses to a thread (its top-level comments).
 * @param {string} threadId
 * @param {{reverseOrder: boolean, threadType: string, enableInContextSidebar: boolean}} params
 */
export const threadCommentsQuery = (threadId, { reverseOrder, threadType, enableInContextSidebar = false }) => (
  infiniteQueryOptions({
    ...queryDefaults,
    queryKey: commentKeys.thread(threadId, { reverseOrder, threadType, enableInContextSidebar }),
    queryFn: async ({ pageParam, signal }) => toCommentsPage(await getThreadComments(threadId, {
      page: pageParam, reverseOrder, threadType, enableInContextSidebar, signal,
    })),
    initialPageParam: 1,
    getNextPageParam: getNextCommentsPageParam,
  })
);

/**
 * The responses to a comment.
 * @param {string} commentId
 * @param {{reverseOrder: boolean}} params
 */
export const commentResponsesQuery = (commentId, { reverseOrder }) => infiniteQueryOptions({
  ...queryDefaults,
  queryKey: commentKeys.responses(commentId, { reverseOrder }),
  queryFn: async ({ pageParam, signal }) => toCommentsPage(await getCommentResponses(commentId, {
    page: pageParam, reverseOrder, signal,
  })),
  initialPageParam: 1,
  getNextPageParam: getNextCommentsPageParam,
});

/**
 * A thread's comments, in the current sort order. `CommentsView` owns it.
 * Returns the infinite query plus `comments` (every loaded page, de-duplicated by id).
 */
export const useThreadComments = (threadId, { threadType, enabled = true } = {}) => {
  const { enableInContextSidebar } = useContext(DiscussionContext);
  const { sortOrder } = useCommentsContext();
  const query = useInfiniteQuery({
    ...threadCommentsQuery(threadId, { reverseOrder: sortOrder, threadType, enableInContextSidebar }),
    enabled: enabled && Boolean(threadId),
  });
  const pages = query.data?.pages;
  const comments = useMemo(() => flattenComments(pages), [pages]);
  return { ...query, comments };
};

/**
 * A comment's responses, in the current sort order. Each `Comment` owns its own, enabled
 * when `hasChildren && showFullThread`. Disabled, it still returns what is cached, such as
 * the first reply to a comment that had none.
 * Returns the infinite query plus `comments` (every loaded page, de-duplicated by id).
 */
export const useCommentResponses = (commentId, { enabled = true } = {}) => {
  const { sortOrder } = useCommentsContext();
  const query = useInfiniteQuery({
    ...commentResponsesQuery(commentId, { reverseOrder: sortOrder }),
    enabled: enabled && Boolean(commentId),
  });
  const pages = query.data?.pages;
  const comments = useMemo(() => flattenComments(pages), [pages]);
  return { ...query, comments };
};

/**
 * Post a response or comment. Variables: `{ comment, threadId, parentId,
 * enableInContextSidebar, recaptchaToken }`; `enableInContextSidebar` defaults to the
 * current context. `mutateAsync` resolves with the new comment, camelCased, and rejects
 * on failure. A 429 sets the rate-limit flag.
 */
export const useAddComment = () => {
  const client = useQueryClient();
  const { courseId, enableInContextSidebar: currentEnableInContextSidebar } = useContext(DiscussionContext);
  const { sortOrder } = useCommentsContext();
  return useMutation({
    mutationFn: async ({
      comment,
      threadId,
      parentId = null,
      enableInContextSidebar = currentEnableInContextSidebar ?? false,
      recaptchaToken = '',
    }) => camelCaseObject(await postComment(comment, threadId, parentId, enableInContextSidebar, recaptchaToken)),
    onSuccess: (newComment) => appendComment(client, newComment, { reverseOrder: sortOrder }),
    onError: (error) => {
      if (getHttpErrorStatus(error) === 429) {
        setContentCreationRateLimited(client, courseId);
      }
      logError(error);
    },
  });
};

/**
 * Update a response or comment. Variables: `{ commentId, comment, voted, flagged, endorsed,
 * editReasonCode }`. `mutateAsync` resolves with the updated comment.
 */
export const useEditComment = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ commentId, ...updates }) => camelCaseObject(await updateComment(commentId, updates)),
    onSuccess: (comment, { commentId }) => patchComment(client, commentId, comment),
    onError: (error) => logError(error),
  });
};

/**
 * Endorse a response, or take the endorsement back. Variables: `{ commentId, endorsed,
 * threadId }`; `threadId` defaults to the comment's. Then refetches the thread, so
 * `hasEndorsed` updates in the post and the lists. `mutateAsync` resolves once the thread
 * has been refetched (or failed to).
 */
export const useEndorseComment = () => {
  const client = useQueryClient();
  const { courseId } = useContext(DiscussionContext);
  return useMutation({
    mutationFn: async ({ commentId, endorsed }) => (
      camelCaseObject(await updateComment(commentId, { endorsed }))
    ),
    onSuccess: async (comment, { commentId, threadId = comment.threadId }) => {
      patchComment(client, commentId, comment);
      try {
        // `threadQuery`'s `queryFn` patches the lists too.
        await client.fetchQuery(threadQuery(threadId, courseId));
      } catch (error) {
        // Logged by `useQueryErrorLogging`. The endorsement itself went through.
      }
    },
    onError: (error) => logError(error),
  });
};

/**
 * Delete a response or comment. Variables: `{ commentId }`.
 */
export const useDeleteComment = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ commentId }) => deleteComment(commentId),
    onSuccess: (data, { commentId }) => removeComment(client, commentId),
    onError: (error) => logError(error),
  });
};
