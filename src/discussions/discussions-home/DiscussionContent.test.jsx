import React from 'react';

import { waitFor } from '@testing-library/react';

import { initializeMockApp } from '@openedx/frontend-base';

import { createTestQueryClient, seedQueryData } from '@src/tests/queryClient';
import { renderWithProviders } from '@src/tests/render';
import { courseConfigQuery, DEFAULT_CONFIG } from '@src/discussions/data/apiHooks';
import DiscussionContent from './DiscussionContent';

const courseId = 'course-v1:edX+DemoX+Demo_Course';
const siteKey = 'test-site-key';

describe('DiscussionContent', () => {
  beforeEach(() => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username: 'abc123',
        administrator: false,
        roles: [],
      },
    });
  });

  it('loads the reCAPTCHA script from www.recaptcha.net, which works where www.google.com is blocked', async () => {
    const queryClient = createTestQueryClient();
    seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, {
      ...DEFAULT_CONFIG,
      captchaSettings: { enabled: true, siteKey },
    });

    renderWithProviders(<DiscussionContent />, {
      queryClient,
      route: `/${courseId}/posts/`,
      discussionContext: { courseId },
    });

    await waitFor(() => expect(document.getElementById('google-recaptcha-v3')).toHaveAttribute(
      'src',
      `https://www.recaptcha.net/recaptcha/enterprise.js?render=${siteKey}`,
    ));
  });
});
