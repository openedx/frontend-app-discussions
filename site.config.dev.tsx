import { learningApp } from '@openedx/frontend-app-learning';
import { EnvironmentTypes, SiteConfig, footerApp, headerApp, shellApp } from '@openedx/frontend-base';

import { discussionsApp } from './src';

import '@openedx/frontend-base/shell/style';

const siteConfig: SiteConfig = {
  siteId: 'discussions-dev',
  siteName: 'Discussions Dev',
  baseUrl: 'http://apps.local.openedx.io:2002',
  lmsBaseUrl: 'http://local.openedx.io:8000',
  cmsBaseUrl: 'http://studio.local.openedx.io:8001',
  loginUrl: 'http://local.openedx.io:8000/login',
  logoutUrl: 'http://local.openedx.io:8000/logout',

  environment: EnvironmentTypes.DEVELOPMENT,
  apps: [
    shellApp,
    headerApp,
    footerApp,
    // Learning, in the same site, so the courseware page shows the discussions sidebar.
    learningApp,
    discussionsApp,
  ],
  // The other apps the shell header and Learning link to, where Tutor's development mode serves them.
  externalRoutes: [
    {
      role: 'org.openedx.frontend.role.dashboard',
      url: 'http://apps.local.openedx.io:1996/learner-dashboard/',
    },
    {
      role: 'org.openedx.frontend.role.courses',
      url: 'http://apps.local.openedx.io:1998/catalog/courses',
    },
    {
      role: 'org.openedx.frontend.role.profile',
      url: 'http://apps.local.openedx.io:1995/profile/',
    },
    {
      role: 'org.openedx.frontend.role.account',
      url: 'http://apps.local.openedx.io:1997/account/',
    },
    {
      role: 'org.openedx.frontend.role.logout',
      url: 'http://local.openedx.io:8000/logout',
    },
  ],

  accessTokenCookieName: 'edx-jwt-cookie-header-payload',
};

export default siteConfig;
