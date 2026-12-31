import { screen } from '@testing-library/react';

import { initializeMockApp } from '@openedx/frontend-base';

import { courseConfigQuery, DEFAULT_CONFIG } from '@src/discussions/data/apiHooks';
import { createTestQueryClient, seedQueryData } from '@src/tests/queryClient';
import { renderWithProviders } from '@src/tests/render';
import PostSummaryFooter from './PostSummaryFooter';

const courseId = 'course-v1:edX+DemoX+Demo_Course';

const renderFooter = (props) => {
  const queryClient = createTestQueryClient();
  seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, DEFAULT_CONFIG);
  return renderWithProviders(
    <PostSummaryFooter
      postId="post-1"
      voted={false}
      voteCount={0}
      following={false}
      commentCount={5}
      unreadCommentCount={0}
      createdAt="2026-12-01T00:00:00Z"
      preview
      {...props}
    />,
    { queryClient, discussionContext: { courseId } },
  );
};

describe('PostSummaryFooter', () => {
  beforeEach(() => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3, username: 'abc123', administrator: true, roles: [],
      },
    });
  });

  it('tells screen readers about the likes, the follow state and the activity', () => {
    renderFooter({ voted: true, voteCount: 3, following: true });

    expect(screen.getByText('3 likes, you liked this post')).toHaveClass('sr-only');
    expect(screen.getByText('you are following this post')).toHaveClass('sr-only');
    expect(screen.getByText('Activity: 5')).toHaveClass('sr-only');
    expect(screen.getByText('3')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('5')).toHaveAttribute('aria-hidden', 'true');
  });

  it('reads a post with no likes that the user does not follow', () => {
    renderFooter();

    expect(screen.getByText('No likes')).toBeInTheDocument();
    expect(screen.getByText('you are not following this post')).toBeInTheDocument();
  });
});
