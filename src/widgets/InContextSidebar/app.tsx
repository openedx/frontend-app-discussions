import { lazy, Suspense } from 'react';

import type { AuxiliarySidebarWidgetOptions } from '@openedx/frontend-app-learning';
import { type App, WidgetOperationTypes } from '@openedx/frontend-base';

import {
  auxiliarySidebarSlotId, auxiliarySidebarTriggerSlotId, discussionsSidebarWidgetId,
} from '@src/constants';
import { useDiscussionsSidebarAvailable } from './data';
import type { SidebarWidgetProps } from './types';

// The trigger and the panel load on first render, each in a chunk of its own: they are the only ones that import
// Learning's package, and they are not needed on a page without Learning's sidebar. The trigger shows on every unit
// where the widget is available, so its chunk stays small; the panel's carries the whole app, which loads only once a
// learner opens it.
const DiscussionsTrigger = lazy(() => import(
  /* webpackChunkName: "discussions-sidebar-trigger" */ './DiscussionsTrigger'
));
const DiscussionsSidebar = lazy(() => import(/* webpackChunkName: "discussions-sidebar" */ './DiscussionsSidebar'));

// The trigger needs none of the slot's props: Learning renders it only where the widget is available.
export const LazyDiscussionsTrigger = () => (
  <Suspense fallback={null}>
    <DiscussionsTrigger />
  </Suspense>
);

export const LazyDiscussionsSidebar = (props: SidebarWidgetProps) => (
  <Suspense fallback={null}>
    <DiscussionsSidebar {...props} />
  </Suspense>
);

export const discussionsSidebarOptions: AuxiliarySidebarWidgetOptions = {
  isAvailable: useDiscussionsSidebarAvailable,
};

// The discussions widget in Learning's auxiliary sidebar: a trigger, a panel, and the panel's options.  Discussions
// inserts these by default (see `src/app.ts`).
const app: App = {
  appId: 'org.openedx.frontend.app.discussions.inContextSidebar',
  slots: [
    {
      slotId: auxiliarySidebarTriggerSlotId,
      id: discussionsSidebarWidgetId,
      op: WidgetOperationTypes.APPEND,
      component: LazyDiscussionsTrigger,
    },
    {
      slotId: auxiliarySidebarSlotId,
      id: discussionsSidebarWidgetId,
      op: WidgetOperationTypes.APPEND,
      component: LazyDiscussionsSidebar,
    },
    {
      slotId: auxiliarySidebarSlotId,
      relatedId: discussionsSidebarWidgetId,
      op: WidgetOperationTypes.OPTIONS,
      options: { ...discussionsSidebarOptions },
    },
  ],
};

export default app;
