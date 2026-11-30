import { APP_ID } from '../../../data/queryClient';

// Defined here rather than in `apiHooks.js` so the cache helpers can use them without an
// import cycle. `apiHooks.js` re-exports them.
export const commentKeys = {
  all: [APP_ID, 'comments'],
  // Every cached list of a thread's comments, of every thread.
  threads: () => [...commentKeys.all, 'thread'],
  // Every cached list of one thread's comments, whatever the sort order.
  threadLists: (threadId) => [...commentKeys.threads(), threadId],
  thread: (threadId, { reverseOrder, threadType, enableInContextSidebar }) => [
    ...commentKeys.threadLists(threadId), { reverseOrder, threadType, enableInContextSidebar },
  ],
  // Every cached list of responses to a comment, of every comment.
  allResponses: () => [...commentKeys.all, 'responses'],
  // Every cached list of responses to one comment, whatever the sort order.
  responsesLists: (commentId) => [...commentKeys.allResponses(), commentId],
  responses: (commentId, { reverseOrder }) => [...commentKeys.responsesLists(commentId), { reverseOrder }],
};

const listHasComment = (data, commentId) => Boolean(
  data?.pages?.some(page => page.comments.some(comment => comment.id === commentId)),
);

// Apply `updateComments` to the comments of every page of every list (of both kinds) that
// holds `commentId`. Lists without it are left alone, so their observers are not notified.
const updateListsWithComment = (client, commentId, updateComments) => {
  client.getQueryCache().findAll({ queryKey: commentKeys.all }).forEach(query => {
    if (listHasComment(query.state.data, commentId)) {
      client.setQueryData(query.queryKey, (old) => ({
        ...old,
        pages: old.pages.map(page => ({ ...page, comments: updateComments(page.comments) })),
      }));
    }
  });
};

/**
 * Merge `patch` into every cached copy of a comment.
 */
export const patchComment = (client, commentId, patch) => {
  updateListsWithComment(client, commentId, comments => comments.map(
    comment => (comment.id === commentId ? { ...comment, ...patch } : comment),
  ));
};

/**
 * Take a comment out of every cached list.
 */
export const removeComment = (client, commentId) => {
  updateListsWithComment(client, commentId, comments => comments.filter(comment => comment.id !== commentId));
};

// A list holding only `comment`, as a single-page response would leave it.
const singleCommentList = (comment) => ({
  pages: [{ comments: [comment], pagination: { next: null, numPages: 1 } }],
  pageParams: [1],
});

const appendToLastPage = (data, comment) => {
  if (listHasComment(data, comment.id)) {
    return data;
  }
  const lastIndex = data.pages.length - 1;
  return {
    ...data,
    pages: data.pages.map((page, index) => (
      index === lastIndex ? { ...page, comments: [...page.comments, comment] } : page
    )),
  };
};

/**
 * Add a new comment at the end of every cached list it belongs to: its parent's responses
 * when it has a parent, otherwise its thread's comments.
 *
 * A reply to a comment that had none has nothing to be added to (that comment's responses
 * query is disabled), so the list is created with it, for both sort orders, and the reply
 * shows up whichever order the user picks next. When only the other order is cached, the
 * list for `sortParams.reverseOrder` is created.
 * @param {object} comment The new comment, camelCased.
 * @param {{reverseOrder: boolean}} sortParams The current sort order.
 */
export const appendComment = (client, comment, { reverseOrder }) => {
  const listsKey = comment.parentId
    ? commentKeys.responsesLists(comment.parentId)
    : commentKeys.threadLists(comment.threadId);
  const cachedLists = client.getQueryCache().findAll({ queryKey: listsKey })
    .filter(query => query.state.data?.pages);
  cachedLists.forEach(query => {
    client.setQueryData(query.queryKey, (old) => appendToLastPage(old, comment));
  });

  if (comment.parentId) {
    const orders = cachedLists.length ? [reverseOrder] : [true, false];
    orders.forEach(order => {
      const key = commentKeys.responses(comment.parentId, { reverseOrder: order });
      if (client.getQueryData(key) === undefined) {
        client.setQueryData(key, singleCommentList(comment));
      }
    });
  }
};
