import { act, renderHook, waitFor } from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';

import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import { logError } from '@edx/frontend-platform/logging';
import { initializeMockApp } from '@edx/frontend-platform/testing';

import { createTestQueryClient, seedQueryData } from '../../../tests/queryClient';
import { createWrapper } from '../../../tests/render';
import { getDiscussionTourUrl } from './api';
import {
  discussionToursQuery, useDiscussionTours, useDiscussionToursQuery, useDismissTour,
} from './apiHooks';
import { useToursContext } from './ToursContext';

jest.mock('@edx/frontend-platform/logging', () => ({
  ...jest.requireActual('@edx/frontend-platform/logging'),
  logError: jest.fn(),
}));

const url = getDiscussionTourUrl();
let axiosMock;
let queryClient;

const render = (hook) => renderHook(hook, { wrapper: createWrapper({ queryClient }) });

describe('tours apiHooks', () => {
  beforeEach(() => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username: 'abc123',
        administrator: true,
        roles: [],
      },
    });
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    queryClient = createTestQueryClient();
    logError.mockClear();
  });

  afterEach(() => {
    axiosMock.reset();
  });

  describe('discussionToursQuery', () => {
    it('fetches the tours, camelCased', async () => {
      axiosMock.onGet(url).reply(200, [
        { id: 1, tour_name: 'response_sort', show_tour: true },
        { id: 2, tour_name: 'other_filter', show_tour: false },
      ]);

      const tours = await queryClient.fetchQuery(discussionToursQuery());

      expect(tours).toEqual([
        { id: 1, tourName: 'response_sort', showTour: true },
        { id: 2, tourName: 'other_filter', showTour: false },
      ]);
    });
  });

  describe('useDiscussionTours', () => {
    it('is an empty list, without fetching, until an owner loads the tours', () => {
      const { result } = render(() => useDiscussionTours());

      expect(result.current).toEqual([]);
      expect(axiosMock.history.get).toHaveLength(0);
    });

    it('reads what the owner fetched', async () => {
      axiosMock.onGet(url).reply(200, [{ id: 1, tour_name: 'response_sort', show_tour: true }]);

      const { result } = render(() => {
        useDiscussionToursQuery();
        return useDiscussionTours();
      });

      await waitFor(() => expect(result.current).toEqual([{ id: 1, tourName: 'response_sort', showTour: true }]));
      expect(axiosMock.history.get).toHaveLength(1);
    });

    it('is an empty list when the request fails', async () => {
      axiosMock.onGet(url).reply(500);

      const { result } = render(() => ({
        query: useDiscussionToursQuery(),
        tours: useDiscussionTours(),
      }));

      await waitFor(() => expect(result.current.query.isError).toBe(true));
      expect(result.current.tours).toEqual([]);
    });
  });

  describe('useDismissTour', () => {
    const tours = [
      { id: 1, tourName: 'response_sort', showTour: true },
      { id: 2, tourName: 'other_filter', showTour: true },
    ];

    it('replaces the dismissed tour with the response', async () => {
      seedQueryData(queryClient, discussionToursQuery().queryKey, tours);
      axiosMock.onPut(`${url}2`).reply(200, { id: 2, tour_name: 'other_filter', show_tour: false });

      const { result } = render(() => ({ dismiss: useDismissTour(), tours: useDiscussionTours() }));
      await act(() => result.current.dismiss.mutateAsync(2));

      expect(JSON.parse(axiosMock.history.put[0].data)).toEqual({ show_tour: false });
      await waitFor(() => expect(result.current.tours).toEqual([
        tours[0],
        { id: 2, tourName: 'other_filter', showTour: false },
      ]));
    });

    it('logs a failure and leaves the tours as they were', async () => {
      seedQueryData(queryClient, discussionToursQuery().queryKey, tours);
      axiosMock.onPut(`${url}1`).reply(500);

      const { result } = render(() => ({ dismiss: useDismissTour(), tours: useDiscussionTours() }));
      await act(() => result.current.dismiss.mutateAsync(1).catch(() => {}));

      expect(logError).toHaveBeenCalledTimes(1);
      expect(result.current.tours).toEqual(tours);
    });
  });

  describe('ToursContext', () => {
    it('starts with no tour set', () => {
      const { result } = render(() => useToursContext());

      expect(result.current.enabledByName).toEqual({});
    });

    it('sets a tour enabled or disabled by name', () => {
      const { result } = render(() => useToursContext());

      act(() => result.current.setTourEnabled('response_sort', false));
      expect(result.current.enabledByName).toEqual({ response_sort: false });

      act(() => result.current.setTourEnabled('other_filter', true));
      expect(result.current.enabledByName).toEqual({ response_sort: false, other_filter: true });

      act(() => result.current.setTourEnabled('response_sort', true));
      expect(result.current.enabledByName).toEqual({ response_sort: true, other_filter: true });
    });

    it('keeps the same value when nothing changes', () => {
      const { result } = render(() => useToursContext());

      act(() => result.current.setTourEnabled('response_sort', false));
      const value = result.current;
      act(() => result.current.setTourEnabled('response_sort', false));

      expect(result.current).toBe(value);
    });
  });
});
