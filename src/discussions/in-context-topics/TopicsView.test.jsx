import { useEffect } from 'react';
import { ResponsiveContext } from '@openedx/paragon';
import {
  fireEvent, screen, waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { act } from 'react-dom/test-utils';
import {
  Route, Routes, useLocation,
} from 'react-router-dom';
import { Factory } from 'rosie';

import { getAuthenticatedHttpClient, initializeMockApp } from '@openedx/frontend-base';

import { PostsStatusFilter, ThreadOrdering } from '@src/data/constants';
import { createTestQueryClient, seedQueryData } from '@src/tests/queryClient';
import { renderWithProviders } from '@src/tests/render';
import { courseConfigQuery, DEFAULT_CONFIG } from '@src/discussions/data/apiHooks';
import { PostsProvider, usePostsContext } from '@src/discussions/posts/data/PostsContext';
import { useTopicsContext } from '@src/discussions/topics/data/TopicsContext';
import EmptyTopics from './components/EmptyTopics';
import { getCourseTopicsApiUrl } from './data/api';
import { courseTopicsV3Query } from './data/apiHooks';
import TopicPostsView from './TopicPostsView';
import TopicsView from './TopicsView';

import './data/__factories__';

const courseId = 'course-v1:edX+DemoX+Demo_Course';
const category = 'section-topic-1';

const topicsApiUrl = `${getCourseTopicsApiUrl()}`;
let queryClient;
let axiosMock;
let lastLocation;
let container;

const LocationComponent = () => {
  lastLocation = useLocation();
  return null;
};

const PostsState = () => {
  const { isFiltered, filters, sortedBy } = usePostsContext();
  return (
    <div data-testid="posts-state">
      {`${isFiltered}|${filters.status}|${filters.search}|${sortedBy}`}
    </div>
  );
};

const SetInContextFilter = ({ filter }) => {
  const { setInContextFilter } = useTopicsContext();
  useEffect(() => { setInContextFilter(filter); }, [filter]);
  return null;
};

const PostEditorState = () => {
  const { postEditorVisible } = usePostsContext();
  return <div data-testid="post-editor-visible">{String(postEditorVisible)}</div>;
};

function seedConfig(config = {}) {
  seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, {
    ...DEFAULT_CONFIG,
    enableInContext: true,
    provider: 'openedx',
    hasModerationPrivileges: true,
    onlyVerifiedUsersCanPost: true,
    ...config,
  });
}

function renderEmptyTopicComponent(topicId = 'sample-topic-id') {
  return renderWithProviders(
    <ResponsiveContext.Provider value={{ width: 1280 }}>
      <Routes>
        <Route path="/discussion/:category/:topicId" element={<><EmptyTopics /><PostEditorState /></>} />
      </Routes>
    </ResponsiveContext.Provider>,
    {
      queryClient,
      route: `/discussion/${category}/${topicId}`,
      discussionContext: { courseId, category },
    },
  );
}

function renderComponent() {
  const wrapper = renderWithProviders(
    <Routes>
      <Route path="/:courseId/topics/*" element={<><TopicsView /><LocationComponent /></>} />
      <Route path="/:courseId/category/:category" element={<><TopicPostsView /><LocationComponent /></>} />
    </Routes>,
    {
      queryClient,
      route: `/${courseId}/topics/`,
      discussionContext: { courseId, category },
    },
  );
  container = wrapper.container;
}

describe('InContext Topics View', () => {
  let nonCoursewareTopics;
  let coursewareTopics;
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
    seedConfig();
    Factory.resetAll();
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    lastLocation = undefined;
  });

  async function setupMockResponse() {
    axiosMock.onGet(`${topicsApiUrl}${courseId}`)
      .reply(200, (Factory.buildList('topic', 1, null, {
        topicPrefix: 'noncourseware-topic',
        enabledInContext: true,
        topicNamePrefix: 'general-topic',
        usageKey: '',
        courseware: false,
        discussionCount: 1,
        questionCount: 1,
      }).concat(Factory.buildList('section', 2, null, { topicPrefix: 'courseware' })))
        .concat(Factory.buildList('archived-topics', 2, null)));
    ({ nonCoursewareTopics, coursewareTopics } = await queryClient.fetchQuery(courseTopicsV3Query(courseId)));
  }

  it('A non-courseware topic should be clickable and should have a title', async () => {
    await setupMockResponse();
    renderComponent();

    const nonCourseware = nonCoursewareTopics[0];
    const nonCoursewareTopic = await screen.findByText(nonCourseware.name);

    await act(async () => {
      fireEvent.click(nonCoursewareTopic);
    });
    await waitFor(() => {
      expect(screen.queryByText(nonCourseware.name)).toBeInTheDocument();
      expect(lastLocation.pathname.endsWith(`/topics/${nonCourseware.id}`)).toBeTruthy();
    });
  });

  it('A non-courseware topic should be on the top of the list', async () => {
    await setupMockResponse();
    renderComponent();
    const topic = await container.querySelector('.discussion-topic');

    expect(within(topic).queryByText('general-topic-1')).toBeInTheDocument();
    expect(topic.nextSibling).toBe(container.querySelector('.divider'));
  });

  it('A non-Courseware topic should have 2 stats and should be hoverable', async () => {
    await setupMockResponse();
    renderComponent();

    const topic = await container.querySelector('.discussion-topic');
    const statsList = await topic.querySelectorAll('.icon-size');

    expect(statsList.length).toBe(2);
    await act(async () => { fireEvent.mouseOver(statsList[0]); });
    expect(screen.queryByText('1 Discussion')).toBeInTheDocument();
  });

  it('Section groups should be listed in the middle of the topics list.', async () => {
    await setupMockResponse();
    renderComponent();
    const [topicsList] = await screen.findAllByRole('list');
    const items = Array.from(topicsList.children);
    const sectionGroups = await screen.getAllByTestId('section-group');

    expect(sectionGroups.length).toBe(2);
    // course-wide topic, section 1, section 2, archived topics
    expect(items).toHaveLength(4);
    expect(within(items[0]).queryByText('general-topic-1')).toBeInTheDocument();
    expect(items[0].querySelector('.divider')).not.toBeNull();
    expect(items[1]).toBe(sectionGroups[0]);
    expect(items[2]).toBe(sectionGroups[1]);
    expect(items[1].querySelector('.divider')).not.toBeNull();
    expect(items[2].querySelector('.divider')).toBeNull();
    expect(items[3]).toContainElement(screen.getByTestId('archived-group'));
  });

  it('renders the topics as semantic lists of links', async () => {
    await setupMockResponse();
    renderComponent();
    const [topicsList, ...nestedLists] = await screen.findAllByRole('list');

    expect(topicsList.tagName).toBe('UL');
    Array.from(topicsList.children).forEach(item => expect(item.tagName).toBe('LI'));
    // one list of subsections per section, and one of archived topics
    expect(nestedLists).toHaveLength(3);
    nestedLists.forEach(list => expect(topicsList).toContainElement(list));
    // 1 course-wide topic + 2x2 subsections + 2 archived topics, plus the 3 groups
    expect(within(topicsList).getAllByRole('listitem')).toHaveLength(10);
    expect(screen.queryAllByRole('option')).toHaveLength(0);
  });

  it('moves the focus between topics and subsections with the arrow keys', async () => {
    await setupMockResponse();
    renderComponent();
    const subsections = await screen.findAllByTestId('subsection-group');
    // `container` is set by renderComponent(); the list has rendered once the subsections are found.
    const topic = container.querySelector('.discussion-topic');

    act(() => topic.focus());
    fireEvent.keyDown(topic, { key: 'ArrowDown' });
    expect(subsections[0]).toHaveFocus();

    fireEvent.keyDown(subsections[0], { key: 'ArrowDown' });
    expect(subsections[1]).toHaveFocus();

    fireEvent.keyDown(subsections[1], { key: 'ArrowDown' });
    expect(subsections[2]).toHaveFocus();

    fireEvent.keyDown(subsections[2], { key: 'ArrowUp' });
    expect(subsections[1]).toHaveFocus();
  });

  it('lists the topics that match the search', async () => {
    await setupMockResponse();
    renderWithProviders(
      <Routes>
        <Route
          path="/:courseId/topics/*"
          element={<><SetInContextFilter filter="general" /><TopicsView /></>}
        />
      </Routes>,
      { queryClient, route: `/${courseId}/topics/`, discussionContext: { courseId, category } },
    );
    const list = await screen.findByRole('list');

    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(within(list).getByText('general-topic-1')).toBeInTheDocument();
  });

  it('A section group should have only a title and required subsections.', async () => {
    await setupMockResponse();
    renderComponent();
    const sectionGroups = await screen.getAllByTestId('section-group');

    coursewareTopics.forEach(async (topic, index) => {
      await waitFor(async () => {
        const stats = await sectionGroups[index].querySelectorAll('.icon-size:not([data-testid="subsection-group"].icon-size)');
        const subsectionGroups = await within(sectionGroups[index]).getAllByTestId('subsection-group');

        expect(within(sectionGroups[index]).queryByText(topic.displayName)).toBeInTheDocument();
        expect(stats).toHaveLength(0);
        expect(subsectionGroups).toHaveLength(2);
      });
    });
  });

  it('The subsection should have a title name, be clickable, and have the stats', async () => {
    await setupMockResponse();
    renderComponent();
    const subsectionObject = coursewareTopics[0].children[0];
    const subSection = await container.querySelector(`[data-subsection-id=${subsectionObject.id}]`);
    const subSectionTitle = await within(subSection).findByText(subsectionObject.displayName);
    const statsList = await subSection.querySelectorAll('.icon-size');

    expect(subSectionTitle).toBeInTheDocument();
    expect(statsList).toHaveLength(2);
  });

  it('Subsection names should be clickable and redirected to the units lists', async () => {
    await setupMockResponse();
    renderComponent();

    const subsectionObject = coursewareTopics[0].children[0];
    const subSection = await container.querySelector(`[data-subsection-id=${subsectionObject.id}]`);

    await userEvent.click(subSection);
    await waitFor(async () => {
      const backButton = await screen.getByLabelText('Back to topics list');
      const topicsList = await screen.getByRole('list');
      const subSectionHeading = await screen.findByText(subsectionObject.displayName);
      const units = await topicsList.querySelectorAll('.discussion-topic');

      expect(backButton).toBeInTheDocument();
      expect(subSectionHeading).toBeInTheDocument();
      expect(units).toHaveLength(4);
      expect(lastLocation.pathname.endsWith(`/category/${subsectionObject.id}`)).toBeTruthy();
    });
  });

  it('The number of units should be matched with the actual unit length.', async () => {
    await setupMockResponse();
    renderComponent();

    const subSection = await container.querySelector(`[data-subsection-id=${coursewareTopics[0].children[0].id}]`);

    await userEvent.click(subSection);
    await waitFor(async () => {
      const units = await container.querySelectorAll('.discussion-topic');

      expect(units).toHaveLength(4);
    });
  });

  it('A unit should have a title and should be clickable', async () => {
    await setupMockResponse();
    renderComponent();

    const subSectionObject = coursewareTopics[0].children[0];
    const unitObject = subSectionObject.children[0];

    const subSection = await container.querySelector(`[data-subsection-id=${subSectionObject.id}]`);

    await userEvent.click(subSection);
    await waitFor(async () => {
      const unitElement = await screen.findByText(unitObject.name);
      const unitContainer = await container.querySelector(`[data-topic-id=${unitObject.id}]`);
      const statsList = await unitContainer.querySelectorAll('.icon-size');

      expect(unitElement).toBeInTheDocument();
      expect(statsList).toHaveLength(2);

      await act(async () => { fireEvent.click(unitContainer); });
      await waitFor(async () => {
        expect(lastLocation.pathname.endsWith(`/topics/${unitObject.id}`)).toBeTruthy();
      });
    });
  });

  it('clears the posts filters and sort order when they are active', async () => {
    await setupMockResponse();
    renderWithProviders(
      <PostsProvider initialState={{
        filters: { search: 'something', status: PostsStatusFilter.UNREAD },
        sortedBy: ThreadOrdering.BY_VOTE_COUNT,
      }}
      >
        <Routes>
          <Route path="/:courseId/topics/*" element={<><TopicsView /><PostsState /></>} />
        </Routes>
      </PostsProvider>,
      { queryClient, route: `/${courseId}/topics/`, discussionContext: { courseId } },
    );

    await waitFor(() => {
      expect(screen.getByTestId('posts-state')).toHaveTextContent(
        `false|${PostsStatusFilter.ALL}||${ThreadOrdering.BY_LAST_ACTIVITY}`,
      );
    });
  });

  it('should open the confirmation link dialogue box.', async () => {
    renderEmptyTopicComponent();

    const addPostButton = screen.getByRole('button', { name: /Add a post/i });
    await userEvent.click(addPostButton);

    const confirmationText = await screen.findByText(/send confirmation link/i);
    expect(confirmationText).toBeInTheDocument();
  });

  it('should show the post editor when email confirmation is not required and user clicks "Add a post"', async () => {
    seedConfig({ onlyVerifiedUsersCanPost: false });

    renderEmptyTopicComponent();
    expect(screen.getByTestId('post-editor-visible')).toHaveTextContent('false');

    const addPostButton = await screen.findByRole('button', { name: 'Add a post' });
    await userEvent.click(addPostButton);

    expect(screen.getByTestId('post-editor-visible')).toHaveTextContent('true');
    expect(screen.queryByText(/send confirmation link/i)).not.toBeInTheDocument();
  });
});
