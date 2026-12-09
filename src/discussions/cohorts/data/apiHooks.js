import { useContext } from 'react';

import { queryOptions, useQuery } from '@tanstack/react-query';

import { camelCaseObject } from '@openedx/frontend-base';

import { appId } from '@src/constants';
import { referenceDataDefaults } from '@src/data/queryClient';
import DiscussionContext from '@src/discussions/common/context';
import { useCourseConfig } from '@src/discussions/data/apiHooks';
import { getCourseCohorts } from './api';

export const courseCohortsQuery = (courseId) => queryOptions({
  ...referenceDataDefaults,
  queryKey: [appId, 'cohorts', courseId],
  queryFn: async () => camelCaseObject(await getCourseCohorts(courseId)),
});

const NO_COHORTS = [];

/**
 * The current course's cohorts, fetched only for users with moderation privileges.
 * Every caller runs the query with the same options, so concurrent callers share one request.
 * @returns {{cohorts: Array, isLoading: boolean, isError: boolean, isSuccess: boolean}}
 */
export const useCourseCohorts = () => {
  const { courseId } = useContext(DiscussionContext);
  const { hasModerationPrivileges } = useCourseConfig();
  const {
    data, isLoading, isError, isSuccess,
  } = useQuery({
    ...courseCohortsQuery(courseId),
    enabled: Boolean(hasModerationPrivileges),
  });
  return {
    cohorts: data ?? NO_COHORTS,
    isLoading,
    isError,
    isSuccess,
  };
};
