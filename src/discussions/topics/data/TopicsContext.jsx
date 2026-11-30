import React, {
  createContext, useContext, useMemo, useState,
} from 'react';
import PropTypes from 'prop-types';

// Client state for the topic lists: the search filter of the legacy (v1) list and of the
// in-context (v3) list.
const TopicsContext = createContext({
  legacyFilter: '',
  inContextFilter: '',
  setLegacyFilter: () => {},
  setInContextFilter: () => {},
});

export const TopicsProvider = ({ children }) => {
  const [legacyFilter, setLegacyFilter] = useState('');
  const [inContextFilter, setInContextFilter] = useState('');

  const value = useMemo(() => ({
    legacyFilter, inContextFilter, setLegacyFilter, setInContextFilter,
  }), [legacyFilter, inContextFilter]);

  return <TopicsContext.Provider value={value}>{children}</TopicsContext.Provider>;
};

TopicsProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export const useTopicsContext = () => useContext(TopicsContext);

const normaliseFilter = filter => filter.trim().toLowerCase();

// The filters, trimmed and lower-cased.
export const useLegacyTopicFilter = () => normaliseFilter(useTopicsContext().legacyFilter);

export const useInContextTopicFilter = () => normaliseFilter(useTopicsContext().inContextFilter);
