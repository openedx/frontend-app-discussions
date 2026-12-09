import React from 'react';

import { screen } from '@testing-library/react';
import { Factory } from 'rosie';

import { camelCaseObject, initializeMockApp } from '@openedx/frontend-base';

import { createTestQueryClient, seedQueryData } from '@src/tests/queryClient';
import { renderWithProviders } from '@src/tests/render';
import { courseConfigQuery, DEFAULT_CONFIG } from '@src/discussions/data/apiHooks';
import PostLink from './PostLink';

import '@src/discussions/posts/data/__factories__';

const courseId = 'course-v1:edX+DemoX+Demo_Course';
const postId = 'thread-1';

const buildThread = (id, abuseFlagged) => {
  Factory.resetAll();
  return camelCaseObject(Factory.build('thread', { id, abuse_flagged: abuseFlagged }));
};

function renderComponent(post) {
  const queryClient = createTestQueryClient();
  seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, {
    ...DEFAULT_CONFIG,
    hasModerationPrivileges: true,
  });
  return renderWithProviders(
    <PostLink key={post.id} post={post} />,
    { queryClient, route: '/', discussionContext: { courseId, page: 'posts' } },
  );
}

describe('PostFooter', () => {
  beforeEach(async () => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username: 'abc123',
        administrator: true,
        roles: [],
      },
    });
  });

  it.each([true, false])('has reported text only when abuseFlagged is %s', async (abuseFlagged) => {
    renderComponent(buildThread(postId, abuseFlagged));

    if (abuseFlagged) {
      expect(screen.getByText('Reported')).toBeTruthy();
    } else {
      expect(screen.queryByTestId('reported-post')).toBeFalsy();
    }
  });
});

describe('Post username', () => {
  beforeEach(async () => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username: 'abc123',
        administrator: true,
        roles: [],
      },
    });
  });

  it.each([
    'anonymous',
    'test-user',
  ])('is not clickable for %s user', async () => {
    renderComponent(buildThread(postId, false));

    expect(screen.queryByTestId('learner-posts-link')).not.toBeInTheDocument();
  });
});
