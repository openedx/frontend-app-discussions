import {
  act, fireEvent, screen, waitFor,
} from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import {
  Route, Routes, useLocation,
} from 'react-router-dom';
import { Factory } from 'rosie';

import { getAuthenticatedHttpClient, initializeMockApp } from '@openedx/frontend-base';

import { getApiBaseUrl } from '@src/data/constants';
import { createTestQueryClient, seedQueryData } from '@src/tests/queryClient';
import { renderWithProviders } from '@src/tests/render';
import { courseConfigQuery, DEFAULT_CONFIG } from '@src/discussions/data/apiHooks';
import { courseTopicsQuery, getCoursewareTopics, getNonCoursewareTopics } from './data/apiHooks';
import { useTopicsContext } from './data/TopicsContext';
import TopicsView from './TopicsView';

import './data/__factories__';

const courseId = 'course-v1:edX+DemoX+Demo_Course';

const topicsApiUrl = `${getApiBaseUrl()}/api/discussion/v1/course_topics/${courseId}`;
let queryClient;
let axiosMock;
let lastLocation;
let container;

const LocationComponent = () => {
  lastLocation = useLocation();
  return null;
};

// Stands in for the `Search` bar, which writes the legacy topic filter.
const FilterSetter = () => {
  const { setLegacyFilter } = useTopicsContext();
  return (
    <form onSubmit={(e) => { e.preventDefault(); setLegacyFilter(e.target.elements.filter.value); }}>
      <input name="filter" aria-label="filter" />
      <button type="submit">Set filter</button>
    </form>
  );
};

function renderComponent() {
  const wrapper = renderWithProviders(
    <Routes>
      <Route path="/:courseId/topics/*" element={<><FilterSetter /><TopicsView /><LocationComponent /></>} />
      <Route path="/:courseId/category/:category" element={<><TopicsView /><LocationComponent /></>} />
    </Routes>,
    {
      queryClient,
      route: `/${courseId}/topics/`,
      discussionContext: { courseId },
    },
  );
  container = wrapper.container;
}

describe('Legacy Topics View', () => {
  let inContextTopics;
  let globalTopics;
  let categories;
  beforeEach(() => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username: 'abc123',
        administrator: true,
        roles: [],
      },
    });

    queryClient = createTestQueryClient();
    seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, {
      ...DEFAULT_CONFIG,
      provider: 'legacy',
      hasModerationPrivileges: true,
    });
    Factory.resetAll();
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    lastLocation = undefined;
  });

  async function setupMockResponse() {
    axiosMock
      .onGet(topicsApiUrl)
      .reply(200, {
        courseware_topics: Factory.buildList('category', 2),
        non_courseware_topics: Factory.buildList('topic', 3, {}, { topicPrefix: 'ncw' }),
      });
    const courseTopics = await queryClient.fetchQuery(courseTopicsQuery(courseId));
    categories = courseTopics.categoryIds;
    globalTopics = getNonCoursewareTopics(courseTopics);
    inContextTopics = getCoursewareTopics(courseTopics);
  }

  it('displays non-courseware topics', async () => {
    await setupMockResponse();
    renderComponent();

    globalTopics.forEach(topic => {
      expect(screen.queryByText(topic.name)).toBeInTheDocument();
    });
  });

  it('displays non-courseware outside of a topic group', async () => {
    await setupMockResponse();
    renderComponent();

    categories.forEach(category => {
      // For the new provider categories are blocks so use the display name
      // otherwise use the category itself which is a string
      expect(screen.queryByText(category.displayName || category)).toBeInTheDocument();
    });

    const topicGroups = screen.queryAllByTestId('topic-group');
    // For the new provider there should be a section for archived topics
    expect(topicGroups).toHaveLength(categories.length);
  });

  it('displays courseware topics', async () => {
    await setupMockResponse();
    renderComponent();

    inContextTopics.forEach(topic => {
      expect(screen.queryByText(topic.name)).toBeInTheDocument();
    });
  });

  it('clicking on courseware topic (category) takes to category page', async () => {
    await setupMockResponse();
    renderComponent();

    const categoryName = categories[0].displayName || categories[0];
    const categoryPath = categoryName;
    const topic = await screen.findByText(categoryName);
    fireEvent.click(topic);
    expect(lastLocation.pathname.endsWith(`/category/${categoryPath}`)).toBeTruthy();
  });

  it('should display Unnamed category message for undefined groupId', async () => {
    const mockData = {
      courseware_topics: Factory.buildList('category', 2),
      non_courseware_topics: Factory.buildList('topic', 3, {}, { topicPrefix: 'ncw' }),
    };
    mockData.courseware_topics[0].name = '';

    axiosMock
      .onGet(topicsApiUrl)
      .reply(200, mockData);
    await queryClient.fetchQuery(courseTopicsQuery(courseId));
    await renderComponent();

    expect(await screen.findByText('Unnamed category')).toBeInTheDocument();
  });

  it('should select the specific topic', async () => {
    await setupMockResponse();
    renderComponent();

    const topic = await container.querySelector('[data-topic-id="ncwtopic-5"]');

    await act(async () => {
      fireEvent.click(topic);
    });
    await waitFor(() => {
      expect(lastLocation.pathname.endsWith('/ncwtopic-5')).toBeTruthy();
    });
  });

  it(`should display reported and previously reported messages by enabling canSeeReportedStats along with
  activeFlags and inactiveFlags`, async () => {
    await setupMockResponse();
    renderComponent();

    const reportedIcon = await waitFor(() => container.querySelector('.text-danger'));
    await act(async () => fireEvent.mouseEnter(reportedIcon));

    expect(reportedIcon).toBeInTheDocument();
    expect(screen.getByText('2 reported')).toBeInTheDocument();
    expect(screen.getByText('1 previously reported')).toBeInTheDocument();
  });

  test.each([
    { filter: 'ncw', count: 3 },
    { filter: '  Category-1 ', count: 4 },
    { filter: 'hello world', count: 0 },
  ])('counts the topics that match the filter \'$filter\'', async ({ filter, count }) => {
    await setupMockResponse();
    renderComponent();

    fireEvent.change(screen.getByLabelText('filter'), { target: { value: filter } });
    await act(async () => fireEvent.click(screen.getByText('Set filter')));

    const text = filter.trim().toLowerCase();
    expect(await screen.findByText(`Showing ${count} results for "${text}"`)).toBeInTheDocument();
    expect(screen.getByText('Clear results')).toBeInTheDocument();
    if (count === 0) {
      expect(screen.getByText('No results found')).toBeInTheDocument();
    } else {
      expect(screen.queryByText('No results found')).not.toBeInTheDocument();
    }

    await act(async () => fireEvent.click(screen.getByText('Clear results')));
    expect(screen.queryByText('Clear results')).not.toBeInTheDocument();
  });

  it('renders the topics and topic groups as semantic lists', async () => {
    await setupMockResponse();
    renderComponent();
    await screen.findByText(globalTopics[0].name);
    const [topicsList, ...groupLists] = screen.getAllByRole('list');
    const topicGroups = screen.getAllByTestId('topic-group');

    expect(topicsList.tagName).toBe('UL');
    Array.from(topicsList.children).forEach(item => expect(item.tagName).toBe('LI'));
    // the course-wide topics, then one item per topic group
    expect(topicsList.children).toHaveLength(globalTopics.length + categories.length);
    topicGroups.forEach((group, index) => {
      expect(group.tagName).toBe('LI');
      expect(group).toContainElement(groupLists[index]);
    });
    expect(screen.queryAllByRole('option')).toHaveLength(0);
  });

  it('moves the focus from the course-wide topics into the topic groups with the arrow keys', async () => {
    await setupMockResponse();
    renderComponent();
    await screen.findByText(globalTopics[0].name);
    const topics = Array.from(container.querySelectorAll('li > a.discussion-topic'));

    act(() => topics[globalTopics.length - 1].focus());
    fireEvent.keyDown(topics[globalTopics.length - 1], { key: 'ArrowDown' });
    expect(topics[globalTopics.length]).toHaveFocus();
    expect(screen.getAllByTestId('topic-group')[0]).toContainElement(topics[globalTopics.length]);
  });
});
