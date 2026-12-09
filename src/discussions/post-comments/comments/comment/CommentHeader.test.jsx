import React from 'react';

import { screen } from '@testing-library/react';

import { initializeMockApp, mergeAppConfig } from '@openedx/frontend-base';

import { appId } from '@src/constants';
import { createTestQueryClient, seedQueryData } from '@src/tests/queryClient';
import { renderWithProviders } from '@src/tests/render';
import { useAlertBannerVisible } from '@src/discussions/data/hooks';
import { threadKeys } from '@src/discussions/posts/data/apiHooks';
import CommentHeader from './CommentHeader';

jest.mock('@src/discussions/data/hooks', () => ({
  ...jest.requireActual('@src/discussions/data/hooks'),
  useAlertBannerVisible: jest.fn(),
}));

const defaultProps = {
  author: 'test-user',
  authorLabel: 'staff',
  abuseFlagged: false,
  closed: false,
  createdAt: '2025-09-23T10:00:00Z',
  lastEdit: null,
  commentUsers: {
    'test-user': {
      profile: { image: { hasImage: true, imageUrlSmall: 'http://avatar.test/img.png' } },
    },
  },
};

const renderComponent = (
  props = {},
  ctx = { courseId: 'course-v1:edX+DemoX+Demo_Course', enableInContextSidebar: false },
) => {
  const queryClient = createTestQueryClient();
  // The avatars seen in threads, the fallback when the comment carries no profile image.
  seedQueryData(queryClient, threadKeys.avatars(), {
    testUser: { profile: { image: { imageUrlSmall: 'http://fallback-avatar.png' } } },
  });
  return renderWithProviders(<CommentHeader {...defaultProps} {...props} />, {
    queryClient, route: '/', discussionContext: ctx,
  });
};

describe('CommentHeader', () => {
  beforeAll(() => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3, username: 'abc123', administrator: true, roles: [],
      },
    });
  });

  beforeEach(() => {
    jest.clearAllMocks();
    useAlertBannerVisible.mockReturnValue(false);
    mergeAppConfig(appId, { ENABLE_PROFILE_IMAGE: 'true' });
  });

  afterEach(() => {
    mergeAppConfig(appId, { ENABLE_PROFILE_IMAGE: false });
  });

  it('renders author and avatar with profile image when ENABLE_PROFILE_IMAGE=true', () => {
    renderComponent();
    const avatarImg = screen.getByAltText('test-user');
    expect(avatarImg).toHaveAttribute('src', 'http://avatar.test/img.png');
    expect(screen.getByText('test-user')).toBeInTheDocument();
  });

  it('uses the thread avatars if profile image is disabled by config', () => {
    mergeAppConfig(appId, { ENABLE_PROFILE_IMAGE: 'false' });
    const { container } = renderComponent();
    const avatar = container.querySelector('.outline-staff, .outline-anonymous');
    expect(avatar).toBeInTheDocument();
    expect(screen.getByAltText('test-user')).toHaveAttribute('src', 'http://fallback-avatar.png');
  });

  it('applies anonymous class if no color class is found', () => {
    const { container } = renderComponent({ authorLabel: null });
    expect(container.querySelector('.outline-anonymous')).toBeInTheDocument();
  });

  it('adds margin-top if alert banner is visible', () => {
    useAlertBannerVisible.mockReturnValue(true);
    renderComponent();
    expect(screen.getByAltText('test-user').closest('.justify-content-between')).toHaveClass('mt-2');
  });
});
