import React from 'react';

import {
  act,
  fireEvent,
  waitFor,
} from '@testing-library/react';

import { initializeMockApp } from '@edx/frontend-platform';

import { createTestQueryClient, seedQueryData } from '../../../tests/queryClient';
import { renderWithProviders } from '../../../tests/render';
import { courseCohortsQuery } from '../../cohorts/data/apiHooks';
import { courseConfigQuery, DEFAULT_CONFIG } from '../../data/apiHooks';
import { DEFAULT_LEARNER_POST_FILTER, useLearnersContext } from '../data/LearnersContext';
import LearnerPostFilterBar from './LearnerPostFilterBar';

const username = 'abc123';
const courseId = 'course-v1:edX+DemoX+Demo_Course';
let queryClient;
let currentPostFilter;

const PostFilterSpy = () => {
  currentPostFilter = useLearnersContext().postFilter;
  return null;
};

const renderComponent = () => renderWithProviders(
  <>
    <LearnerPostFilterBar />
    <PostFilterSpy />
  </>,
  {
    queryClient,
    discussionContext: {
      learnerUsername: username,
      courseId,
    },
  },
);

describe('LearnerPostFilterBar', () => {
  beforeEach(async () => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username,
        administrator: true,
        roles: [],
      },
    });
    queryClient = createTestQueryClient();
    seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, {
      ...DEFAULT_CONFIG,
      hasModerationPrivileges: true,
      isGroupTa: false,
    });
    seedQueryData(queryClient, courseCohortsQuery(courseId).queryKey, [
      {
        name: 'Default Group',
        id: 1,
        userCount: 1,
        groupId: null,
      },
    ]);
  });

  test('checks if all filters are visible', async () => {
    const { queryAllByRole } = await renderComponent();
    await act(async () => {
      fireEvent.click(queryAllByRole('button')[0]);
    });
    await waitFor(() => {
      expect(queryAllByRole('radiogroup')).toHaveLength(4);
    });
  });

  test('checks if default values are selected', async () => {
    const { queryAllByRole } = await renderComponent();
    await act(async () => {
      fireEvent.click(queryAllByRole('button')[0]);
    });
    await waitFor(() => {
      expect(
        queryAllByRole('radiogroup')[0].querySelector('input[value="all"]'),
      ).toBeChecked();
      expect(
        queryAllByRole('radiogroup')[1].querySelector('input[value="statusAll"]'),
      ).toBeChecked();
      expect(
        queryAllByRole('radiogroup')[2].querySelector('input[value="lastActivityAt"]'),
      ).toBeChecked();
      expect(
        queryAllByRole('radiogroup')[3].querySelector('input[value=""]'),
      ).toBeChecked();
    });
  });

  it.each([
    { filterId: 'type-questions', expected: { postType: 'question' } },
    { filterId: 'status-unanswered', expected: { status: 'statusUnanswered', postType: 'question' } },
    { filterId: 'status-unresponded', expected: { status: 'statusUnresponded', postType: 'discussion' } },
    { filterId: 'status-unread', expected: { status: 'statusUnread' } },
    { filterId: 'sort-votes', expected: { orderBy: 'voteCount' } },
    { filterId: '1', expected: { cohort: '1' } },
  ])('sets the post filter when $filterId is picked', async ({ filterId, expected }) => {
    const { container, queryAllByRole } = await renderComponent();
    await act(async () => {
      fireEvent.click(queryAllByRole('button')[0]);
    });
    await act(async () => {
      fireEvent.click(container.querySelector(`[for='${filterId}']`));
    });

    expect(currentPostFilter).toEqual({ ...DEFAULT_LEARNER_POST_FILTER, ...expected });
  });
});
