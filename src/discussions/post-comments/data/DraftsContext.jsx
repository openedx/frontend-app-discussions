import React, {
  createContext, useContext, useMemo, useState,
} from 'react';
import PropTypes from 'prop-types';

// Client state: unsent response and comment drafts, by draft id, as `useDraftContent`
// builds them. Kept apart from `CommentsContext` because it changes while the user types.
const DraftsContext = createContext({
  draftComments: {},
  draftResponses: {},
  setDraftComments: () => {},
  setDraftResponses: () => {},
});

export const DraftsProvider = ({ children }) => {
  const [draftComments, setDraftComments] = useState({});
  const [draftResponses, setDraftResponses] = useState({});

  const value = useMemo(() => ({
    draftComments, draftResponses, setDraftComments, setDraftResponses,
  }), [draftComments, draftResponses]);

  return (
    <DraftsContext.Provider value={value}>
      {children}
    </DraftsContext.Provider>
  );
};

DraftsProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export const useDraftsContext = () => useContext(DraftsContext);

export default DraftsContext;
