import React, {
  createContext, useContext, useMemo, useState,
} from 'react';
import PropTypes from 'prop-types';

import {
  LearnersOrdering, PostsStatusFilter, ThreadOrdering, ThreadType,
} from '@src/data/constants';
import { useCourseConfig } from '@src/discussions/data/apiHooks';

export const DEFAULT_LEARNER_POST_FILTER = {
  postType: ThreadType.ALL,
  status: PostsStatusFilter.ALL,
  orderBy: ThreadOrdering.BY_LAST_ACTIVITY,
  cohort: '',
};

// Client state for the learners pages. `sortedBy` is `null` until the user picks an order:
// read the effective order with `useLearnerSortedBy()`.
const LearnersContext = createContext({
  sortedBy: null,
  usernameSearch: null,
  postFilter: DEFAULT_LEARNER_POST_FILTER,
  setSortedBy: () => {},
  setUsernameSearch: () => {},
  setPostFilter: () => {},
});

export const LearnersProvider = ({ children }) => {
  const [sortedBy, setSortedBy] = useState(null);
  const [usernameSearch, setUsernameSearch] = useState(null);
  const [postFilter, setPostFilter] = useState(DEFAULT_LEARNER_POST_FILTER);

  const value = useMemo(() => ({
    sortedBy, usernameSearch, postFilter, setSortedBy, setUsernameSearch, setPostFilter,
  }), [sortedBy, usernameSearch, postFilter]);

  return <LearnersContext.Provider value={value}>{children}</LearnersContext.Provider>;
};

LearnersProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export const useLearnersContext = () => useContext(LearnersContext);

// The order the learners list uses: the user's choice, else flagged first for moderators
// and group TAs, else by activity.
export const useLearnerSortedBy = () => {
  const { sortedBy } = useLearnersContext();
  const { hasModerationPrivileges, isGroupTa } = useCourseConfig();
  return sortedBy ?? (
    hasModerationPrivileges || isGroupTa ? LearnersOrdering.BY_FLAG : LearnersOrdering.BY_LAST_ACTIVITY
  );
};
