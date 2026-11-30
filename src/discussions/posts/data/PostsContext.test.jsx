import React from 'react';

import { act, renderHook } from '@testing-library/react';

import { initializeMockApp } from '@edx/frontend-platform/testing';

import { PostsStatusFilter, ThreadOrdering, ThreadType } from '../../../data/constants';
import { createTestQueryClient } from '../../../tests/queryClient';
import { createWrapper } from '../../../tests/render';
import {
  areThreadsFiltered,
  DEFAULT_POSTS_FILTERS,
  DEFAULT_POSTS_STATE,
  PostsActions,
  PostsProvider,
  postsReducer,
  usePostsContext,
} from './PostsContext';

const reduce = (type, payload, state = DEFAULT_POSTS_STATE) => postsReducer(state, { type, payload });

describe('postsReducer', () => {
  it('sets the sort order', () => {
    expect(reduce(PostsActions.SET_SORTED_BY, ThreadOrdering.BY_VOTE_COUNT).sortedBy)
      .toEqual(ThreadOrdering.BY_VOTE_COUNT);
  });

  it.each([
    [PostsActions.SET_STATUS_FILTER, 'status', PostsStatusFilter.UNREAD],
    [PostsActions.SET_POSTS_TYPE_FILTER, 'postType', ThreadType.QUESTION],
    [PostsActions.SET_COHORT_FILTER, 'cohort', '3'],
  ])('%s sets one filter', (type, name, value) => {
    expect(reduce(type, value).filters).toEqual({ ...DEFAULT_POSTS_FILTERS, [name]: value });
  });

  it('sets the search, keeping the status', () => {
    const state = reduce(PostsActions.SET_STATUS_FILTER, PostsStatusFilter.UNREAD);

    expect(reduce(PostsActions.SET_SEARCH_QUERY, 'abc', state).filters)
      .toEqual({ ...DEFAULT_POSTS_FILTERS, status: PostsStatusFilter.UNREAD, search: 'abc' });
  });

  it('turns a "following" status back to "all" when searching', () => {
    const state = reduce(PostsActions.SET_STATUS_FILTER, PostsStatusFilter.FOLLOWING);

    expect(reduce(PostsActions.SET_SEARCH_QUERY, 'abc', state).filters)
      .toEqual({ ...DEFAULT_POSTS_FILTERS, status: PostsStatusFilter.ALL, search: 'abc' });
  });

  it('clears every filter, but not the sort order', () => {
    const state = {
      ...DEFAULT_POSTS_STATE,
      sortedBy: ThreadOrdering.BY_VOTE_COUNT,
      filters: {
        status: PostsStatusFilter.UNREAD, postType: ThreadType.QUESTION, cohort: '3', search: 'abc',
      },
    };

    const cleared = reduce(PostsActions.CLEAR_FILTER, undefined, state);

    expect(cleared.filters).toEqual(DEFAULT_POSTS_FILTERS);
    expect(cleared.sortedBy).toEqual(ThreadOrdering.BY_VOTE_COUNT);
  });

  it('clears the sort order, but not the filters', () => {
    const state = {
      ...DEFAULT_POSTS_STATE,
      sortedBy: ThreadOrdering.BY_VOTE_COUNT,
      filters: { ...DEFAULT_POSTS_FILTERS, search: 'abc' },
    };

    const cleared = reduce(PostsActions.CLEAR_SORT, undefined, state);

    expect(cleared.sortedBy).toEqual(ThreadOrdering.BY_LAST_ACTIVITY);
    expect(cleared.filters.search).toEqual('abc');
  });

  it('shows and hides the post editor', () => {
    const shown = reduce(PostsActions.SHOW_POST_EDITOR);

    expect(shown.postEditorVisible).toBe(true);
    expect(reduce(PostsActions.HIDE_POST_EDITOR, undefined, shown).postEditorVisible).toBe(false);
  });

  it('ignores unknown actions', () => {
    expect(reduce('unknown')).toBe(DEFAULT_POSTS_STATE);
  });
});

describe('areThreadsFiltered', () => {
  it.each([
    ['nothing', {}, false],
    ['a search', { search: 'abc' }, true],
    ['a status', { status: PostsStatusFilter.UNREAD }, true],
    ['a post type', { postType: ThreadType.DISCUSSION }, true],
    ['only a cohort', { cohort: '3' }, false],
  ])('with %s', (_, filters, expected) => {
    expect(areThreadsFiltered({ ...DEFAULT_POSTS_FILTERS, ...filters })).toBe(expected);
  });
});

describe('PostsProvider', () => {
  const renderContext = (initialState) => renderHook(() => usePostsContext(), {
    wrapper: ({ children }) => <PostsProvider initialState={initialState}>{children}</PostsProvider>,
  });

  it('starts with the defaults', () => {
    const { result } = renderContext();

    expect(result.current).toMatchObject({ ...DEFAULT_POSTS_STATE, isFiltered: false });
  });

  it('merges an initial state over the defaults', () => {
    const { result } = renderContext({ filters: { search: 'abc' } });

    expect(result.current.filters).toEqual({ ...DEFAULT_POSTS_FILTERS, search: 'abc' });
    expect(result.current.isFiltered).toBe(true);
  });

  it('exposes the actions and derives isFiltered', () => {
    const { result } = renderContext();

    act(() => result.current.setStatusFilter(PostsStatusFilter.FOLLOWING));
    expect(result.current.isFiltered).toBe(true);

    act(() => result.current.setSearchQuery('abc'));
    expect(result.current.filters).toMatchObject({ status: PostsStatusFilter.ALL, search: 'abc' });

    act(() => result.current.clearFilter());
    expect(result.current.isFiltered).toBe(false);

    act(() => result.current.setCohortFilter('3'));
    expect(result.current.isFiltered).toBe(false);

    act(() => result.current.setPostsTypeFilter(ThreadType.QUESTION));
    expect(result.current.filters.postType).toEqual(ThreadType.QUESTION);

    act(() => result.current.setSortedBy(ThreadOrdering.BY_COMMENT_COUNT));
    expect(result.current.sortedBy).toEqual(ThreadOrdering.BY_COMMENT_COUNT);

    act(() => result.current.clearSort());
    expect(result.current.sortedBy).toEqual(ThreadOrdering.BY_LAST_ACTIVITY);

    act(() => result.current.showPostEditor());
    expect(result.current.postEditorVisible).toBe(true);

    act(() => result.current.hidePostEditor());
    expect(result.current.postEditorVisible).toBe(false);
  });

  it('keeps the actions stable across updates', () => {
    const { result } = renderContext();
    const { setSearchQuery } = result.current;

    act(() => result.current.setSearchQuery('abc'));

    expect(result.current.setSearchQuery).toBe(setSearchQuery);
  });

  it('is provided by DiscussionsProviders', () => {
    initializeMockApp({ authenticatedUser: { userId: 3, username: 'abc123', roles: [] } });
    const { result } = renderHook(() => usePostsContext(), {
      wrapper: createWrapper({ queryClient: createTestQueryClient() }),
    });

    act(() => result.current.showPostEditor());

    expect(result.current.postEditorVisible).toBe(true);
  });
});
