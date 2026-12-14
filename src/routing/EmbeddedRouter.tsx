import {
  createContext, useCallback, useContext, useMemo, useState, type ReactNode,
} from 'react';
import {
  createPath, parsePath, renderMatches, resolvePath, type Location, type To,
} from 'react-router-dom';

export interface EmbeddedRouterValue {
  // The place the app is at, shaped like react-router's location.
  location: Location;
  // Moves the app to another place. A number (a step through the history) is not supported: there is no history.
  navigate: (to: To | number, options?: unknown) => void;
  // The `href` of a link to a place: see `EmbeddedRouterProps`.
  toHref: (path: string) => string;
}

export const EmbeddedRouterContext = createContext<EmbeddedRouterValue | null>(null);

// The embedded router's value, or `null` in the full app.
export const useEmbeddedRouter = () => useContext(EmbeddedRouterContext);

interface Place {
  path: string;
  // Tells one visit to a place from the next, as react-router's location key does.
  key: number;
}

interface EmbeddedRouterProps {
  // Where the app starts: a path from the app's root, such as `/<course id>/category/<unit id>`.
  initialPath: string;
  // What a link to a place has for an `href`. The places have no URLs of their own, and only whoever embeds the app
  // knows where a page for one lives: it is asked for a URL that works on its own, opened in a new tab or copied.
  toHref: (path: string) => string;
  children: ReactNode;
}

/*
 * Runs the app where it cannot have a router of its own, such as Learning's sidebar: react-router refuses to render a
 * router inside another one. This is not a router: it holds the app's place in React state, and the exports of
 * `@src/routing` read and set it instead of the URL. Nothing outside it hears about it, so the page's URL and history
 * never change, and the place is lost when this unmounts.
 */
export const EmbeddedRouter = ({ initialPath, toHref, children }: EmbeddedRouterProps) => {
  const [place, setPlace] = useState<Place>({ path: initialPath, key: 0 });

  // Stable, as react-router's own: callers leave it out of their effects' and callbacks' dependencies.
  const navigate = useCallback((to: To | number) => {
    if (typeof to === 'number') {
      if (process.env.NODE_ENV !== 'production') {
        console.warn('The embedded router has no history: navigate() with a number does nothing.');
      }
      return;
    }
    setPlace((current) => {
      const path = createPath(resolvePath(to, parsePath(current.path).pathname));
      return path === current.path ? current : { path, key: current.key + 1 };
    });
  }, []);

  // The same object until the place changes, as react-router's location is.
  const location = useMemo<Location>(() => {
    const { pathname = '/', search = '', hash = '' } = parsePath(place.path);
    return {
      pathname, search, hash, state: null, key: String(place.key),
    };
  }, [place]);

  const value = useMemo(() => ({ location, navigate, toHref }), [location, navigate, toHref]);

  // The app starts at a route of its own, with no params, so that nothing below sees the page's route: `useParams()`
  // outside an embedded `Routes` gives no params, not Learning's.
  return (
    <EmbeddedRouterContext.Provider value={value}>
      {renderMatches([{
        params: {}, pathname: '/', pathnameBase: '/', route: { path: '/', element: children },
      }])}
    </EmbeddedRouterContext.Provider>
  );
};
