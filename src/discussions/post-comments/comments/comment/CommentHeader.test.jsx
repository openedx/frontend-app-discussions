import React from 'react';

import { screen } from '@testing-library/react';

import { getConfig } from '@edx/frontend-platform';
import { initializeMockApp } from '@edx/frontend-platform/testing';

import { createTestQueryClient, seedQueryData } from '../../../../tests/queryClient';
import { renderWithProviders } from '../../../../tests/render';
import { useAlertBannerVisible } from '../../../data/hooks';
import { threadKeys } from '../../../posts/data/apiHooks';
import CommentHeader from './CommentHeader';

jest.mock('@edx/frontend-platform', () => ({
  ...jest.requireActual('@edx/frontend-platform'),
  getConfig: jest.fn(),
}));
jest.mock('../../../data/hooks', () => ({
  ...jest.requireActual('../../../data/hooks'),
  useAlertBannerVisible: jest.fn(),
}));

const { getConfig: actualGetConfig } = jest.requireActual('@edx/frontend-platform');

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
    getConfig.mockReturnValue({ ...actualGetConfig(), ENABLE_PROFILE_IMAGE: 'true' });
  });

  it('renders author and avatar with profile image when ENABLE_PROFILE_IMAGE=true', () => {
    renderComponent();
    const avatarImg = screen.getByAltText('test-user');
    expect(avatarImg).toHaveAttribute('src', 'http://avatar.test/img.png');
    expect(screen.getByText('test-user')).toBeInTheDocument();
  });

  it('uses the thread avatars if profile image is disabled by config', () => {
    getConfig.mockReturnValue({ ...actualGetConfig(), ENABLE_PROFILE_IMAGE: 'false' });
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
