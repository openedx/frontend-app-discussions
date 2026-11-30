import React from 'react';

import { act, renderHook } from '@testing-library/react';

import { initializeMockApp } from '@edx/frontend-platform/testing';

import { createTestQueryClient } from '../../../tests/queryClient';
import { createWrapper } from '../../../tests/render';
import { CommentsProvider, useCommentsContext } from './CommentsContext';

describe('CommentsContext', () => {
  it('starts newest first and changes the sort order', () => {
    const { result } = renderHook(() => useCommentsContext(), {
      wrapper: ({ children }) => <CommentsProvider>{children}</CommentsProvider>,
    });

    expect(result.current.sortOrder).toBe(true);

    act(() => result.current.setSortOrder(false));

    expect(result.current.sortOrder).toBe(false);
  });

  it('is provided by DiscussionsProviders', () => {
    initializeMockApp();
    const { result } = renderHook(() => useCommentsContext(), {
      wrapper: createWrapper({ queryClient: createTestQueryClient() }),
    });

    act(() => result.current.setSortOrder(false));

    expect(result.current.sortOrder).toBe(false);
  });
});
