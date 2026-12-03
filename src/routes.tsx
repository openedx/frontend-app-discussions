import { authenticatedLoader, RoleRouteObject } from '@openedx/frontend-base';

import { discussionsRole, discussionsSidebarRole } from './constants';

/*
 * Each role sits on a route without params, so `resolveRouteByRole()` gives `/discussions` and `/discussions/sidebar`.
 * The pages sit one level above `:courseId/*`: their own descendant routes match what follows the mount path, which
 * starts with the course id.  The `:courseId/*` children never render (the pages render no `<Outlet />`), but they put
 * the course id in the matched branch, where the shell's course bar reads it.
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
      {
        id: 'org.openedx.frontend.route.discussions.sidebar',
        path: 'sidebar',
        handle: {
          roles: [discussionsSidebarRole],
        },
        async lazy() {
          const module = await import(/* webpackChunkName: "discussions-sidebar" */ './pages/DiscussionsSidebarPage');
          return { Component: module.default };
        },
        children: [
          {
            id: 'org.openedx.frontend.route.discussions.sidebarCourse',
            path: ':courseId/*',
            element: null,
          },
          // The sidebar has no page without a course either: the shell shows its not-found page.
          {
            id: 'org.openedx.frontend.route.discussions.sidebarIndex',
            index: true,
            element: null,
            loader: () => {
              throw new Response(null, { status: 404 });
            },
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
