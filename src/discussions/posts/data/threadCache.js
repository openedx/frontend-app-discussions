import { APP_ID } from '../../../data/queryClient';

// Defined here rather than in `apiHooks.js` so the cache helpers can use them without an
// import cycle. `apiHooks.js` re-exports them.
export const threadKeys = {
  all: [APP_ID, 'threads'],
  lists: (courseId) => [...threadKeys.all, 'list', courseId],
  list: (courseId, params) => [...threadKeys.lists(courseId), params],
  details: () => [...threadKeys.all, 'detail'],
  detail: (threadId) => [...threadKeys.details(), threadId],
  avatars: () => [...threadKeys.all, 'avatars'],
};

// Every cached thread list, of every course.
const allListsKey = [...threadKeys.all, 'list'];

const getListQueries = (client) => client.getQueryCache().findAll({ queryKey: allListsKey });

const listHasThread = (data, threadId) => Boolean(
  data?.pages?.some(page => page.threads.some(thread => thread.id === threadId)),
);

// Apply `updateThreads` to the threads of every page of every list that holds `threadId`.
// Lists without it are left alone, so their observers are not notified.
const updateListsWithThread = (client, threadId, updateThreads) => {
  getListQueries(client).forEach(query => {
    if (listHasThread(query.state.data, threadId)) {
      client.setQueryData(query.queryKey, (old) => ({
        ...old,
        pages: old.pages.map(page => ({ ...page, threads: updateThreads(page.threads) })),
      }));
    }
  });
};

/**
 * The most recently updated copy of a thread among the cached lists, with the time that
 * list was updated.
 * @returns {{thread: object, updatedAt: number}|undefined}
 */
export const findThreadListEntry = (client, threadId) => {
  let found;
  getListQueries(client).forEach(query => {
    const { data, dataUpdatedAt } = query.state;
    if (found && found.updatedAt >= dataUpdatedAt) {
      return;
    }
    const thread = data?.pages?.flatMap(page => page.threads).find(item => item.id === threadId);
    if (thread) {
      found = { thread, updatedAt: dataUpdatedAt };
    }
  });
  return found;
};

/**
 * A thread as found in the cached lists, or `undefined`.
 */
export const findThreadInLists = (client, threadId) => findThreadListEntry(client, threadId)?.thread;

// Keep the old `abuseFlaggedCount`: only lists return it.
const mergeThread = (old, patch) => ({
  ...old,
  ...patch,
  abuseFlaggedCount: old.abuseFlaggedCount || false,
});

/**
 * Merge `patch` into the thread's detail entry (if there is one) and into every list page
 * that holds it.
 */
export const patchThread = (client, threadId, patch) => {
  const detailKey = threadKeys.detail(threadId);
  if (client.getQueryData(detailKey) !== undefined) {
    client.setQueryData(detailKey, (old) => mergeThread(old, patch));
  }
  updateListsWithThread(client, threadId, threads => threads.map(
    thread => (thread.id === threadId ? mergeThread(thread, patch) : thread),
  ));
};

/**
 * Replace the detail entry of each of `threads` that already has one with the fresh object.
 */
export const syncDetails = (client, threads) => {
  threads.forEach(thread => {
    const detailKey = threadKeys.detail(thread.id);
    if (client.getQueryData(detailKey) !== undefined) {
      client.setQueryData(detailKey, thread);
    }
  });
};

/**
 * Take a thread out of every list page and drop its detail entry.
 */
export const removeThread = (client, threadId) => {
  updateListsWithThread(client, threadId, threads => threads.filter(thread => thread.id !== threadId));
  client.removeQueries({ queryKey: threadKeys.detail(threadId), exact: true });
};

/**
 * Merge the `users` of each thread into the avatars entry, a map of every user seen so far.
 */
export const mergeAvatars = (client, threads) => {
  const users = Object.assign({}, ...threads.map(thread => thread.users));
  if (Object.keys(users).length === 0) {
    return;
  }
  client.setQueryData(threadKeys.avatars(), (old) => ({ ...old, ...users }));
};
