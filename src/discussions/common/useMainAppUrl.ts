import { useCallback, useContext } from 'react';

import { resolveRouteByRole } from '@openedx/frontend-base';

import { discussionsRole } from '@src/constants';
import { useHref } from '@src/routing';
import DiscussionContext from './context';

/**
 * A function from a path of the main app (not the sidebar) to its absolute URL, wherever this is rendered: under the
 * route the site provides for the discussions role, or under this app's own mount path when nothing does.  For the
 * links users copy or open in a new tab, and for the links of Learning's sidebar, which has no URLs of its own.
 * @returns A stable function, taking a path that starts at `/<course id>`.
 */
export function useMainAppUrlBuilder(): (path: string) => string {
  const { basePath } = useContext(DiscussionContext);
  // The site's basename, which `useHref` adds.
  const root = useHref('/').replace(/\/+$/, '');

  return useCallback((path: string) => {
    const main = resolveRouteByRole(discussionsRole);
    if (main && !main.isInternal) {
      return `${main.url.replace(/\/+$/, '')}${path}`;
    }
    const base = (main?.url ?? basePath ?? '').replace(/\/+$/, '');
    return new URL(`${root}${base}${path}`, window.location.origin).href;
  }, [basePath, root]);
}

/**
 * The absolute URL of a page of the main app: see `useMainAppUrlBuilder()`.
 * @param path A path starting at `/<course id>`.
 */
export function useMainAppUrl(path: string): string {
  return useMainAppUrlBuilder()(path);
}
