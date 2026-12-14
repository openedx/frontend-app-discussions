import { useMemo } from 'react';
import {
  matchPath,
  useLocation as useRouterLocation,
  useMatch as useRouterMatch,
  useNavigate as useRouterNavigate,
  useResolvedPath,
  type Location,
  type NavigateFunction,
  type PathMatch,
  type PathPattern,
} from 'react-router-dom';

import { useEmbeddedRouter } from './EmbeddedRouter';

/*
 * Each hook calls react-router's own first, and then prefers the embedded router when there is one, so that the hooks
 * a component calls are the same in both cases.
 */

export const useLocation = (): Location => {
  const routerLocation = useRouterLocation();
  const embedded = useEmbeddedRouter();
  return embedded ? embedded.location : routerLocation;
};

export const useNavigate = (): NavigateFunction => {
  const routerNavigate = useRouterNavigate();
  const embedded = useEmbeddedRouter();
  return embedded ? embedded.navigate as NavigateFunction : routerNavigate;
};

export const useMatch = (pattern: PathPattern | string): PathMatch | null => {
  const routerMatch = useRouterMatch(pattern);
  const embedded = useEmbeddedRouter();
  const pathname = embedded?.location.pathname;
  const embeddedMatch = useMemo(
    () => (pathname === undefined ? null : matchPath(pattern, pathname)),
    [pattern, pathname],
  );
  return embedded ? embeddedMatch : routerMatch;
};

/**
 * Where the app is mounted, without a trailing slash: the path of the route that renders the caller in the full app
 * (`/discussions` in the shell, empty without a parent route), and always empty in the embedded router, whose places
 * start at the app's root.
 */
export const useBasePath = (): string => {
  const { pathname } = useResolvedPath('.');
  const embedded = useEmbeddedRouter();
  return embedded ? '' : pathname.replace(/\/+$/, '');
};
