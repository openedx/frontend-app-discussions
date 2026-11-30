import React from 'react';

import { act, renderHook } from '@testing-library/react';

import { initializeMockApp } from '@edx/frontend-platform/testing';

import { createTestQueryClient } from '../../../tests/queryClient';
import { createWrapper } from '../../../tests/render';
import { useCommentsContext } from './CommentsContext';
import { DraftsProvider, useDraftsContext } from './DraftsContext';

describe('DraftsContext', () => {
  it('starts empty and sets each kind of draft on its own', () => {
    const { result } = renderHook(() => useDraftsContext(), {
      wrapper: ({ children }) => <DraftsProvider>{children}</DraftsProvider>,
    });

    expect(result.current.draftComments).toEqual({});
    expect(result.current.draftResponses).toEqual({});

    const comments = { d1: { id: 'd1', parentId: 'c1', content: 'Reply' } };
    act(() => result.current.setDraftComments(comments));

    expect(result.current.draftComments).toBe(comments);
    expect(result.current.draftResponses).toEqual({});

    const responses = { d2: { id: 'd2', threadId: 't1', content: 'Response' } };
    act(() => result.current.setDraftResponses(responses));

    expect(result.current.draftResponses).toBe(responses);
    expect(result.current.draftComments).toBe(comments);
  });

  it('is provided by DiscussionsProviders, apart from the sort order', () => {
    initializeMockApp();
    const { result } = renderHook(() => ({ drafts: useDraftsContext(), comments: useCommentsContext() }), {
      wrapper: createWrapper({ queryClient: createTestQueryClient() }),
    });
    const commentsValue = result.current.comments;

    act(() => result.current.drafts.setDraftResponses({ d1: { id: 'd1' } }));

    expect(result.current.drafts.draftResponses).toEqual({ d1: { id: 'd1' } });
    // The sort order context value is unchanged, so its readers do not re-render.
    expect(result.current.comments).toBe(commentsValue);
  });
});
