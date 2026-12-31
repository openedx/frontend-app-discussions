import React from 'react';

import {
  fireEvent, screen, waitFor, within,
} from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { act } from 'react-dom/test-utils';
import {
  Route, Routes, useLocation,
} from 'react-router-dom';
import { Factory } from 'rosie';

import { camelCaseObject, getAuthenticatedHttpClient, initializeMockApp } from '@openedx/frontend-base';

import { createTestQueryClient, seedQueryData } from '@src/tests/queryClient';
import { renderWithProviders } from '@src/tests/render';
import { getCohortsApiUrl } from '@src/discussions/cohorts/data/api';
import { courseCohortsQuery } from '@src/discussions/cohorts/data/apiHooks';
import { courseConfigQuery, DEFAULT_CONFIG } from '@src/discussions/data/apiHooks';
import { learnerPostsApiUrl } from './data/api';
import LearnerPostsView from './LearnerPostsView';

import '@src/discussions/cohorts/data/__factories__/cohorts.factory';
import './data/__factories__';

let queryClient;
let axiosMock;
const courseId = 'course-v1:edX+TestX+Test_Course';
const username = 'abc123';
let container;
let lastLocation;

const LocationComponent = () => {
  lastLocation = useLocation();
  return null;
};

const postRequests = () => axiosMock.history.get.filter(request => request.url === learnerPostsApiUrl(courseId));

function seedConfig(hasModerationPrivileges = false) {
  seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, {
    ...DEFAULT_CONFIG,
    hasModerationPrivileges,
  });
}

async function renderComponent() {
  const wrapper = renderWithProviders(
    <Routes>
      <Route path="/:courseId/learners/:learnerUsername?/posts?" element={<><LearnerPostsView /><LocationComponent /></>} />
    </Routes>,
    {
      queryClient,
      route: `/${courseId}/learners/${username}/posts`,
      discussionContext: {
        learnerUsername: username,
        courseId,
        page: 'learners',
      },
    },
  );
  container = wrapper.container;
}

describe('Learner Posts View', () => {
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
    Factory.resetAll();
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    axiosMock.onGet(getCohortsApiUrl(courseId)).reply(() => [200, Factory.buildList('cohort', 3)]);
    // Like the server, only count the reports when asked to.
    axiosMock.onGet(learnerPostsApiUrl(courseId))
      .reply((config) => [200, Factory.build('learnerPosts', {}, {
        abuseFlaggedCount: config.params.count_flagged ? 1 : null,
      })]);
  });

  afterEach(() => {
    axiosMock.reset();
  });

  test('Reported icon is visible to moderator for post with reported comment', async () => {
    seedConfig(true);
    await renderComponent();

    await waitFor(() => {
      expect(container.querySelectorAll('.discussion-post')).toHaveLength(2);
    });
    expect(container.querySelector('[data-testid="reported-post"]')).toBeInTheDocument();
  });

  test('Reported icon is not visible to learner for post with reported comment', async () => {
    seedConfig(false);
    await renderComponent();

    await waitFor(() => {
      expect(container.querySelectorAll('.discussion-post')).toHaveLength(2);
    });
    expect(screen.queryByTestId('reported-post')).not.toBeInTheDocument();
  });

  test('Shows a spinner and no posts until the config has loaded', async () => {
    await renderComponent();

    expect(container.querySelector('.spinner-border')).toBeInTheDocument();
    expect(container.querySelectorAll('.discussion-post')).toHaveLength(0);
    expect(postRequests()).toHaveLength(0);
  });

  test('Requests the learner\'s posts with the post filter', async () => {
    seedConfig(true);
    await renderComponent();

    await waitFor(() => {
      expect(postRequests()).toHaveLength(1);
    });
    expect(postRequests()[0].params).toMatchObject({
      username,
      page: 1,
      order_by: 'last_activity_at',
      count_flagged: true,
    });
  });

  test('Learner title bar should display a title bar, a learner name, and a back button', async () => {
    seedConfig();
    await renderComponent();

    const titleBar = container.querySelector('.discussion-posts:first-child');
    const learnerName = screen.queryByText('Activity for Abc123');
    const backButton = screen.getByLabelText('Back');

    expect(titleBar).toBeInTheDocument();
    expect(learnerName).toBeInTheDocument();
    expect(backButton).toBeInTheDocument();
  });

  test(
    'Learner title bar should redirect to the learners list when clicking on the back button',
    async () => {
      seedConfig();
      await renderComponent();

      const backButton = screen.getByLabelText('Back');

      await act(async () => {
        fireEvent.click(backButton);
      });
      await waitFor(() => {
        expect(lastLocation.pathname.endsWith('/learners')).toBeTruthy();
      });
    },
  );

  it('should display a post-filter bar and All posts sorted by recent activity text.', async () => {
    seedConfig();
    await renderComponent();

    const filterBar = container.querySelector('.filter-bar');
    const recentActivity = screen.getByText('All posts sorted by recent activity');

    expect(filterBar).toBeInTheDocument();
    expect(recentActivity).toBeInTheDocument();
  });

  it('should display a list of the interactive posts of a selected learner', async () => {
    seedConfig();
    await renderComponent();

    await waitFor(() => {
      expect(container.querySelectorAll('.discussion-post')).toHaveLength(2);
    });
  });

  it('renders the posts of a learner as a list', async () => {
    seedConfig();
    await renderComponent();

    const list = await screen.findByRole('list');
    await waitFor(() => {
      expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    });
  });

  it.each([
    { searchBy: 'type-all', result: 2 },
    { searchBy: 'type-discussions', result: 2 },
    { searchBy: 'type-questions', result: 2 },
    { searchBy: 'status-unread', result: 2 },
    { searchBy: 'sort-comments', result: 2 },
    { searchBy: 'sort-votes', result: 2 },
    { searchBy: 'sort-activity', result: 2 },
  ])('successfully display learners by %s.', async ({ searchBy, result }) => {
    seedConfig(true);
    await renderComponent();

    const filterBar = container.querySelector('.collapsible-trigger');
    await act(async () => {
      fireEvent.click(filterBar);
    });

    const activity = container.querySelector(`[for='${searchBy}']`);
    await act(async () => {
      fireEvent.click(activity);
    });

    await waitFor(() => {
      const learners = container.querySelectorAll('.discussion-post');
      expect(learners).toHaveLength(result);
    });
  });

  it('refetches the posts with the new filter', async () => {
    seedConfig(true);
    await renderComponent();
    await waitFor(() => {
      expect(postRequests()).toHaveLength(1);
    });

    await act(async () => {
      fireEvent.click(container.querySelector('.collapsible-trigger'));
    });
    await act(async () => {
      fireEvent.click(container.querySelector('[for=\'status-unread\']'));
    });

    await waitFor(() => {
      expect(postRequests()).toHaveLength(2);
    });
    expect(postRequests()[1].params).toMatchObject({ status: 'unread' });
  });

  it.each([
    { searchBy: 'type-all', result: 2 },
    { searchBy: 'cohort-1', result: 2 },
  ])('successfully display learners by %s.', async ({ searchBy, result }) => {
    seedConfig(true);
    seedQueryData(
      queryClient,
      courseCohortsQuery(courseId).queryKey,
      camelCaseObject(Factory.buildList('cohort', 3)),
    );
    await renderComponent();

    const filterBar = await container.querySelector('.collapsible-trigger');
    await act(async () => {
      fireEvent.click(filterBar);
    });

    const cohort = await container.querySelector(`[for='${searchBy}']`);

    await act(async () => {
      fireEvent.click(cohort);
    });

    await waitFor(() => {
      const learners = container.querySelectorAll('.discussion-post');
      expect(learners).toHaveLength(result);
    });
  });

  it('should display load more posts button and display more posts by clicking on button.', async () => {
    seedConfig();
    await renderComponent();
    await waitFor(() => {
      expect(container.querySelector('[data-testid="load-more-posts"]')).toBeInTheDocument();
    });

    const loadMoreButton = container.querySelector('[data-testid="load-more-posts"]');

    await act(async () => {
      fireEvent.click(loadMoreButton);
    });

    await waitFor(() => {
      expect(container.querySelectorAll('.discussion-post')).toHaveLength(4);
    });
    expect(loadMoreButton).not.toBeInTheDocument();
  });
});
