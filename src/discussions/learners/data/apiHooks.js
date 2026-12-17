import { useContext, useMemo } from 'react';

import {
  infiniteQueryOptions, useInfiniteQuery, useMutation, useQueryClient,
} from '@tanstack/react-query';

import { camelCaseObject, logError, snakeCaseObject } from '@openedx/frontend-base';

import { appId } from '@src/constants';
import { queryDefaults } from '@src/data/queryClient';
import DiscussionContext from '@src/discussions/common/context';
import { commentKeys } from '@src/discussions/post-comments/data/commentCache';
import { threadKeys } from '@src/discussions/posts/data/threadCache';
import {
  getDeletedContent, getLearners, getUserProfiles, restoreContent,
} from './api';
import { useLearnersContext, useLearnerSortedBy } from './LearnersContext';

const learnerKeys = {
  // Every cached list of learners, and of learners' deleted content, in a course.
  course: (courseId) => [appId, 'learners', courseId],
  deletedContent: (courseId, username) => [...learnerKeys.course(courseId), 'deletedContent', username],
};

/**
 * Fetches one page of learner stats, then the profiles of that page's learners.
 * @returns {Promise<{learners: object[], learnerProfiles: object, pagination: object}>}
 */
export const fetchLearnersPage = async (courseId, { orderBy, page, usernameSearch }) => {
  const params = snakeCaseObject({ orderBy, page });
  if (usernameSearch) {
    params.username = usernameSearch;
  }
  const learnerStats = camelCaseObject(await getLearners(courseId, params));
  const learnerProfilesData = await getUserProfiles(learnerStats.results.map((l) => l.username));
  const learnerProfiles = {};
  learnerProfilesData.forEach(
    learnerProfile => {
      learnerProfiles[learnerProfile.username] = camelCaseObject(learnerProfile);
    },
  );
  return {
    learners: learnerStats.results,
    learnerProfiles,
    pagination: learnerStats.pagination,
  };
};

// An empty search and no search are the same request: key both as `null`, so clearing the
// search (which `Search` does on mount) does not request the same list again.
export const learnersQuery = (courseId, { orderBy, usernameSearch }) => infiniteQueryOptions({
  ...queryDefaults,
  queryKey: [...learnerKeys.course(courseId), { orderBy, usernameSearch: usernameSearch || null }],
  queryFn: ({ pageParam }) => fetchLearnersPage(courseId, { orderBy, page: pageParam, usernameSearch }),
  initialPageParam: 1,
  getNextPageParam: (lastPage, allPages, lastPageParam) => (
    lastPageParam < lastPage.pagination.numPages ? lastPageParam + 1 : undefined
  ),
});

/**
 * The learners list for the current course, order and search. `LearnersView` owns it.
 * Returns the infinite query, plus `learners` (every loaded page, in order) and
 * `learnerProfiles` (by username, merged across pages).
 */
export const useLearners = ({ enabled = true } = {}) => {
  const { courseId } = useContext(DiscussionContext);
  const { usernameSearch } = useLearnersContext();
  const orderBy = useLearnerSortedBy();
  const query = useInfiniteQuery({
    ...learnersQuery(courseId, { orderBy, usernameSearch }),
    enabled,
  });
  const pages = query.data?.pages;

  const learners = useMemo(() => (pages ?? []).flatMap(page => page.learners), [pages]);
  const learnerProfiles = useMemo(
    () => Object.assign({}, ...(pages ?? []).map(page => page.learnerProfiles)),
    [pages],
  );

  return { ...query, learners, learnerProfiles };
};

export const deletedContentQuery = (courseId, username) => infiniteQueryOptions({
  ...queryDefaults,
  queryKey: learnerKeys.deletedContent(courseId, username),
  queryFn: async ({ pageParam }) => camelCaseObject(await getDeletedContent(courseId, username, pageParam)),
  initialPageParam: 1,
  getNextPageParam: (lastPage, allPages, lastPageParam) => (
    lastPageParam < lastPage.pagination.numPages ? lastPageParam + 1 : undefined
  ),
});

/**
 * The deleted threads, responses and comments by the current learner. `DeletedContentList` owns it.
 * Returns the infinite query, plus `items` (every loaded page, in order).
 */
export const useDeletedContent = () => {
  const { courseId, learnerUsername } = useContext(DiscussionContext);
  const query = useInfiniteQuery(deletedContentQuery(courseId, learnerUsername));
  const pages = query.data?.pages;
  const items = useMemo(() => (pages ?? []).flatMap(page => page.results), [pages]);
  return { ...query, items };
};

/**
 * Restore a deleted thread, response or comment. Variables: `{ contentType, id }`.
 */
export const useRestoreContent = () => {
  const client = useQueryClient();
  const { courseId } = useContext(DiscussionContext);
  return useMutation({
    mutationFn: ({ contentType, id }) => restoreContent(courseId, contentType, id),
    // Also on failure: someone else may have restored it already.
    onSettled: () => {
      // Not awaited: the caller should not wait for the lists to refetch.
      client.invalidateQueries({ queryKey: learnerKeys.course(courseId) });
      client.invalidateQueries({ queryKey: threadKeys.lists(courseId) });
      client.invalidateQueries({ queryKey: commentKeys.all });
    },
    onError: (error) => logError(error),
  });
};
