import { QueryClient } from '@tanstack/react-query';

// Per-query options (retry, staleTime) still apply: a mocked 5xx is requested four times,
// so use `reply`, not `replyOnce`, for failure cases.
export const createTestQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: { retryDelay: 0, gcTime: Infinity },
    mutations: { retry: false },
  },
});

// Seed a query result so components under test render as loaded without fetching.
// The seeded entry is marked never-stale so mounting observers don't refetch over it.
export const seedQueryData = (client, queryKey, data) => {
  client.setQueryDefaults(queryKey, { staleTime: Infinity });
  client.setQueryData(queryKey, data);
};
