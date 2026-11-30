import { fireEvent, screen, waitFor } from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { Factory } from 'rosie';

import { initializeMockApp } from '@edx/frontend-platform';
import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';

import { PostsStatusFilter, ThreadOrdering, ThreadType } from '../data/constants';
import { getCohortsApiUrl } from '../discussions/cohorts/data/api';
import { courseConfigQuery, DEFAULT_CONFIG } from '../discussions/data/apiHooks';
import { createTestQueryClient, seedQueryData } from '../tests/queryClient';
import { renderWithProviders } from '../tests/render';
import FilterBar from './FilterBar';

import '../discussions/cohorts/data/__factories__';

const courseId = 'course-v1:edX+DemoX+Demo_Course';
let axiosMock;
let queryClient;

const renderFilterBar = (config = {}) => {
  seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, { ...DEFAULT_CONFIG, ...config });
  renderWithProviders(
    <FilterBar
      filters={[{ name: 'postType', filters: ['type-all', 'type-discussions'] }]}
      selectedFilters={{
        postType: ThreadType.ALL,
        status: PostsStatusFilter.ALL,
        orderBy: ThreadOrdering.BY_LAST_ACTIVITY,
        cohort: '',
      }}
      onFilterChange={jest.fn()}
      showCohortsFilter
    />,
    { queryClient, discussionContext: { courseId } },
  );
  fireEvent.click(screen.getByRole('button'));
};

describe('FilterBar', () => {
  beforeEach(() => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username: 'abc123',
        administrator: true,
        roles: [],
      },
    });
    Factory.resetAll();
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    queryClient = createTestQueryClient();
  });

  afterEach(() => {
    axiosMock.reset();
  });

  it('shows a spinner while the cohorts load, then the cohorts', async () => {
    axiosMock.onGet(getCohortsApiUrl(courseId)).reply(200, Factory.buildList('cohort', 2));
    renderFilterBar({ hasModerationPrivileges: true });

    expect(document.querySelector('.spinner-border')).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole('radio')).toHaveLength(5));
    expect(document.querySelector('.spinner-border')).not.toBeInTheDocument();
  });

  it('does not fetch the cohorts without moderation privileges', () => {
    renderFilterBar();

    expect(document.querySelector('.spinner-border')).not.toBeInTheDocument();
    expect(screen.getByLabelText('All groups')).toBeInTheDocument();
    expect(axiosMock.history.get).toHaveLength(0);
  });
});
