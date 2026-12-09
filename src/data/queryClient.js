import { useEffect } from 'react';

import { logError } from '@openedx/frontend-base';
import { matchQuery, useQueryClient } from '@tanstack/react-query';

import { appId } from '@src/constants';
import { getHttpErrorStatus } from '@src/discussions/utils';

// 4xx is an answer, not a failure: a 403 drives the "content unavailable" page and must show at once.
export const shouldRetryQuery = (failureCount, error) => {
  const status = getHttpErrorStatus(error);
  if (status >= 400 && status < 500) {
    return false;
  }
  return failureCount < 3;
};

// Lists: threads, learners, comments.
export const queryDefaults = {
  retry: shouldRetryQuery,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
};

// Never stale: config, course metadata, blocks, topics, cohorts, tours.  The cache outlives a visit to the app, so the
// owners mounted once per visit (all but cohorts) pass `refetchOnMount: 'always'` to fetch them fresh on each visit.
export const referenceDataDefaults = {
  ...queryDefaults,
  staleTime: Infinity,
};

const discussionsQueries = { queryKey: [appId] };

const logDiscussionsQueryError = (event) => {
  if (
    event.type === 'updated'
    && event.action.type === 'error'
    && matchQuery(discussionsQueries, event.query)
  ) {
    logError(event.action.error);
  }
};

// Logs every failed query of this app.
// Mutations log in their own onError.
export const useQueryErrorLogging = () => {
  const client = useQueryClient();
  useEffect(() => client.getQueryCache().subscribe(logDiscussionsQueryError), [client]);
};
