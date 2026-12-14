import { useState } from 'react';

import {
  getAuthenticatedHttpClient, getLoggingService, getSiteConfig, initializeMockApp, mergeSiteConfig,
} from '@openedx/frontend-base';
import {
  act, configure, fireEvent, screen, waitFor, within,
} from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { useParams } from 'react-router-dom';
import { Factory } from 'rosie';

import discussionsApp from '@src/app';
import { getCourseMetadataApiUrl } from '@src/components/NavigationBar/data/api';
import { discussionsSidebarWidgetId } from '@src/constants';
import { getBlocksAPIURL } from '@src/data/api';
import { getDiscussionsConfigUrl, getDiscussionsSettingsUrl } from '@src/discussions/data/api';
import { getCourseTopicsApiUrl } from '@src/discussions/in-context-topics/data/api';
import { getCommentsApiUrl } from '@src/discussions/post-comments/data/api';
import { getThreadsApiUrl } from '@src/discussions/posts/data/api';
import { getDiscussionTourUrl } from '@src/discussions/tours/data/api';
import { MockSidebarProvider } from '@src/tests/learning';
import { renderRoutes } from '@src/tests/render';
import { LazyDiscussionsSidebar, LazyDiscussionsTrigger } from './app';
import { useDiscussionsSidebarAvailable } from './data';

import '@src/components/NavigationBar/data/__factories__';
import '@src/discussions/in-context-topics/data/__factories__';
import '@src/discussions/post-comments/data/__factories__';
import '@src/discussions/posts/data/__factories__';

/*
 * The widget, in a stand-in for Learning's courseware page: a route like Learning's, an availability check called
 * while the page renders, and, while the widget is available, a trigger and the panel while it is open.  The page's
 * router must never move while the learner moves around the panel.
 */

// The app's home, which a test can make crash.
let mockCrash = false;
jest.mock('@src/discussions', () => {
  const actual = jest.requireActual('@src/discussions');
  const { createElement } = jest.requireActual('react');
  return {
    ...actual,
    DiscussionsHome: (props: object) => {
      if (mockCrash) {
        throw new Error('The app crashed');
      }
      return createElement(actual.DiscussionsHome, props);
    },
  };
});

const courseId = 'course-v1:edX+DemoX+Demo_Course';
const threadId = 'thread-1';
const threadTitle = 'The first thread';
const newThreadId = 'new-thread';
const learningPath = (unitId: string) => `/learning/course/${courseId}/sequential/${unitId}`;
const triggerName = 'Show discussions tray';
const discussionTab = { tabs: [{ tabId: 'discussion', title: 'Discussion', url: '' }] };

let axiosMock: MockAdapter;
let shouldDisplayFullScreen = false;

// The whole app loads here, lazy chunks and all: give it more than the default second.
configure({ asyncUtilTimeout: 5000 });

// `isAvailable` is the availability check Learning calls: the widget's own, unless a site replaced it.
const LearningPage = ({ isAvailable: useIsAvailable = useDiscussionsSidebarAvailable }: {
  isAvailable?: typeof useDiscussionsSidebarAvailable;
}) => {
  const { unitId = '' } = useParams();
  const [currentSidebar, setCurrentSidebar] = useState<string | null>(null);
  const isAvailable = useIsAvailable({ courseId, unitId, course: discussionTab });
  const toggleSidebar = (sidebarId: string | null) => {
    setCurrentSidebar((current) => (current === sidebarId ? null : sidebarId));
  };

  return (
    <MockSidebarProvider value={{ toggleSidebar, currentSidebar, shouldDisplayFullScreen }}>
      <div data-testid="available">{String(isAvailable)}</div>
      {isAvailable && <LazyDiscussionsTrigger />}
      {isAvailable && currentSidebar === discussionsSidebarWidgetId && (
        <LazyDiscussionsSidebar courseId={courseId} sequenceId="sequential" unitId={unitId} />
      )}
    </MockSidebarProvider>
  );
};

const learningRoutes = [{ path: '/learning/course/:courseId/:sequenceId/:unitId', element: <LearningPage /> }];

const mockBackend = () => {
  axiosMock = new MockAdapter(getAuthenticatedHttpClient());
  const { lmsBaseUrl } = getSiteConfig();
  // What the availability check reads: two units whose topics are enabled in context, one that is not.
  axiosMock.onGet(`${lmsBaseUrl}/api/discussion/v1/courses/${courseId}`).reply(200, { provider: 'openedx' });
  axiosMock.onGet(`${lmsBaseUrl}/api/discussion/v2/course_topics/${courseId}`).reply(200, [
    { id: 'unit-1-topic', usage_key: 'unit-1', enabled_in_context: true },
    { id: 'unit-2-topic', usage_key: 'unit-2', enabled_in_context: true },
    { id: 'unit-3-topic', usage_key: 'unit-3', enabled_in_context: false },
  ]);
  // What the app reads.
  axiosMock.onGet(getDiscussionsConfigUrl(courseId)).reply(200, {
    provider: 'openedx',
    is_posting_enabled: true,
    is_email_verified: true,
    learners_tab_enabled: true,
  });
  axiosMock.onGet(getDiscussionsSettingsUrl(courseId)).reply(200, {});
  axiosMock.onGet(getCourseMetadataApiUrl(courseId))
    .reply(200, Factory.build('navigationBar', 1, { isEnrolled: true }));
  axiosMock.onGet(`${getCourseTopicsApiUrl()}${courseId}`).reply(200, []);
  const threads = Factory.build('threadsResult', {}, { courseId, topicId: 'unit-1-topic', count: 2 });
  threads.results[0] = { ...threads.results[0], id: threadId, title: threadTitle };
  axiosMock.onGet(getThreadsApiUrl()).reply(200, threads);
  axiosMock.onGet(`${getThreadsApiUrl()}${threadId}/`).reply(200, threads.results[0]);
  axiosMock.onGet(getCommentsApiUrl()).reply(200, Factory.build('commentsResult', null, { count: 0 }));
  axiosMock.onGet(getBlocksAPIURL()).reply(200, {
    root: 'course',
    blocks: {
      course: { id: 'course', type: 'course', children: ['chapter'] },
      chapter: {
        id: 'chapter', type: 'chapter', display_name: 'Chapter', children: ['sequential'],
      },
      sequential: {
        id: 'sequential', type: 'sequential', display_name: 'Sequential', children: ['unit-1', 'unit-2'],
      },
      'unit-1': {
        id: 'unit-1', type: 'vertical', display_name: 'Unit 1', discussions_id: 'unit-1-topic',
      },
      'unit-2': {
        id: 'unit-2', type: 'vertical', display_name: 'Unit 2', discussions_id: 'unit-2-topic',
      },
    },
  });
  axiosMock.onGet(getDiscussionTourUrl()).reply(200, []);
  // A new post, in the unit's topic.
  const newThread = Factory.build('thread', {
    id: newThreadId, topic_id: 'unit-1-topic', title: 'A new post', course_id: courseId,
  });
  axiosMock.onPost(getThreadsApiUrl()).reply(200, newThread);
  axiosMock.onGet(`${getThreadsApiUrl()}${newThreadId}/`).reply(200, newThread);
  // Anything else (cohorts) fails, which the app tolerates.
  axiosMock.onAny().reply(404);
};

// Find first, then click inside `act`: React does not commit while an `act` scope is open.
const click = async (element: Element) => {
  await act(async () => {
    fireEvent.click(element);
  });
};

const renderPage = (unitId = 'unit-1') => renderRoutes(learningRoutes, learningPath(unitId));

const openPanel = async () => {
  await click(await screen.findByRole('button', { name: triggerName }));
  return screen.findByRole('region', { name: 'Discussions' });
};

describe('the discussions sidebar widget', () => {
  beforeEach(() => {
    mockCrash = false;
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username: 'abc123',
        name: 'abc123',
        email: 'abc123@example.com',
        administrator: true,
        roles: [],
      },
    });
    mergeSiteConfig({ apps: [discussionsApp] });
    Factory.resetAll();
    shouldDisplayFullScreen = false;
    mockBackend();
  });

  afterEach(() => {
    axiosMock.restore();
  });

  describe('the trigger', () => {
    it('shows on a unit whose topic is enabled in context, and opens the panel', async () => {
      renderPage();
      expect(await openPanel()).toBeInTheDocument();
    });

    it('does not show on a unit whose topic is not enabled in context', async () => {
      renderPage('unit-3');
      await waitFor(() => expect(axiosMock.history.get).toHaveLength(2));
      expect(screen.getByTestId('available')).toHaveTextContent('false');
      expect(screen.queryByRole('button', { name: triggerName })).not.toBeInTheDocument();
    });
  });

  it('leaves availability to Learning: with a site\'s own check, it shows where that says, and asks for no topics', async () => {
    const { lmsBaseUrl } = getSiteConfig();
    const alwaysAvailable = () => true;
    renderRoutes(
      [{
        path: '/learning/course/:courseId/:sequenceId/:unitId',
        element: <LearningPage isAvailable={alwaysAvailable} />,
      }],
      // The unit whose topic is not enabled in context.
      learningPath('unit-3'),
    );

    const panel = await openPanel();
    expect(await within(panel).findByRole('button', { name: 'Close' })).toBeInTheDocument();
    const urls = axiosMock.history.get.map(({ url }) => url);
    expect(urls).not.toContain(`${lmsBaseUrl}/api/discussion/v1/courses/${courseId}`);
    expect(urls).not.toContain(`${lmsBaseUrl}/api/discussion/v2/course_topics/${courseId}`);
  });

  it('renders no panel without a unit', async () => {
    const { container } = renderRoutes(
      [{ path: '/learning', element: <LazyDiscussionsSidebar courseId={courseId} unitId={null} /> }],
      '/learning',
    );
    await act(async () => {
      await import('./DiscussionsSidebar');
    });
    expect(container).toBeEmptyDOMElement();
  });

  it('renders the app in sidebar mode: a close button, no navigation bar, no tour and no landmark of its own', async () => {
    const { container } = renderPage();
    const panel = await openPanel();

    expect(await within(panel).findByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(await within(panel).findByText(threadTitle)).toBeInTheDocument();
    expect(within(panel).queryByRole('link', { name: 'All posts' })).not.toBeInTheDocument();
    // The tour is the only thing that asks for the learner's tours, and it is not in the sidebar.
    expect(axiosMock.history.get.map(({ url }) => url)).not.toContain(getDiscussionTourUrl());
    expect(screen.queryByRole('main')).not.toBeInTheDocument();
    expect(panel).toHaveClass('ml-4');

    const root = container.querySelector('.discussions-app') as HTMLElement;
    expect(root).toHaveClass('small');
    expect(root.parentElement).toHaveClass('discussions-container', 'discussions-sidebar-scroll');
    expect(root.parentElement?.parentElement).toHaveClass('discussions-sidebar-viewport');
  });

  it('takes no margin when Learning shows it full screen', async () => {
    shouldDisplayFullScreen = true;
    renderPage();
    expect(await openPanel()).not.toHaveClass('ml-4');
  });

  it('goes from the list to a post, to its editor and back to the list, and the page\'s URL never moves', async () => {
    const { router, container } = renderPage();
    const page = learningPath('unit-1');
    const panel = await openPanel();

    // The post's link points at the same place in the main app.
    const postLink = (await within(panel).findByText(threadTitle)).closest('a') as HTMLElement;
    expect(postLink).toHaveAttribute(
      'href',
      `http://localhost/discussions/${courseId}/category/unit-1/posts/${threadId}`,
    );

    await click(postLink);
    const post = await screen.findByTestId(`post-${threadId}`);
    expect(router.state.location.pathname).toBe(page);

    await click(within(post).getByRole('button', { name: 'Actions menu' }));
    await click(await screen.findByRole('button', { name: 'Edit' }));
    await waitFor(() => expect(container.querySelector('.post-form')).toBeInTheDocument());
    expect(router.state.location.pathname).toBe(page);

    await click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(container.querySelector('.post-form')).not.toBeInTheDocument());
    expect(await screen.findByTestId(`post-${threadId}`)).toBeInTheDocument();

    await click(await screen.findByRole('button', { name: 'Back to list' }));
    await waitFor(() => expect(screen.queryByTestId(`post-${threadId}`)).not.toBeInTheDocument());
    expect(await within(panel).findByText(threadTitle)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(page);
    expect(router.state.historyAction).toBe('POP');
  });

  it('adds a post: the editor opens in the panel, and the panel moves to the new post, with the page\'s URL still', async () => {
    const { router, container } = renderPage();
    const page = learningPath('unit-1');
    const panel = await openPanel();

    await click((await within(panel).findAllByRole('button', { name: 'Add a post' }))[0]);
    await waitFor(() => expect(panel.querySelector('.post-form')).toBeInTheDocument());
    expect(router.state.location.pathname).toBe(page);

    await act(async () => {
      fireEvent.change(within(panel).getByTestId('post-title-input'), { target: { value: 'A new post' } });
      fireEvent.change(within(panel).getByTestId('tinymce-editor'), { target: { value: 'Its body' } });
    });
    await click(within(panel).getByRole('button', { name: 'Submit' }));

    await waitFor(() => expect(axiosMock.history.post).toHaveLength(1));
    expect(JSON.parse(axiosMock.history.post[0].data)).toMatchObject({
      course_id: courseId,
      topic_id: 'unit-1-topic',
      title: 'A new post',
      raw_body: 'Its body',
      enable_in_context_sidebar: true,
    });
    expect(await within(panel).findByTestId(`post-${newThreadId}`)).toBeInTheDocument();
    expect(container.querySelector('.post-form')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(page);
    expect(router.state.historyAction).toBe('POP');
  });

  it('keeps a crash to the panel: a message and a close button there, the error logged, Learning\'s page up', async () => {
    // React reports the error it caught on the console.
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    mockCrash = true;
    renderPage();
    const panel = await openPanel();

    expect(await within(panel).findByRole('alert')).toHaveTextContent(
      'Discussions could not be shown. Reload the page to try again.',
    );
    expect(screen.getByRole('button', { name: triggerName })).toBeInTheDocument();
    expect(screen.getByTestId('available')).toHaveTextContent('true');
    expect(getLoggingService().logError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'The app crashed' }),
      expect.objectContaining({ stack: expect.any(String) }),
    );

    // The app's close button went with the app: the message has one of its own.
    await click(within(panel).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('region', { name: 'Discussions' })).not.toBeInTheDocument();
    consoleError.mockRestore();
  });

  it('starts over on a new unit', async () => {
    const { router } = renderPage();
    const panel = await openPanel();
    await click(await within(panel).findByText(threadTitle));
    expect(await screen.findByTestId(`post-${threadId}`)).toBeInTheDocument();

    await act(async () => {
      await router.navigate(learningPath('unit-2'));
    });

    const newPanel = await screen.findByRole('region', { name: 'Discussions' });
    expect(await within(newPanel).findByText(threadTitle)).toBeInTheDocument();
    expect(screen.queryByTestId(`post-${threadId}`)).not.toBeInTheDocument();
    expect((within(newPanel).getByText(threadTitle).closest('a') as HTMLElement).getAttribute('href'))
      .toBe(`http://localhost/discussions/${courseId}/category/unit-2/posts/${threadId}`);
  });

  it('closes the sidebar from its close button', async () => {
    renderPage();
    const panel = await openPanel();
    await click(await within(panel).findByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('region', { name: 'Discussions' })).not.toBeInTheDocument();
  });

  describe('lays the app out for the width of the panel, not the window\'s', () => {
    const { ResizeObserver } = global;

    // Reports `width` for whatever it observes, as soon as it observes it.
    const observeWidth = (width: number) => {
      global.ResizeObserver = jest.fn((callback: ResizeObserverCallback) => ({
        observe: () => callback([{ contentRect: { width } } as ResizeObserverEntry], {} as ResizeObserver),
        unobserve: jest.fn(),
        disconnect: jest.fn(),
      })) as unknown as typeof ResizeObserver;
    };

    afterEach(() => {
      global.ResizeObserver = ResizeObserver;
    });

    it.each([
      ['a narrow panel', 600, 'w-100'],
      ['a wide panel', 1500, 'sidebar-XL-width'],
    ])('%s', async (_name, width, expectedClass) => {
      observeWidth(width);
      renderPage();
      const panel = await openPanel();
      await within(panel).findByText(threadTitle);
      // The window is 1024px wide, which alone would give the desktop layout.
      const list = within(panel).getByTestId('sidebar');
      expect(list).toHaveClass(expectedClass);
      expect(list).not.toHaveClass('sidebar-desktop-width');
    });
  });
});
