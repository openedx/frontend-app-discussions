import React, {
  createContext, useContext, useMemo, useReducer,
} from 'react';
import PropTypes from 'prop-types';

import { PostsStatusFilter, ThreadOrdering, ThreadType } from '../../../data/constants';

export const DEFAULT_POSTS_FILTERS = {
  status: PostsStatusFilter.ALL,
  postType: ThreadType.ALL,
  cohort: '',
  search: '',
};

export const DEFAULT_POSTS_STATE = {
  filters: DEFAULT_POSTS_FILTERS,
  sortedBy: ThreadOrdering.BY_LAST_ACTIVITY,
  postEditorVisible: false,
};

export const PostsActions = {
  SET_SORTED_BY: 'setSortedBy',
  SET_STATUS_FILTER: 'setStatusFilter',
  SET_POSTS_TYPE_FILTER: 'setPostsTypeFilter',
  SET_COHORT_FILTER: 'setCohortFilter',
  SET_SEARCH_QUERY: 'setSearchQuery',
  CLEAR_FILTER: 'clearFilter',
  CLEAR_SORT: 'clearSort',
  SHOW_POST_EDITOR: 'showPostEditor',
  HIDE_POST_EDITOR: 'hidePostEditor',
};

const setFilter = (state, name, value) => ({
  ...state,
  filters: { ...state.filters, [name]: value },
});

// The client state of the thread lists: filters, sort order and the post editor.
export function postsReducer(state, { type, payload }) {
  switch (type) {
    case PostsActions.SET_SORTED_BY:
      return { ...state, sortedBy: payload };
    case PostsActions.SET_STATUS_FILTER:
      return setFilter(state, 'status', payload);
    case PostsActions.SET_POSTS_TYPE_FILTER:
      return setFilter(state, 'postType', payload);
    case PostsActions.SET_COHORT_FILTER:
      return setFilter(state, 'cohort', payload);
    case PostsActions.SET_SEARCH_QUERY:
      return {
        ...state,
        filters: {
          ...state.filters,
          search: payload,
          status: state.filters.status === PostsStatusFilter.FOLLOWING
            ? PostsStatusFilter.ALL
            : state.filters.status,
        },
      };
    case PostsActions.CLEAR_FILTER:
      return { ...state, filters: DEFAULT_POSTS_FILTERS };
    case PostsActions.CLEAR_SORT:
      return { ...state, sortedBy: ThreadOrdering.BY_LAST_ACTIVITY };
    case PostsActions.SHOW_POST_EDITOR:
      return { ...state, postEditorVisible: true };
    case PostsActions.HIDE_POST_EDITOR:
      return { ...state, postEditorVisible: false };
    default:
      return state;
  }
}

// Whether the threads are filtered: a search, or a status or type other than "all".
// The cohort is ignored.
export const areThreadsFiltered = (filters) => {
  if (filters.search) {
    return true;
  }
  return !(filters.status === PostsStatusFilter.ALL && filters.postType === ThreadType.ALL);
};

const noop = () => {};

const PostsContext = createContext({
  ...DEFAULT_POSTS_STATE,
  isFiltered: false,
  setSortedBy: noop,
  setStatusFilter: noop,
  setPostsTypeFilter: noop,
  setCohortFilter: noop,
  setSearchQuery: noop,
  clearFilter: noop,
  clearSort: noop,
  showPostEditor: noop,
  hidePostEditor: noop,
});

/**
 * Client state for the posts lists: filters, sort order and whether the post editor is open.
 * `initialState` is merged over the defaults (for tests).
 */
export const PostsProvider = ({ children, initialState = undefined }) => {
  const [state, dispatch] = useReducer(postsReducer, initialState, (initial) => ({
    ...DEFAULT_POSTS_STATE,
    ...initial,
    filters: { ...DEFAULT_POSTS_FILTERS, ...initial?.filters },
  }));

  const actions = useMemo(() => {
    const action = (type) => (payload) => dispatch({ type, payload });
    return {
      setSortedBy: action(PostsActions.SET_SORTED_BY),
      setStatusFilter: action(PostsActions.SET_STATUS_FILTER),
      setPostsTypeFilter: action(PostsActions.SET_POSTS_TYPE_FILTER),
      setCohortFilter: action(PostsActions.SET_COHORT_FILTER),
      setSearchQuery: action(PostsActions.SET_SEARCH_QUERY),
      clearFilter: () => dispatch({ type: PostsActions.CLEAR_FILTER }),
      clearSort: () => dispatch({ type: PostsActions.CLEAR_SORT }),
      showPostEditor: () => dispatch({ type: PostsActions.SHOW_POST_EDITOR }),
      hidePostEditor: () => dispatch({ type: PostsActions.HIDE_POST_EDITOR }),
    };
  }, []);

  const value = useMemo(() => ({
    ...state,
    ...actions,
    isFiltered: areThreadsFiltered(state.filters),
  }), [state, actions]);

  return <PostsContext.Provider value={value}>{children}</PostsContext.Provider>;
};

PostsProvider.propTypes = {
  children: PropTypes.node.isRequired,
  initialState: PropTypes.shape({
    filters: PropTypes.shape({
      status: PropTypes.string,
      postType: PropTypes.string,
      cohort: PropTypes.string,
      search: PropTypes.string,
    }),
    sortedBy: PropTypes.string,
    postEditorVisible: PropTypes.bool,
  }),
};

export const usePostsContext = () => useContext(PostsContext);
