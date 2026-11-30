import React, {
  createContext, useContext, useMemo, useState,
} from 'react';
import PropTypes from 'prop-types';

// Client state: the response sort order. `sortOrder` is the `reverseOrder` flag of the
// comments requests: `true` is newest first.
const CommentsContext = createContext({
  sortOrder: true,
  setSortOrder: () => {},
});

export const CommentsProvider = ({ children }) => {
  const [sortOrder, setSortOrder] = useState(true);

  const value = useMemo(() => ({ sortOrder, setSortOrder }), [sortOrder]);

  return (
    <CommentsContext.Provider value={value}>
      {children}
    </CommentsContext.Provider>
  );
};

CommentsProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export const useCommentsContext = () => useContext(CommentsContext);

export default CommentsContext;
