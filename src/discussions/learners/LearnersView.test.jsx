import React from 'react';

import {
  fireEvent, screen, waitFor, within,
} from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { act } from 'react-dom/test-utils';
import { Route, Routes } from 'react-router-dom';
import { Factory } from 'rosie';

import { getAuthenticatedHttpClient, initializeMockApp } from '@openedx/frontend-base';

import { PostActionsBar } from '@src/components';
import { createTestQueryClient, seedQueryData } from '@src/tests/queryClient';
import { renderWithProviders } from '@src/tests/render';
import { courseConfigQuery, DEFAULT_CONFIG } from '@src/discussions/data/apiHooks';
import { getUserProfileApiUrl, learnersApiUrl } from './data/api';
import LearnersView from './LearnersView';

import './data/__factories__';

let queryClient;
let axiosMock;
const courseId = 'course-v1:edX+TestX+Test_Course';
let container;

function renderComponent() {
  const wrapper = renderWithProviders(
    <Routes>
      <Route
        path="/:courseId/"
        element={(
          <>
            <PostActionsBar />
            <LearnersView />
          </>
        )}
      />
    </Routes>,
    {
      queryClient,
      route: `/${courseId}/`,
      discussionContext: {
        page: 'learners',
        learnerUsername: 'learner-1',
        courseId,
      },
    },
  );
  container = wrapper.container;
}

const learnerRequests = () => axiosMock.history.get.filter(request => request.url === learnersApiUrl(courseId));

describe('LearnersView', () => {
  beforeEach(async () => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username: 'test_user',
        administrator: true,
        roles: [],
      },
    });
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    queryClient = createTestQueryClient();
    Factory.resetAll();
  });

  afterEach(() => {
    axiosMock.reset();
  });

  /**
   * Mock the learners list. The list without a search is built once, so every page and
   * every refetch returns the same learners. A search returns `search.count` learners.
   */
  function setUpLearnerMockResponse({
    count = 3,
    pageSize = 6,
    activeFlags = null,
    inactiveFlags = null,
    search = { count: 0 },
  } = {}) {
    Factory.resetAll();
    const learnersData = Factory.build('learnersResult', {}, {
      count,
      pageSize,
      page: 1,
      activeFlags,
      inactiveFlags,
    });
    axiosMock.onGet(learnersApiUrl(courseId))
      .reply((config) => {
        if (config.params.username) {
          return [200, Factory.build('learnersResult', {}, {
            count: search.count,
            pageSize: search.count,
            page: 1,
            activeFlags: 1,
          })];
        }
        return [200, learnersData];
      });

    axiosMock.onGet(new RegExp(`^${getUserProfileApiUrl()}`))
      .reply((config) => {
        const usernames = new URL(config.url).searchParams.get('username').split(',').filter(Boolean);
        return [200, Factory.build('learnersProfile', {}, { usernames }).profiles];
      });
  }

  function assignPrivilages(hasModerationPrivileges = false) {
    seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, {
      ...DEFAULT_CONFIG,
      hasModerationPrivileges,
    });
  }

  test('Learners tab is enabled', async () => {
    setUpLearnerMockResponse();
    assignPrivilages();
    renderComponent();

    expect(await screen.findByText('Learner-1')).toBeInTheDocument();
  });

  test('Waits for the config before requesting learners', async () => {
    setUpLearnerMockResponse();
    renderComponent();

    expect(container.querySelector('.spinner-border')).toBeInTheDocument();
    expect(learnerRequests()).toHaveLength(0);
  });

  it.each([
    { hasModerationPrivileges: false, orderBy: 'activity' },
    { hasModerationPrivileges: true, orderBy: 'flagged' },
  ])(
    'requests learners once, ordered by $orderBy, when moderation privileges are $hasModerationPrivileges',
    async ({ hasModerationPrivileges, orderBy }) => {
      setUpLearnerMockResponse();
      assignPrivilages(hasModerationPrivileges);
      renderComponent();

      await waitFor(() => {
        expect(container.querySelectorAll('.discussion-post')).toHaveLength(3);
      });
      expect(learnerRequests()).toHaveLength(1);
      expect(learnerRequests()[0].params).toEqual({ order_by: orderBy, page: 1 });
    },
  );

  test('Most activity should be selected by default for the non-moderator role.', async () => {
    setUpLearnerMockResponse();
    assignPrivilages();
    renderComponent();

    const filterBar = container.querySelector('.collapsible-trigger');

    await act(async () => {
      fireEvent.click(filterBar);
    });

    await waitFor(() => {
      const mostActivity = screen.getByTestId('activity selected');

      expect(mostActivity).toBeInTheDocument();
    });
  });

  it.each([
    { searchBy: 'sort-recency', result: 3, orderBy: 'recency' },
    { searchBy: 'sort-activity', result: 3, orderBy: 'activity' },
    { searchBy: 'sort-reported', result: 3, orderBy: 'flagged' },
  ])('successfully display learners by %s.', async ({ searchBy, result, orderBy }) => {
    setUpLearnerMockResponse();
    assignPrivilages(true);
    renderComponent();
    await waitFor(() => {
      expect(container.querySelectorAll('.discussion-post')).toHaveLength(3);
    });

    const filterBar = container.querySelector('.collapsible-trigger');
    await act(async () => {
      fireEvent.click(filterBar);
    });

    const activity = container.querySelector(`#${searchBy}`);
    await act(async () => {
      fireEvent.click(activity);
    });

    await waitFor(() => {
      const learners = container.querySelectorAll('.discussion-post');

      expect(learners).toHaveLength(result);
    });
    expect(learnerRequests()[learnerRequests().length - 1].params.order_by).toEqual(orderBy);
  });

  it('should display a learner\'s list.', async () => {
    setUpLearnerMockResponse();
    assignPrivilages();
    renderComponent();

    await waitFor(() => {
      expect(container.querySelectorAll('.discussion-post')).toHaveLength(3);
    });

    const learners = container.querySelectorAll('.discussion-post');
    const firstLearner = learners.item(0);
    const learnerAvatar = firstLearner.querySelector('[alt=learner-1]');
    const learnerTitle = within(firstLearner).queryByText('Learner-1');
    const stats = firstLearner.querySelectorAll('.icon-size');

    expect(learnerAvatar).toBeInTheDocument();
    expect(learnerAvatar).toHaveAttribute('src', 'http://localhost:18000/static/images/profiles/default_30.png');
    expect(learnerTitle).toBeInTheDocument();
    expect(stats).toHaveLength(2);
  });

  it.each([
    {
      searchText: 'hello world',
      output: 'Showing 0 results for',
      learnersCount: 0,
    },
    {
      searchText: 'learner',
      output: 'Showing 2 results for',
      learnersCount: 2,
    },
  ])(
    'should have a search bar with a clear button and \'$output\' results found text.',
    async ({
      searchText, output, learnersCount,
    }) => {
      setUpLearnerMockResponse({ search: { count: learnersCount } });
      assignPrivilages();
      renderComponent();

      const searchField = within(container).getByPlaceholderText('Search learners');
      const searchButton = within(container).getByTestId('search-icon');

      fireEvent.change(searchField, { target: { value: searchText } });
      await act(async () => {
        fireEvent.click(searchButton);
      });

      await waitFor(() => {
        const clearButton = within(container).queryByText('Clear results');
        const searchMessage = within(container).queryByText(`${output} "${searchText}"`);
        const leaners = container.querySelectorAll('.discussion-post') ?? [];

        expect(searchMessage).toBeInTheDocument();
        expect(clearButton).toBeInTheDocument();
        expect(leaners).toHaveLength(learnersCount);
      });
      expect(learnerRequests()[learnerRequests().length - 1].params.username).toEqual(searchText);
    },
  );

  test('Shows "Searching" while a search is loading, and when it fails', async () => {
    // Registered first, so it takes precedence over the catch-all handler.
    axiosMock.onGet(learnersApiUrl(courseId), { params: { order_by: 'activity', page: 1, username: 'oops' } })
      .reply(500);
    setUpLearnerMockResponse();
    assignPrivilages();
    renderComponent();

    fireEvent.change(within(container).getByPlaceholderText('Search learners'), { target: { value: 'oops' } });
    await act(async () => {
      fireEvent.click(within(container).getByTestId('search-icon'));
    });

    expect(within(container).getByText('Searching...')).toBeInTheDocument();
    await waitFor(() => {
      expect(queryClient.getQueryCache().find({
        queryKey: ['org.openedx.frontend.app.discussions', 'learners', courseId, {
          orderBy: 'activity', usernameSearch: 'oops',
        }],
      }).state.status).toEqual('error');
    });
    expect(within(container).getByText('Searching...')).toBeInTheDocument();
  });

  test('When click on the clear button it should move to a list of all learners.', async () => {
    setUpLearnerMockResponse({ search: { count: 2 } });
    assignPrivilages(true);
    renderComponent();

    const searchField = within(container).getByPlaceholderText('Search learners');
    const searchButton = within(container).getByTestId('search-icon');

    fireEvent.change(searchField, { target: { value: 'learner' } });
    await act(async () => {
      fireEvent.click(searchButton);
    });

    const clearButton = await within(container).findByText('Clear results');
    await waitFor(() => {
      expect(container.querySelectorAll('.discussion-post')).toHaveLength(2);
    });
    await act(async () => fireEvent.click(clearButton));

    await waitFor(() => {
      expect(container.querySelectorAll('.discussion-post')).toHaveLength(3);
    });
    expect(within(container).queryByText('Clear results')).not.toBeInTheDocument();
  });

  it(
    'should display reported and previously reported message by passing activeFlags or inactiveFlags',
    async () => {
      setUpLearnerMockResponse({
        count: 2, pageSize: 2, activeFlags: 1, inactiveFlags: 1,
      });
      assignPrivilages(true);
      renderComponent();

      const reportedIcon = await waitFor(() => {
        const icon = container.querySelector('.text-danger');
        expect(icon).toBeInTheDocument();
        return icon;
      });

      await act(async () => fireEvent.mouseEnter(reportedIcon));

      expect(screen.getByText('2 reported')).toBeInTheDocument();
      expect(screen.getByText('1 previously reported')).toBeInTheDocument();
    },
  );

  it('should display load more button and display more learners by clicking on button.', async () => {
    setUpLearnerMockResponse();
    assignPrivilages(true);
    renderComponent();

    const loadMoreButton = await screen.findByTestId('load-more-learners');

    await act(async () => {
      fireEvent.click(loadMoreButton);
    });

    await waitFor(() => {
      expect(container.querySelectorAll('.discussion-post')).toHaveLength(6);
    });
    expect(loadMoreButton).not.toBeInTheDocument();
    expect(learnerRequests()[learnerRequests().length - 1].params.page).toEqual(2);
  });

  it('renders the learners as a list, with the load more button outside it', async () => {
    setUpLearnerMockResponse();
    assignPrivilages(true);
    renderComponent();

    const loadMoreButton = await screen.findByTestId('load-more-learners');
    const list = screen.getByRole('list');

    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
    expect(list).not.toContainElement(loadMoreButton);
  });
});
