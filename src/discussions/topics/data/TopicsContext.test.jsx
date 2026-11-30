import { act, renderHook } from '@testing-library/react';

import { initializeMockApp } from '@edx/frontend-platform/testing';

import { createTestQueryClient } from '../../../tests/queryClient';
import { createWrapper } from '../../../tests/render';
import {
  TopicsProvider, useInContextTopicFilter, useLegacyTopicFilter, useTopicsContext,
} from './TopicsContext';

const useTopicFilters = () => ({
  ...useTopicsContext(),
  legacy: useLegacyTopicFilter(),
  inContext: useInContextTopicFilter(),
});

describe('TopicsContext', () => {
  beforeEach(() => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3, username: 'abc123', administrator: true, roles: [],
      },
    });
  });

  it('is provided by DiscussionsProviders, with empty filters', () => {
    const { result } = renderHook(() => useTopicFilters(), {
      wrapper: createWrapper({ queryClient: createTestQueryClient() }),
    });

    expect(result.current).toMatchObject({
      legacyFilter: '', inContextFilter: '', legacy: '', inContext: '',
    });
  });

  it('keeps the two filters apart, raw and normalised', () => {
    const { result } = renderHook(() => useTopicFilters(), { wrapper: TopicsProvider });

    act(() => result.current.setLegacyFilter('  Week One '));
    expect(result.current).toMatchObject({
      legacyFilter: '  Week One ', legacy: 'week one', inContextFilter: '', inContext: '',
    });

    act(() => result.current.setInContextFilter('GENERAL'));
    expect(result.current).toMatchObject({
      legacyFilter: '  Week One ', legacy: 'week one', inContextFilter: 'GENERAL', inContext: 'general',
    });
  });
});
