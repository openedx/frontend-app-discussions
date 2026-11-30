import { camelCaseObject, logError } from '@openedx/frontend-base';
import {
  queryOptions, useMutation, useQuery, useQueryClient,
} from '@tanstack/react-query';

import { appId } from '../../../constants';
import { referenceDataDefaults } from '../../../data/queryClient';
import { getDiscussionTours, updateDiscussionTour } from './api';

export const discussionToursQuery = () => queryOptions({
  ...referenceDataDefaults,
  queryKey: [appId, 'tours'],
  queryFn: async () => camelCaseObject(await getDiscussionTours()),
});

/**
 * The discussion tours query, for its single fetching owner.  `refetchOnMount` is passed on when given.
 */
export const useDiscussionToursQuery = ({ enabled = true, refetchOnMount } = {}) => useQuery({
  ...discussionToursQuery(),
  enabled,
  ...(refetchOnMount !== undefined && { refetchOnMount }),
});

const NO_TOURS = [];

/**
 * Passive reader of the user's discussion tours.
 */
export const useDiscussionTours = () => useDiscussionToursQuery({ enabled: false }).data ?? NO_TOURS;

/**
 * Stop showing a tour: `mutate(tourId)`. The cached tour is replaced with the server's response.
 */
export const useDismissTour = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (tourId) => camelCaseObject(await updateDiscussionTour(tourId)),
    onSuccess: (tour) => {
      queryClient.setQueryData(
        discussionToursQuery().queryKey,
        (old) => old?.map(cached => (cached.id === tour.id ? tour : cached)),
      );
    },
    onError: (error) => logError(error),
  });
};
