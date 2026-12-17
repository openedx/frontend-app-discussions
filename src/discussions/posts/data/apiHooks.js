import { useContext, useMemo } from 'react';

import {
  infiniteQueryOptions,
  queryOptions,
  skipToken,
  useInfiniteQuery,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import camelCase from 'lodash/camelCase';

import { camelCaseObject, logError, SiteContext } from '@openedx/frontend-base';

import { appId } from '@src/constants';
import { useCurrentCategoryGrouping, useTopicsUnderCategory } from '@src/data/apiHooks';
import { PostsStatusFilter, ThreadType } from '@src/data/constants';
import { queryDefaults } from '@src/data/queryClient';
import DiscussionContext from '@src/discussions/common/context';
import {
  setContentCreationRateLimited, useCourseConfig, useIsCourseConfigLoaded,
} from '@src/discussions/data/apiHooks';
import { getUserPosts } from '@src/discussions/learners/data/api';
import { useLearnersContext } from '@src/discussions/learners/data/LearnersContext';
import { getHttpErrorStatus } from '@src/discussions/utils';
import {
  deleteThread, getThread, getThreads, postThread, sendEmailForAccountActivation, updateThread,
} from './api';
import { usePostsContext } from './PostsContext';
import {
  findThreadInLists,
  findThreadListEntry,
  mergeAvatars,
  patchThread,
  removeThread,
  syncDetails,
  threadKeys,
} from './threadCache';

export { threadKeys };

export const ThreadListEndpoint = {
  THREADS: 'threads',
  LEARNER: 'learner',
};

/**
 * Request options for `getThreads`.
 */
export const getThreadsRequestOptions = ({
  topicIds, orderBy, author = null, filters = {}, countFlagged,
}, page) => {
  const options = {
    orderBy,
    topicIds,
    page,
    author,
    countFlagged,
  };
  if (filters.status === PostsStatusFilter.FOLLOWING) {
    options.following = true;
  }
  if (filters.status === PostsStatusFilter.UNREAD) {
    options.view = 'unread';
  }
  if (filters.status === PostsStatusFilter.UNANSWERED) {
    options.view = 'unanswered';
  }
  if (filters.status === PostsStatusFilter.UNRESPONDED) {
    options.view = 'unresponded';
  }
  if (filters.status === PostsStatusFilter.REPORTED) {
    options.flagged = true;
  }
  if (filters.postType !== ThreadType.ALL) {
    options.threadType = filters.postType;
  }
  if (filters.search) {
    options.textSearch = filters.search;
  }
  if (filters.cohort) {
    options.cohort = filters.cohort;
  }
  return options;
};

/**
 * Request options for `getUserPosts`: no topics, and the status
 * filter goes in `status` (there is no "following").
 */
export const getLearnerPostsRequestOptions = ({
  orderBy, author = null, filters = {}, countFlagged,
}, page) => {
  const options = {
    orderBy,
    page,
    author,
    countFlagged,
  };
  if (filters.status === PostsStatusFilter.UNREAD) {
    options.status = 'unread';
  }
  if (filters.status === PostsStatusFilter.UNANSWERED) {
    options.status = 'unanswered';
  }
  if (filters.status === PostsStatusFilter.REPORTED) {
    options.status = 'flagged';
  }
  if (filters.status === PostsStatusFilter.UNRESPONDED) {
    options.status = 'unresponded';
  }
  if (filters.postType !== ThreadType.ALL) {
    options.threadType = filters.postType;
  }
  if (filters.search) {
    options.textSearch = filters.search;
  }
  if (filters.cohort) {
    options.cohort = filters.cohort;
  }
  return options;
};

/**
 * Fetch one page of a thread list.
 * @returns {Promise<{threads: object[], pagination: object, textSearchRewrite: ?string}>}
 */
export const fetchThreadListPage = async (courseId, params, page) => {
  const data = params.endpoint === ThreadListEndpoint.LEARNER
    ? await getUserPosts(courseId, getLearnerPostsRequestOptions(params, page))
    : await getThreads(courseId, getThreadsRequestOptions(params, page));
  const { results, pagination, textSearchRewrite } = camelCaseObject(data);
  return { threads: results, pagination, textSearchRewrite: textSearchRewrite ?? null };
};

/**
 * A thread list. `params` is `{ endpoint, topicIds, orderBy, filters, author, countFlagged }`,
 * as `useThreadListParams()` returns it.
 */
export const threadListQuery = (courseId, params) => infiniteQueryOptions({
  ...queryDefaults,
  queryKey: threadKeys.list(courseId, params),
  queryFn: async ({ client, pageParam }) => {
    const page = await fetchThreadListPage(courseId, params, pageParam);
    syncDetails(client, page.threads);
    mergeAvatars(client, page.threads);
    return page;
  },
  initialPageParam: 1,
  getNextPageParam: (lastPage, allPages, lastPageParam) => (
    lastPageParam < lastPage.pagination.numPages ? lastPageParam + 1 : undefined
  ),
});

/**
 * One thread. The lists follow what it fetches. Set no `staleTime` here, so `fetchQuery`
 * refetches: `useThread` adds `staleTime: Infinity`.
 */
export const threadQuery = (threadId, courseId) => queryOptions({
  ...queryDefaults,
  queryKey: threadKeys.detail(threadId),
  queryFn: async ({ client }) => {
    const thread = camelCaseObject(await getThread(threadId, courseId));
    patchThread(client, threadId, thread);
    mergeAvatars(client, [thread]);
    return thread;
  },
});

/**
 * The parameters of the thread list for the current route, or `undefined` when a
 * prerequisite is missing (config not loaded, no author, topics not loaded yet...).
 * Port of the list logic in `PostsView`, `PostsList` and `LearnerPostsView`.
 */
export const useThreadListParams = () => {
  const {
    courseId, page, topicId, category, learnerUsername, enableInContextSidebar,
  } = useContext(DiscussionContext);
  const { authenticatedUser } = useContext(SiteContext);
  const { filters, sortedBy } = usePostsContext();
  const { postFilter } = useLearnersContext();
  const { hasModerationPrivileges, isUserAdmin } = useCourseConfig();
  const isConfigLoaded = useIsCourseConfigLoaded();
  const groupedCategory = useCurrentCategoryGrouping(category);
  // If grouping at subsection is enabled, only apply it in the in-context sidebar.
  const categoryTopicIds = useTopicsUnderCategory(enableInContextSidebar ? groupedCategory : category);
  const username = authenticatedUser?.username;

  return useMemo(() => {
    if (!courseId || !isConfigLoaded) {
      return undefined;
    }
    const countFlagged = (hasModerationPrivileges || isUserAdmin) || undefined;
    const postsParams = {
      endpoint: ThreadListEndpoint.THREADS,
      topicIds: null,
      orderBy: sortedBy,
      filters,
      author: null,
      countFlagged,
    };

    switch (page) {
      case 'learners': {
        // Deleted content has its own list: `useDeletedContent()`.
        if (!learnerUsername || postFilter.status === PostsStatusFilter.DELETED) {
          return undefined;
        }
        const { orderBy, ...learnerFilters } = postFilter;
        return {
          endpoint: ThreadListEndpoint.LEARNER,
          topicIds: null,
          orderBy,
          filters: learnerFilters,
          author: learnerUsername,
          countFlagged,
        };
      }
      case 'my-posts':
        if (!username) {
          return undefined;
        }
        return {
          ...postsParams,
          endpoint: filters.search === '' ? ThreadListEndpoint.LEARNER : ThreadListEndpoint.THREADS,
          author: username,
        };
      case 'posts':
        return postsParams;
      case 'topics':
        return topicId ? { ...postsParams, topicIds: [topicId] } : undefined;
      case 'category':
        return categoryTopicIds ? { ...postsParams, topicIds: categoryTopicIds } : undefined;
      default:
        return undefined;
    }
  }, [
    courseId, isConfigLoaded, hasModerationPrivileges, isUserAdmin, sortedBy, filters, page,
    learnerUsername, postFilter, username, topicId, categoryTopicIds,
  ]);
};

/**
 * The thread list for the current route. `PostsList` and `LearnerPostsView` own it: every
 * other reader passes `enabled: false`.
 * Returns the infinite query, plus `threads` (every loaded page, de-duplicated by id),
 * `totalThreads` (the last page's count, `null` before the first page) and
 * `textSearchRewrite`. `params` is what `useThreadListParams()` returned.
 */
export const useCurrentThreadList = ({ enabled = true } = {}) => {
  const { courseId } = useContext(DiscussionContext);
  const params = useThreadListParams();
  const query = useInfiniteQuery({
    ...threadListQuery(courseId, params ?? null),
    enabled: enabled && params !== undefined,
  });
  const pages = query.data?.pages;

  const threads = useMemo(() => {
    const seen = new Set();
    return (pages ?? []).flatMap(page => page.threads).filter(thread => {
      if (seen.has(thread.id)) {
        return false;
      }
      seen.add(thread.id);
      return true;
    });
  }, [pages]);
  const lastPage = pages?.[pages.length - 1];

  return {
    ...query,
    params,
    threads,
    totalThreads: lastPage?.pagination?.count ?? null,
    textSearchRewrite: lastPage?.textSearchRewrite ?? null,
  };
};

/**
 * One thread, by id. Taken from a cached list when one has it (no request), otherwise
 * fetched. `PostCommentsView` owns it; `PostEditor` owns it with `refetchOnMount: 'always'`.
 */
export const useThread = (threadId, { enabled = true, refetchOnMount } = {}) => {
  const { courseId } = useContext(DiscussionContext);
  const client = useQueryClient();
  return useQuery({
    ...threadQuery(threadId, courseId),
    staleTime: Infinity,
    initialData: () => findThreadInLists(client, threadId),
    initialDataUpdatedAt: () => findThreadListEntry(client, threadId)?.updatedAt,
    enabled: enabled && Boolean(threadId),
    ...(refetchOnMount !== undefined && { refetchOnMount }),
  });
};

/**
 * Create a thread. `courseId` defaults to the current course. `mutateAsync` rejects on failure.
 */
export const useCreateThread = () => {
  const client = useQueryClient();
  const { courseId: currentCourseId } = useContext(DiscussionContext);
  return useMutation({
    mutationFn: async ({
      courseId = currentCourseId,
      topicId,
      type,
      title,
      content,
      following,
      anonymous,
      anonymousToPeers,
      cohort,
      enableInContextSidebar,
      notifyAllLearners,
      recaptchaToken,
    }) => camelCaseObject(await postThread(courseId, topicId, type, title, content, {
      cohort,
      following,
      anonymous,
      anonymousToPeers,
      notifyAllLearners,
      recaptchaToken,
    }, enableInContextSidebar)),
    onSuccess: (thread, { courseId = currentCourseId }) => {
      client.setQueryData(threadKeys.detail(thread.id), thread);
      mergeAvatars(client, [thread]);
      // Not awaited: the caller should not wait for the lists to refetch.
      client.invalidateQueries({ queryKey: threadKeys.lists(courseId) });
    },
    onError: (error, { courseId = currentCourseId }) => {
      if (getHttpErrorStatus(error) === 429) {
        setContentCreationRateLimited(client, courseId);
      }
      logError(error);
    },
  });
};

/**
 * Update a thread. Variables: `{ threadId, flagged, voted, read, topicId, type, title,
 * content, following, closed, pinned, closeReasonCode, editReasonCode }`.
 */
export const useUpdateThread = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ threadId, ...updates }) => camelCaseObject(await updateThread(threadId, updates)),
    onSuccess: (thread, { threadId }) => patchThread(client, threadId, thread),
    onError: (error) => logError(error),
  });
};

/**
 * Mark a thread as read. Variables: the thread id. The cache says "read" at once.
 */
export const useMarkThreadAsRead = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (threadId) => camelCaseObject(await updateThread(threadId, { read: true })),
    onMutate: (threadId) => patchThread(client, threadId, { read: true }),
    onSuccess: (thread, threadId) => patchThread(client, threadId, thread),
    onError: (error) => logError(error),
  });
};

/**
 * Delete a thread. Variables: the thread id.
 */
export const useDeleteThread = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (threadId) => deleteThread(threadId),
    onSuccess: (data, threadId) => removeThread(client, threadId),
    onError: (error) => logError(error),
  });
};

export const accountActivationEmailMutationKey = [appId, 'accountActivationEmail'];

/**
 * Send the account activation email. Its status is shared: see `useAccountActivationEmailStatus`.
 */
export const useSendAccountActivationEmail = () => useMutation({
  mutationKey: accountActivationEmailMutationKey,
  // Keep the status for the whole session, even after every sender unmounts.
  gcTime: Infinity,
  mutationFn: async () => camelCaseObject(await sendEmailForAccountActivation()),
  onError: (error) => logError(error),
});

/**
 * The status of the latest activation email request, from any component:
 * `'idle'`, `'pending'`, `'success'` or `'error'`.
 */
export const useAccountActivationEmailStatus = () => {
  const statuses = useMutationState({
    filters: { mutationKey: accountActivationEmailMutationKey },
    select: (mutation) => mutation.state.status,
  });
  return statuses[statuses.length - 1] ?? 'idle';
};

/**
 * The profile image of a user seen in any thread.
 */
export const useAuthorAvatar = (author) => {
  const { data } = useQuery({ queryKey: threadKeys.avatars(), queryFn: skipToken });
  return data?.[camelCase(author)]?.profile.image;
};

/**
 * Pinned threads first, keeping the order otherwise. Pure version of `usePostList`.
 */
export const sortPinnedFirst = (threads) => {
  const present = threads.filter(Boolean);
  return [
    ...present.filter(thread => thread.pinned),
    ...present.filter(thread => !thread.pinned),
  ];
};

/**
 * Put a post opened by direct link at the top of the sidebar list, when it is not among
 * the loaded threads and nothing is filtered. Apply it before `sortPinnedFirst` to get
 * today's order.
 */
export const withDirectLinkThread = (threads, openThread, isFiltered) => {
  if (!openThread || isFiltered || threads.some(thread => thread.id === openThread.id)) {
    return threads;
  }
  return [openThread, ...threads];
};
