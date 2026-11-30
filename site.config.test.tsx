import type { SiteConfig } from '@openedx/frontend-base';

import { appId } from './src/constants';

const siteConfig: SiteConfig = {
  siteId: 'discussions-test-site',
  siteName: 'localhost',
  baseUrl: 'http://localhost:2002',
  lmsBaseUrl: 'http://localhost:18000',
  loginUrl: 'http://localhost:18000/login',
  logoutUrl: 'http://localhost:18000/logout',

  // Use 'test' instead of EnvironmentTypes.TEST to break a circular dependency
  // when mocking `@openedx/frontend-base` itself.
  environment: 'test' as SiteConfig['environment'],
  // A stub with the app's id: setupTest merges the real app over it.  Only the operator values a test relies on and
  // does not set itself belong in its `config`.
  apps: [{
    appId,
  }],

  accessTokenCookieName: 'edx-jwt-cookie-header-payload',
};

export default siteConfig;
