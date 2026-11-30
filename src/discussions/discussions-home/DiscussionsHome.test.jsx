import {
  fireEvent, screen, waitFor,
} from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { act } from 'react-dom/test-utils';
import { Context as ResponsiveContext } from 'react-responsive';
import { Factory } from 'rosie';

import { initializeMockApp } from '@edx/frontend-platform';
import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';

import { getCourseMetadataApiUrl } from '../../components/NavigationBar/data/api';
import { courseMetadataQuery } from '../../components/NavigationBar/data/apiHooks';
import { getApiBaseUrl } from '../../data/constants';
import { createTestQueryClient } from '../../tests/queryClient';
import { renderWithProviders } from '../../tests/render';
import { getCourseConfigApiUrl, getDiscussionsConfigUrl } from '../data/api';
import { courseConfigQuery } from '../data/apiHooks';
import { getCourseTopicsApiUrl } from '../in-context-topics/data/api';
import { courseTopicsV3Query } from '../in-context-topics/data/apiHooks';
import navigationBarMessages from '../navigation/navigation-bar/messages';
import { getThreadsApiUrl } from '../posts/data/api';
import { courseTopicsQuery } from '../topics/data/apiHooks';
import DiscussionsHome from './DiscussionsHome';

import '../../components/NavigationBar/data/__factories__/navigationBar.factory';
import '../in-context-topics/data/__factories__/inContextTopics.factory';
import '../posts/data/__factories__/threads.factory';
import '../topics/data/__factories__/topics.factory';

const courseConfigApiUrl = getCourseConfigApiUrl();
let axiosMock;
let queryClient;
const courseId = 'course-v1:edX+DemoX+Demo_Course';
let container;

function renderComponent(location = `/${courseId}/`) {
  const wrapper = renderWithProviders(
    <ResponsiveContext.Provider value={{ width: 1280 }}>
      <DiscussionsHome />
    </ResponsiveContext.Provider>,
    { queryClient, route: location },
  );
  container = wrapper.container;
}

// Load (or reload) the course metadata.
async function fetchCourseMetadata() {
  await queryClient.fetchQuery({ ...courseMetadataQuery(courseId), staleTime: 0 });
}

describe('DiscussionsHome', () => {
  beforeEach(async () => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username: 'abc123',
        administrator: true,
        roles: [],
      },
    });
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    queryClient = createTestQueryClient();
    axiosMock.onGet(`${getCourseMetadataApiUrl(courseId)}`).reply(200, (Factory.build('navigationBar', 1, { isEnrolled: true })));
    await fetchCourseMetadata();
  });

  async function setUpV1TopicsMockResponse() {
    axiosMock
      .onGet(`${getApiBaseUrl()}/api/discussion/v1/course_topics/${courseId}`)
      .reply(200, {
        courseware_topics: Factory.buildList('category', 2),
        non_courseware_topics: Factory.buildList('topic', 3, {}, { topicPrefix: 'ncw' }),
      });
    await queryClient.fetchQuery(courseTopicsQuery(courseId));
  }

  test('clicking "All Topics" button renders topics view', async () => {
    renderComponent();

    const allTopicsButton = await screen.findByText(navigationBarMessages.allTopics.defaultMessage);
    fireEvent.click(allTopicsButton);

    await screen.findByTestId('topics-view');
  });

  test('full view should hide close button', async () => {
    renderComponent(`/${courseId}/topics`);
    await screen.findByText(navigationBarMessages.allTopics.defaultMessage);
    expect(screen.queryByRole('button', { name: 'Close' }))
      .not
      .toBeInTheDocument();
  });

  test('in-context view should show close button', async () => {
    axiosMock.onGet(`${courseConfigApiUrl}${courseId}/`).reply(200, { provider: 'openedx' });
    await queryClient.fetchQuery(courseConfigQuery(courseId));
    renderComponent(`/${courseId}/topics?inContextSidebar`);

    expect(screen.queryByText(navigationBarMessages.allTopics.defaultMessage))
      .not
      .toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Close' }))
      .toBeInTheDocument();
  });

  test('the close button should post a message', async () => {
    axiosMock.onGet(`${courseConfigApiUrl}${courseId}/`).reply(200, { provider: 'openedx' });
    await queryClient.fetchQuery(courseConfigQuery(courseId));
    const { parent } = window;
    delete window.parent;
    window.parent = { ...window, postMessage: jest.fn() };
    renderComponent(`/${courseId}/topics?inContextSidebar`);

    const closeButton = screen.queryByRole('button', { name: 'Close' });

    await act(async () => {
      fireEvent.click(closeButton);
    });

    await waitFor(() => expect(window.parent.postMessage).toHaveBeenCalled());
    window.parent = parent;
  });

  test('header, course navigation bar and footer are only visible in Discussions MFE', async () => {
    renderComponent();
    waitFor(() => expect(screen.queryByRole('banner')).toBeInTheDocument());
    expect(document.getElementById('courseTabsNavigation')).toBeInTheDocument();
    expect(screen.queryByRole('contentinfo')).toBeInTheDocument();
  });

  it.each([
    { searchByEndPoint: 'category/unit-1' },
    { searchByEndPoint: 'topics/topic-1' },
  ])('should display add a post message for inContext empty topics %s', async ({ searchByEndPoint }) => {
    axiosMock.onGet(getDiscussionsConfigUrl(courseId)).reply(200, {
      enableInContext: true, provider: 'openedx', hasModerationPrivileges: true,
    });
    await queryClient.fetchQuery(courseConfigQuery(courseId));
    await renderComponent(`/${courseId}/${searchByEndPoint}`);

    // The empty page's button, and the actions bar's: config is loaded and the user is a moderator.
    expect(await screen.findAllByText('Add a post')).toHaveLength(2);
  });

  it.each([
    { searchByEndPoint: 'category/section-topic-1', result: 'Add a post' },
    { searchByEndPoint: 'topics/topic-1', result: 'No post selected' },
  ])(`should display No post selected message on posts pages when user has yet to select a post to display
  for incontext topics %s`, async ({ searchByEndPoint, result }) => {
    axiosMock.onGet(getDiscussionsConfigUrl(courseId)).reply(200, {
      enableInContext: true, provider: 'openedx', hasModerationPrivileges: true,
    });
    await queryClient.fetchQuery(courseConfigQuery(courseId));
    axiosMock.onGet(getThreadsApiUrl())
      .reply(() => {
        const threadAttrs = { previewBody: 'thread preview body' };
        return [200, Factory.build('threadsResult', {}, {
          topicId: 'noncourseware-topic-1',
          threadAttrs,
          count: 3,
        })];
      });
    await renderComponent(`/${courseId}/${searchByEndPoint}`);

    // "Add a post" also shows in the actions bar.
    await screen.findAllByText(result);
  });

  it.each([
    { searchByEndPoint: 'category/section-topic-1' },
    { searchByEndPoint: 'topics' },
  ])(
    'should display No Topic selected message on inContext topic pages when user has yet to select a topic %s',
    async ({ searchByEndPoint }) => {
      axiosMock.onGet(getDiscussionsConfigUrl(courseId)).reply(200, {
        enableInContext: true, provider: 'openedx', hasModerationPrivileges: true,
      });
      await queryClient.fetchQuery(courseConfigQuery(courseId));
      axiosMock.onGet(`${getCourseTopicsApiUrl()}${courseId}`)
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
      await queryClient.fetchQuery(courseTopicsV3Query(courseId));
      await renderComponent(`/${courseId}/${searchByEndPoint}`);

      await screen.findByText('No topic selected');
    },
  );

  it('should display empty page message for empty learners list', async () => {
    axiosMock.onGet(getDiscussionsConfigUrl(courseId)).reply(200, {});
    await queryClient.fetchQuery(courseConfigQuery(courseId));
    await renderComponent(`/${courseId}/learners`);

    await screen.findByText('Nothing here yet');
  });

  it('should display post editor form when click on add a post button for posts', async () => {
    axiosMock.onGet(getDiscussionsConfigUrl(courseId)).reply(200, {
      enableInContext: true, provider: 'openedx', hasModerationPrivileges: true, isEmailVerified: true,
    });
    await queryClient.fetchQuery(courseConfigQuery(courseId));
    await renderComponent(`/${courseId}/my-posts`);

    // The empty page's button. The actions bar has one too.
    const addPost = (await screen.findAllByText('Add a post')).at(-1);

    await act(async () => {
      fireEvent.click(addPost);
    });

    await waitFor(() => expect(container.querySelector('.post-form')).toBeInTheDocument());
  });

  it('should display post editor form when click on add a post button in legacy topics view', async () => {
    axiosMock.onGet(getDiscussionsConfigUrl(courseId)).reply(200, {
      enable_in_context: false, hasModerationPrivileges: true, isEmailVerified: true, provider: 'legacy',
    });
    await queryClient.fetchQuery(courseConfigQuery(courseId));
    await renderComponent(`/${courseId}/topics`);

    await screen.findByText('Nothing here yet');

    await act(async () => {
      fireEvent.click((await screen.findAllByText('Add a post'))[0]);
    });

    await waitFor(() => expect(container.querySelector('.post-form')).toBeInTheDocument());
  });

  it('should display Add a post button for legacy topics view', async () => {
    await renderComponent(`/${courseId}/topics/topic-1`);

    await screen.findByText('Add a post');
  });

  it('should display No post selected for legacy topics view', async () => {
    await setUpV1TopicsMockResponse();
    await renderComponent(`/${courseId}/topics/category-1-topic-1`);

    await screen.findByText('No post selected');
  });

  it('should display No topic selected for legacy topics view', async () => {
    await setUpV1TopicsMockResponse();
    await renderComponent(`/${courseId}/topics`);

    await screen.findByText('No topic selected');
  });

  it('should display navigation tabs', async () => {
    renderComponent(`/${courseId}/topics`);

    await screen.findByText('Discussion');
  });

  it('should display content unavailable message when the user is not enrolled in the course.', async () => {
    axiosMock.onGet(`${getCourseMetadataApiUrl(courseId)}`).reply(200, (Factory.build('navigationBar', 1, { isEnrolled: false })));
    await fetchCourseMetadata();

    renderComponent();

    await screen.findByText('Content unavailable');
  });

  it('should redirect to dashboard when the user clicks on the Enroll button.', async () => {
    const replaceMock = jest.fn();
    delete window.location;
    window.location = { replace: replaceMock };

    axiosMock.onGet(`${getCourseMetadataApiUrl(courseId)}`).reply(200, (Factory.build('navigationBar', 1, { isEnrolled: false })));
    await fetchCourseMetadata();

    renderComponent();

    const enrollButton = await screen.findByText('Enroll');

    await act(async () => {
      fireEvent.click(enrollButton);
    });

    await waitFor(() => {
      expect(window.location.replace).toHaveBeenCalledWith(expect.stringContaining('about'));
    });
  });
});
