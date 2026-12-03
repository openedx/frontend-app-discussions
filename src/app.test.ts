import {
  getAppConfig,
  getUrlByRouteRole,
  mergeSiteConfig,
  providesChromelessRolesId,
  providesCourseBarRolesId,
  type RoleRouteObject,
} from '@openedx/frontend-base';

import { discussionsApp, discussionsRoutes } from './index';
import {
  appId, discussionsRole, discussionsSidebarRole,
} from './constants';
import { MathJaxLoader } from './mathjax';

const [main] = discussionsApp.routes ?? [];
const [page, sidebar, index] = main.children ?? [];
const [, sidebarIndex] = sidebar.children ?? [];

describe('discussionsApp', () => {
  it('declares the Discussions app id and its routes', () => {
    expect(discussionsApp.appId).toBe('org.openedx.frontend.app.discussions');
    expect(discussionsApp.appId).toBe(appId);
    expect(discussionsApp.routes).toBe(discussionsRoutes);
  });

  it('offers no slots', () => {
    expect(discussionsApp.slots).toEqual([]);
  });

  it('provides the main role to the course bar and the sidebar role to the chromeless list', () => {
    expect(discussionsApp.provides).toEqual({
      [providesCourseBarRolesId]: [discussionsRole],
      [providesChromelessRolesId]: [discussionsSidebarRole],
    });
  });

  it('loads MathJax', () => {
    expect(discussionsApp.externalScripts).toEqual([MathJaxLoader]);
  });

  it('defaults ENABLE_PROFILE_IMAGE to false', () => {
    expect(discussionsApp.defaultConfig).toEqual({ ENABLE_PROFILE_IMAGE: false });
    expect(getAppConfig(appId).ENABLE_PROFILE_IMAGE).toBe(false);
  });
});

describe('routes', () => {
  it('puts the discussions role on the root route, which has no params', () => {
    expect(main.path).toBe('discussions');
    expect(main.handle?.roles).toEqual([discussionsRole]);
  });

  it('renders the main page from a path-less layout route with the course id under it', () => {
    expect(page.path).toBeUndefined();
    expect(page.index).toBeUndefined();
    expect(page.handle?.roles).toBeUndefined();
    expect((page.children ?? []).map((route: RoleRouteObject) => route.path)).toEqual([':courseId/*']);
  });

  it('puts the sidebar role on the sidebar route, which has no params', () => {
    expect(sidebar.path).toBe('sidebar');
    expect(sidebar.handle?.roles).toEqual([discussionsSidebarRole]);
    expect((sidebar.children ?? []).map((route: RoleRouteObject) => route.path)).toEqual([':courseId/*', undefined]);
  });

  it.each([
    ['root', index],
    ['sidebar root', sidebarIndex],
  ])('answers the %s with a 404', (_name, route) => {
    let thrown: unknown;
    try {
      (route.loader as () => unknown)();
    } catch (error) {
      thrown = error;
    }

    expect(route.index).toBe(true);
    expect(thrown).toBeInstanceOf(Response);
    expect((thrown as Response).status).toBe(404);
  });

  it.each([
    ['main', main],
    ['page', page],
    ['sidebar', sidebar],
  ])('resolves the lazy %s route to a component', async (_name, route) => {
    const lazy = route.lazy as () => Promise<{ Component?: unknown }>;
    const { Component } = await lazy();
    expect(typeof Component).toBe('function');
  });
});

describe('role resolution', () => {
  beforeAll(() => {
    mergeSiteConfig({ apps: [discussionsApp] });
  });

  it('discussions resolves to the root', () => {
    expect(getUrlByRouteRole(discussionsRole)).toBe('/discussions');
  });

  it('discussionsSidebar resolves to the sidebar root', () => {
    expect(getUrlByRouteRole(discussionsSidebarRole)).toBe('/discussions/sidebar');
  });
});
