import { useEffect } from 'react';

import { matchQuery, QueryClient, useQueryClient } from '@tanstack/react-query';

import { logError } from '@edx/frontend-platform/logging';

import { getHttpErrorStatus } from '../discussions/utils';

export const APP_ID = 'org.openedx.frontend.app.discussions';

// Legacy only. The frontend-base conversion deletes this: the shell provides the client.
export const queryClient = new QueryClient();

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

// Fetched once: config, course metadata, blocks, topics, cohorts, tours.
export const referenceDataDefaults = {
  ...queryDefaults,
  staleTime: Infinity,
};

const discussionsQueries = { queryKey: [APP_ID] };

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
