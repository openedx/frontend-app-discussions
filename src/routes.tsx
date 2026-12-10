import { authenticatedLoader, RoleRouteObject } from '@openedx/frontend-base';

import { discussionsRole } from './constants';

/*
 * The role sits on a route without params, so `resolveRouteByRole()` gives `/discussions`.  The page sits one level
 * above `:courseId/*`: its own descendant routes match what follows the mount path, which starts with the course id.
 * The `:courseId/*` child never renders (the page renders no `<Outlet />`), but it puts the course id in the matched
 * branch, where the shell's course bar reads it.
 *
 * The in-context sidebar has no route: it is a widget in Learning's page (see
 * `src/widgets/InContextSidebar/`).
 *
 * The lazy imports stay relative: tsc-alias takes the chunk name in the webpack comment for the module path, so an
 * `@src` specifier there would survive into the published build unresolved.
 */
const routes: RoleRouteObject[] = [
  {
    id: 'org.openedx.frontend.route.discussions.main',
    path: 'discussions',
    loader: authenticatedLoader,
    handle: {
      roles: [discussionsRole],
    },
    async lazy() {
      const module = await import(/* webpackChunkName: "discussions-main" */ './Main');
      return { Component: module.default };
    },
    children: [
      {
        id: 'org.openedx.frontend.route.discussions.page',
        async lazy() {
          const module = await import(/* webpackChunkName: "discussions-page" */ './pages/DiscussionsPage');
          return { Component: module.default };
        },
        children: [
          {
            id: 'org.openedx.frontend.route.discussions.course',
            path: ':courseId/*',
            element: null,
          },
        ],
      },
      // Discussions has no page of its own at its root: the shell shows its not-found page, as it does for any path
      // Discussions does not have.
      {
        id: 'org.openedx.frontend.route.discussions.index',
        index: true,
        element: null,
        loader: () => {
          throw new Response(null, { status: 404 });
        },
      },
    ],
  },
];

export default routes;
