import {
  useCallback, useContext, useEffect, useMemo, useRef,
} from 'react';

import { useInfiniteQuery } from '@tanstack/react-query';
import { v4 as uuidv4 } from 'uuid';

import { sendTrackEvent } from '@openedx/frontend-base';

import DiscussionContext from '@src/discussions/common/context';
import { useMarkThreadAsRead, useThread } from '@src/discussions/posts/data/apiHooks';
import { filterPosts } from '@src/discussions/utils';
import { threadCommentsQuery, useThreadComments } from './apiHooks';
import { useCommentsContext } from './CommentsContext';
import { useDraftsContext } from './DraftsContext';

const trackLoadMoreEvent = (postId, params) => (
  sendTrackEvent(
    'edx.forum.responses.loadMore',
    {
      postId,
      params,
    },
  )
);

const NO_THREAD = {};

/**
 * The open thread. The caller (`PostCommentsView`) is the fetching owner of its query.
 * Marks the thread as read when it is opened.
 * @returns {{thread: object, isLoading: boolean}} `thread` is `{}` until it is loaded.
 */
export function usePost(postId) {
  const { data: thread, isLoading } = useThread(postId);
  const { mutate: markThreadAsRead } = useMarkThreadAsRead();
  // The thread may load after the view opens.  It is checked once each time it is opened, not on every update to it.
  const checkedPostId = useRef(null);

  useEffect(() => {
    if (thread && checkedPostId.current !== postId) {
      checkedPostId.current = postId;
      if (!thread.read) {
        markThreadAsRead(postId);
      }
    }
  }, [postId, thread, markThreadAsRead]);

  return { thread: thread || NO_THREAD, isLoading };
}

/**
 * The responses to the open thread. The caller (`CommentsView`) is the fetching owner of
 * their query.
 */
export function usePostComments(threadType) {
  const { postId } = useContext(DiscussionContext);
  const { sortOrder: reverseOrder } = useCommentsContext();
  const {
    comments, data, isLoading: isLoadingFirstPage, isFetchingNextPage, hasNextPage, fetchNextPage,
  } = useThreadComments(postId, { threadType });
  const pageParams = data?.pageParams;
  const currentPage = pageParams?.[pageParams.length - 1] ?? null;

  const endorsedComments = useMemo(() => (
    [...filterPosts(comments, 'endorsed')]
  ), [comments]);

  const unEndorsedComments = useMemo(() => (
    [...filterPosts(comments, 'unendorsed')]
  ), [comments]);

  const handleLoadMoreResponses = useCallback(async () => {
    const params = {
      threadType,
      page: currentPage + 1,
      reverseOrder,
    };
    await fetchNextPage();
    trackLoadMoreEvent(postId, params);
  }, [currentPage, threadType, postId, reverseOrder, fetchNextPage]);

  return {
    endorsedComments,
    unEndorsedComments,
    hasMorePages: Boolean(hasNextPage),
    isLoading: isLoadingFirstPage || isFetchingNextPage,
    handleLoadMoreResponses,
  };
}

/**
 * Whether the thread has any responses loaded. Reads `CommentsView`'s query passively.
 * While the responses load in a new sort order, answers for the previous order, so the
 * sort dropdown stays put until the new list arrives.
 */
export function useHasComments(postId, threadType) {
  const { enableInContextSidebar } = useContext(DiscussionContext);
  const { sortOrder } = useCommentsContext();
  const listParams = { threadType, enableInContextSidebar };
  const { data: current } = useInfiniteQuery({
    ...threadCommentsQuery(postId, { ...listParams, reverseOrder: sortOrder }),
    enabled: false,
  });
  const { data: previous } = useInfiniteQuery({
    ...threadCommentsQuery(postId, { ...listParams, reverseOrder: !sortOrder }),
    enabled: false,
  });
  const data = current ?? previous;
  return Boolean(data?.pages.some(page => page.comments.length > 0));
}

export const useDraftContent = () => {
  const { draftComments: comments, draftResponses: responses } = useDraftsContext();

  const getObjectByParentId = (data, parentId, isComment, id) => Object.values(data)
    .find(draft => (isComment ? draft.parentId === parentId && (id ? draft.id === id : draft.isNewContent === true)
      : draft.threadId === parentId && (id ? draft.id === id : draft.isNewContent === true)));

  const updateDraftData = (draftData, newDraftObject) => ({
    ...draftData,
    [newDraftObject.id]: newDraftObject,
  });

  const addDraftContent = (content, parentId, id, threadId) => {
    const data = parentId ? comments : responses;
    const draftParentId = parentId || threadId;
    const isComment = !!parentId;
    const existingObj = getObjectByParentId(data, draftParentId, isComment, id);
    const newObject = existingObj
      ? { ...existingObj, content }
      : {
          threadId,
          content,
          parentId,
          id: id || uuidv4(),
          isNewContent: !id,
        };

    const updatedComments = parentId ? updateDraftData(comments, newObject) : comments;
    const updatedResponses = !parentId ? updateDraftData(responses, newObject) : responses;

    return { updatedComments, updatedResponses };
  };

  const getDraftContent = (parentId, threadId, id) => {
    if (id) {
      return parentId ? comments?.[id]?.content : responses?.[id]?.content;
    }

    const data = parentId ? comments : responses;
    const draftParentId = parentId || threadId;
    const isComment = !!parentId;

    return getObjectByParentId(data, draftParentId, isComment, id)?.content;
  };

  const removeItem = (draftData, objId) => {
    const newDraftData = { ...draftData };
    delete newDraftData[objId];
    return newDraftData;
  };

  const updateContent = (items, itemId, parentId, isComment) => {
    const itemObj = itemId ? items[itemId] : getObjectByParentId(items, parentId, isComment, itemId);
    return itemObj ? removeItem(items, itemObj.id) : items;
  };

  const removeDraftContent = (parentId, id, threadId) => {
    const updatedResponses = !parentId ? updateContent(responses, id, threadId, false) : responses;
    const updatedComments = parentId ? updateContent(comments, id, parentId, true) : comments;

    return { updatedResponses, updatedComments };
  };

  return {
    addDraftContent,
    getDraftContent,
    removeDraftContent,
  };
};
