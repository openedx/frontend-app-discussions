import { App, providesCourseBarRolesId } from '@openedx/frontend-base';

import { appId, discussionsRole } from './constants';
import { MathJaxLoader } from './mathjax';
import routes from './routes';
import { inContextSidebarApp } from './widgets/InContextSidebar';

const app: App = {
  appId,
  routes,
  slots: [...(inContextSidebarApp.slots ?? [])],
  provides: {
    [providesCourseBarRolesId]: [discussionsRole],
  },
  externalScripts: [MathJaxLoader],
  defaultConfig: {
    ENABLE_PROFILE_IMAGE: false,
  },
};

export default app;
