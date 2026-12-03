import { App, providesChromelessRolesId, providesCourseBarRolesId } from '@openedx/frontend-base';

import { appId, discussionsRole, discussionsSidebarRole } from './constants';
import { MathJaxLoader } from './mathjax';
import routes from './routes';

const app: App = {
  appId,
  routes,
  slots: [],
  provides: {
    [providesCourseBarRolesId]: [discussionsRole],
    [providesChromelessRolesId]: [discussionsSidebarRole],
  },
  externalScripts: [MathJaxLoader],
  defaultConfig: {
    ENABLE_PROFILE_IMAGE: false,
  },
};

export default app;
