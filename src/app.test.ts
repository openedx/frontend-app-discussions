import {
  getAppConfig,
  getUrlByRouteRole,
  mergeSiteConfig,
  providesChromelessRolesId,
  providesCourseBarRolesId,
  type RoleRouteObject,
  WidgetOperationTypes,
} from '@openedx/frontend-base';

import {
  discussionsApp, discussionsRoutes, useDiscussionsSidebarAvailable as exportedAvailabilityCheck,
} from './index';
import {
  appId,
  auxiliarySidebarSlotId,
  auxiliarySidebarTriggerSlotId,
  discussionsRole,
  discussionsSidebarWidgetId,
} from './constants';
import { MathJaxLoader } from './mathjax';
import { LazyDiscussionsSidebar, LazyDiscussionsTrigger } from './widgets/InContextSidebar/app';
import { useDiscussionsSidebarAvailable } from './widgets/InContextSidebar/data';

const [main] = discussionsApp.routes ?? [];
const [page, index] = main.children ?? [];

describe('discussionsApp', () => {
  it('declares the Discussions app id and its routes', () => {
    expect(discussionsApp.appId).toBe('org.openedx.frontend.app.discussions');
    expect(discussionsApp.appId).toBe(appId);
    expect(discussionsApp.routes).toBe(discussionsRoutes);
  });

  it('puts its sidebar widget in Learning\'s two auxiliary sidebar slots, with its options', () => {
    expect(discussionsSidebarWidgetId).toBe('org.openedx.frontend.widget.discussions.sidebar.v1');
    expect(discussionsApp.slots).toEqual([
      {
        slotId: 'org.openedx.frontend.slot.learning.auxiliarySidebarTrigger.v1',
        id: discussionsSidebarWidgetId,
        op: WidgetOperationTypes.APPEND,
        component: LazyDiscussionsTrigger,
      },
      {
        slotId: 'org.openedx.frontend.slot.learning.auxiliarySidebar.v1',
        id: discussionsSidebarWidgetId,
        op: WidgetOperationTypes.APPEND,
        component: LazyDiscussionsSidebar,
      },
      {
        slotId: 'org.openedx.frontend.slot.learning.auxiliarySidebar.v1',
        relatedId: discussionsSidebarWidgetId,
        op: WidgetOperationTypes.OPTIONS,
        options: { isAvailable: useDiscussionsSidebarAvailable },
      },
    ]);
    expect(auxiliarySidebarTriggerSlotId).toBe('org.openedx.frontend.slot.learning.auxiliarySidebarTrigger.v1');
    expect(auxiliarySidebarSlotId).toBe('org.openedx.frontend.slot.learning.auxiliarySidebar.v1');
  });

  it('exports the widget\'s availability check, for a site to build its own on', () => {
    expect(exportedAvailabilityCheck).toBe(useDiscussionsSidebarAvailable);
  });

  it('provides the main role to the course bar, and no chromeless role', () => {
    expect(discussionsApp.provides).toEqual({
      [providesCourseBarRolesId]: [discussionsRole],
    });
    expect(discussionsApp.provides?.[providesChromelessRolesId]).toBeUndefined();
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

  it('has no other route', () => {
    expect(main.children).toHaveLength(2);
  });

  it('answers the root with a 404', () => {
    let thrown: unknown;
    try {
      (index.loader as () => unknown)();
    } catch (error) {
      thrown = error;
    }

    expect(index.index).toBe(true);
    expect(thrown).toBeInstanceOf(Response);
    expect((thrown as Response).status).toBe(404);
  });

  it.each([
    ['main', main],
    ['page', page],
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
});
