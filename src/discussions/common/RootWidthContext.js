import React from 'react';

// The measured width of the app's root element, in pixels, where something measures it: Learning's sidebar, where
// the app is narrower than the window. `null` everywhere else, where the width hooks use the window's.
/** @type {React.Context<number | null>} */
const RootWidthContext = React.createContext(null);

export default RootWidthContext;
