import React from 'react';

import { fireEvent, screen } from '@testing-library/react';
import { act } from 'react-dom/test-utils';

import { initializeMockApp } from '@openedx/frontend-base';

import { createTestQueryClient, seedQueryData } from '@src/tests/queryClient';
import { renderWithProviders } from '@src/tests/render';
import { courseConfigQuery, DEFAULT_CONFIG } from '@src/discussions/data/apiHooks';
import LearnerFooter from './LearnerFooter';

const courseId = 'course-v1:edX+TestX+Test_Course';

function renderComponent(learner, config = {}) {
  const queryClient = createTestQueryClient();
  seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, { ...DEFAULT_CONFIG, ...config });
  return renderWithProviders(
    <LearnerFooter
      learner={learner}
      inactiveFlags={learner.inactiveFlags}
      activeFlags={learner.activeFlags}
      threads={learner.threads}
      responses={learner.responses}
      replies={learner.replies}
      username={learner.username}
    />,
    { queryClient, discussionContext: { courseId } },
  );
}

const mockLearner = {
  threads: 5,
  replies: 1,
  responses: 3,
  activeFlags: null,
  inactiveFlags: null,
  username: 'username',
};

const mockLearnerWithFlags = {
  threads: 5,
  replies: 1,
  responses: 3,
  activeFlags: 1,
  inactiveFlags: 2,
  username: 'username',
};

describe('LearnerFooter', () => {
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

  it('Always shows threads and replies icons', () => {
    renderComponent(mockLearner);
    expect(screen.getByText(mockLearner.threads)).toBeTruthy();
    expect(screen.getByText(mockLearner.replies + mockLearner.responses + mockLearner.threads)).toBeTruthy();
  });

  it('does not show flags to learners', () => {
    const { container } = renderComponent(mockLearnerWithFlags);
    expect(container.querySelector('.text-danger')).not.toBeInTheDocument();
  });

  it('shows flags to moderators when the learner has some', async () => {
    const { container } = renderComponent(mockLearnerWithFlags, { hasModerationPrivileges: true });
    const reportedIcon = container.querySelector('.text-danger');
    expect(reportedIcon).toBeInTheDocument();

    await act(async () => fireEvent.mouseEnter(reportedIcon));

    expect(screen.getByText('1 reported')).toBeInTheDocument();
    expect(screen.getByText('2 previously reported')).toBeInTheDocument();
  });

  it('shows flags to group TAs', () => {
    const { container } = renderComponent(mockLearnerWithFlags, { isGroupTa: true });
    expect(container.querySelector('.text-danger')).toBeInTheDocument();
  });

  it('gives screen readers a text for each stat, and hides the bare numbers from them', () => {
    renderComponent(mockLearnerWithFlags, { hasModerationPrivileges: true });

    expect(screen.getByText('All activity: 9')).toHaveClass('sr-only');
    expect(screen.getByText('5 posts')).toHaveClass('sr-only');
    expect(screen.getByText('1 reported and 2 previously reported')).toHaveClass('sr-only');
    expect(screen.getByText('9')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('5')).toHaveAttribute('aria-hidden', 'true');
  });
});
