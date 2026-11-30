import React, {
  createContext, useCallback, useContext, useMemo, useState,
} from 'react';
import PropTypes from 'prop-types';

// Client state: whether each tour may show right now, by tour name.
// A tour that was never set is enabled.
const ToursContext = createContext({
  enabledByName: {},
  setTourEnabled: () => {},
});

export const ToursProvider = ({ children }) => {
  const [enabledByName, setEnabledByName] = useState({});

  const setTourEnabled = useCallback((tourName, enabled) => {
    setEnabledByName(previous => (
      previous[tourName] === enabled ? previous : { ...previous, [tourName]: enabled }
    ));
  }, []);

  const value = useMemo(() => ({ enabledByName, setTourEnabled }), [enabledByName, setTourEnabled]);

  return (
    <ToursContext.Provider value={value}>
      {children}
    </ToursContext.Provider>
  );
};

ToursProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export const useToursContext = () => useContext(ToursContext);

export default ToursContext;
