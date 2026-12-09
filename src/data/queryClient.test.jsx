import { logError } from '@openedx/frontend-base';
import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';

import { appId } from '@src/constants';
import { createTestQueryClient } from '@src/tests/queryClient';
import {
  queryDefaults, referenceDataDefaults, shouldRetryQuery, useQueryErrorLogging,
} from './queryClient';

jest.mock('@openedx/frontend-base', () => ({
  ...jest.requireActual('@openedx/frontend-base'),
  logError: jest.fn(),
}));

const httpError = (status) => Object.assign(new Error(`HTTP ${status}`), { response: { status } });

describe('shouldRetryQuery', () => {
  it.each([400, 401, 403, 404, 429, 499])('never retries a %s', (status) => {
    expect(shouldRetryQuery(0, httpError(status))).toBe(false);
  });

  it('reads the status from customAttributes too', () => {
    const error = Object.assign(new Error('denied'), { customAttributes: { httpErrorStatus: 403 } });
    expect(shouldRetryQuery(0, error)).toBe(false);
  });

  it.each([
    ['a 500', httpError(500)],
    ['a 503', httpError(503)],
    ['a network error', new Error('Network Error')],
  ])('retries %s up to 3 times', (_, error) => {
    expect(shouldRetryQuery(0, error)).toBe(true);
    expect(shouldRetryQuery(1, error)).toBe(true);
    expect(shouldRetryQuery(2, error)).toBe(true);
    expect(shouldRetryQuery(3, error)).toBe(false);
  });
});

describe('query defaults', () => {
  it('use shouldRetryQuery and do not refetch on focus', () => {
    expect(queryDefaults).toEqual({
      retry: shouldRetryQuery, refetchOnWindowFocus: false, refetchOnReconnect: false,
    });
  });

  it('never go stale for reference data', () => {
    expect(referenceDataDefaults).toEqual({ ...queryDefaults, staleTime: Infinity });
  });
});

describe('useQueryErrorLogging', () => {
  let queryClient;

  beforeEach(() => {
    logError.mockClear();
    queryClient = createTestQueryClient();
    const wrapper = ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    renderHook(() => useQueryErrorLogging(), { wrapper });
  });

  const failingQuery = (queryKey, error) => queryClient.fetchQuery({
    queryKey,
    queryFn: () => Promise.reject(error),
    retry: false,
  }).catch(() => {});

  it('logs failed queries of this app', async () => {
    const error = httpError(500);
    await failingQuery([appId, 'something'], error);
    await waitFor(() => expect(logError).toHaveBeenCalledWith(error));
    expect(logError).toHaveBeenCalledTimes(1);
  });

  it('ignores failed queries of other apps', async () => {
    await failingQuery(['org.openedx.frontend.app.other', 'something'], httpError(500));
    expect(logError).not.toHaveBeenCalled();
  });

  it('ignores successful queries', async () => {
    await queryClient.fetchQuery({ queryKey: [appId, 'fine'], queryFn: () => 'ok' });
    expect(logError).not.toHaveBeenCalled();
  });
});
