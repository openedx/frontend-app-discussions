import { getSiteConfig } from '@openedx/frontend-base';

import { getApiBaseUrl } from './constants';

describe('getApiBaseUrl', () => {
  it('is the LMS base URL', () => {
    expect(getApiBaseUrl()).toBe(getSiteConfig().lmsBaseUrl);
  });
});
