import { getAuthenticatedHttpClient, initializeMockApp, mergeSiteConfig } from '@openedx/frontend-base';
import {
  act, configure, fireEvent, screen, waitFor, within,
} from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { Factory } from 'rosie';

import { getCourseMetadataApiUrl } from './components/NavigationBar/data/api';
import { getBlocksAPIURL } from './data/api';
import { getDiscussionsConfigUrl, getDiscussionsSettingsUrl } from './discussions/data/api';
import { getCourseTopicsApiUrl } from './discussions/in-context-topics/data/api';
import { getUserProfileApiUrl, learnerPostsApiUrl, learnersApiUrl } from './discussions/learners/data/api';
import { getCommentsApiUrl } from './discussions/post-comments/data/api';
import { getThreadsApiUrl } from './discussions/posts/data/api';
import { courseTopicsQuery, normaliseTopics } from './discussions/topics/data/apiHooks';
import { getDiscussionTourUrl } from './discussions/tours/data/api';
import { createTestQueryClient } from './tests/queryClient';
import { renderRoutes } from './tests/render';
import discussionsApp from './app';
import routes from './routes';

import './components/NavigationBar/data/__factories__';
import './discussions/in-context-topics/data/__factories__';
import './discussions/learners/data/__factories__';
import './discussions/post-comments/data/__factories__';
import './discussions/posts/data/__factories__';

/*
 * The real route array, mounted where the shell mounts it, walked in both modes.  Every step asserts on the resulting
 * pathname as well as on what renders, so a path built or matched without the mount path fails here.
 */

const courseId = 'course-v1:edX+DemoX+Demo_Course';
const main = `/discussions/${courseId}`;
const sidebar = `/discussions/sidebar/${courseId}`;
const threadId = 'thread-1';
const threadTitle = 'The first thread';
const topicId = 'noncourseware-topic-1';
// A subsection, from the v3 topics: the main app lists its units.
const sectionId = 'section-topic-1';
// A unit, from the course blocks: the sidebar lists its posts.
const unitId = 'unit-1';
const learner = 'learner-1';

let axiosMock: MockAdapter;

// The whole app loads here, lazy chunks and all: give it more than the default second.
configure({ asyncUtilTimeout: 5000 });

const mockBackend = () => {
  axiosMock = new MockAdapter(getAuthenticatedHttpClient());
  axiosMock.onGet(getDiscussionsConfigUrl(courseId)).reply(200, {
    provider: 'openedx',
    is_posting_enabled: true,
    is_email_verified: true,
    learners_tab_enabled: true,
  });
  axiosMock.onGet(getDiscussionsSettingsUrl(courseId)).reply(200, {});
  axiosMock.onGet(getCourseMetadataApiUrl(courseId))
    .reply(200, Factory.build('navigationBar', 1, { isEnrolled: true }));
  axiosMock.onGet(`${getCourseTopicsApiUrl()}${courseId}`).reply(200, [
    ...Factory.buildList('topic', 1, null, {
      topicPrefix: 'noncourseware-topic',
      enabledInContext: true,
      topicNamePrefix: 'general-topic',
      usageKey: '',
      courseware: false,
      discussionCount: 1,
      questionCount: 1,
    }),
    ...Factory.buildList('section', 1, null, { topicPrefix: 'courseware' }),
  ]);
  // Every list has the same two threads, the first of which is `threadId`, titled `threadTitle`.
  const threads = Factory.build('threadsResult', {}, { courseId, topicId, count: 2 });
  threads.results[0] = { ...threads.results[0], id: threadId, title: threadTitle };
  axiosMock.onGet(getThreadsApiUrl()).reply(200, threads);
  axiosMock.onGet(`${getThreadsApiUrl()}${threadId}/`).reply(200, threads.results[0]);
  axiosMock.onGet(getCommentsApiUrl()).reply(200, Factory.build('commentsResult', null, { count: 0 }));
  axiosMock.onGet(learnersApiUrl(courseId)).reply(200, Factory.build('learnersResult', {}, {
    count: 1, pageSize: 6, page: 1, courseId,
  }));
  axiosMock.onGet(new RegExp(`^${getUserProfileApiUrl()}`))
    .reply(200, Factory.build('learnersProfile', {}, { usernames: [learner] }).profiles);
  // A learner's posts, and my posts.
  axiosMock.onGet(learnerPostsApiUrl(courseId)).reply(200, threads);
  // One unit, with a discussion topic of its own: what the sidebar shows for a unit.
  axiosMock.onGet(getBlocksAPIURL()).reply(200, {
    root: 'course',
    blocks: {
      course: { id: 'course', type: 'course', children: ['chapter'] },
      chapter: {
        id: 'chapter', type: 'chapter', display_name: 'Chapter', children: ['sequential'],
      },
      sequential: {
        id: 'sequential', type: 'sequential', display_name: 'Sequential', children: [unitId],
      },
      [unitId]: {
        id: unitId, type: 'vertical', display_name: 'Unit', discussions_id: 'unit-topic',
      },
    },
  });
  axiosMock.onGet(getDiscussionTourUrl()).reply(200, []);
  // Anything else (cohorts) fails, which the app tolerates.
  axiosMock.onAny().reply(404);
};

const expectPath = async (router: ReturnType<typeof renderRoutes>['router'], pathname: string) => {
  await waitFor(() => expect(router.state.location.pathname).toBe(pathname));
};

// Find first, then click inside `act`: React does not commit while an `act` scope is open.
const click = async (element: Element) => {
  await act(async () => {
    fireEvent.click(element);
  });
};

const goBack = async (router: ReturnType<typeof renderRoutes>['router']) => {
  await act(async () => {
    await router.navigate(-1);
  });
};

describe('routes', () => {
  beforeEach(() => {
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
    // `initializeMockApp` resets the site config to the test one: put the real app back, as the shell would have it.
    mergeSiteConfig({ apps: [discussionsApp] });
    Factory.resetAll();
    mockBackend();
  });

  afterEach(() => {
    axiosMock.restore();
  });

  it.each([
    '/discussions',
    '/discussions/sidebar',
  ])('answers %s alone with a 404', async (path) => {
    const { router } = renderRoutes(routes, path);
    await waitFor(() => expect(router.state.errors).not.toBeNull());
    const [error] = Object.values(router.state.errors ?? {});
    expect((error as Response).status).toBe(404);
    expect(axiosMock.history.get).toEqual([]);
  });

  describe('the main app, at /discussions', () => {
    it('lists the posts, opens one, goes back and opens the editor', async () => {
      const { router, container } = renderRoutes(routes, `${main}/posts`);

      const postLink = await screen.findByText(threadTitle);
      // The navigation bar is there, and no close button: the main mode.
      expect(screen.getByRole('link', { name: 'All posts' })).toHaveAttribute('href', `${main}/posts`);
      expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();

      await click(postLink);
      await expectPath(router, `${main}/posts/${threadId}`);
      expect(await screen.findByTestId(`post-${threadId}`)).toBeInTheDocument();

      await goBack(router);
      await expectPath(router, `${main}/posts`);

      await click((await screen.findAllByRole('button', { name: 'Add a post' }))[0]);
      await waitFor(() => expect(container.querySelector('.post-form')).toBeInTheDocument());
      expect(router.state.location.pathname).toBe(`${main}/posts`);
    });

    it('edits a post from its actions menu', async () => {
      const { router, container } = renderRoutes(routes, `${main}/posts/${threadId}`);
      const post = await screen.findByTestId(`post-${threadId}`);

      await click(within(post).getByRole('button', { name: 'Actions menu' }));
      await click(await screen.findByRole('button', { name: 'Edit' }));
      await expectPath(router, `${main}/posts/${threadId}/edit`);
      await waitFor(() => expect(container.querySelector('.post-form')).toBeInTheDocument());
    });

    it('goes to my posts from the navigation bar', async () => {
      const { router } = renderRoutes(routes, `${main}/posts`);
      await click(await screen.findByRole('link', { name: 'My posts' }));
      await expectPath(router, `${main}/my-posts`);
      expect(await screen.findByText(threadTitle)).toBeInTheDocument();
    });

    it('shows a topic and goes back to all topics', async () => {
      const { router } = renderRoutes(routes, `${main}/topics/${topicId}`);
      expect(await screen.findByText(threadTitle)).toBeInTheDocument();
      await click(await screen.findByRole('button', { name: 'Back to topics list' }));
      await expectPath(router, `${main}/topics`);
    });

    it('shows a category and opens one of its units', async () => {
      const { router, container } = renderRoutes(routes, `${main}/category/${sectionId}`);
      await waitFor(() => expect(container.querySelector('.discussion-topic')).toBeInTheDocument());
      const unit = container.querySelector('.discussion-topic') as HTMLElement;
      await click(unit);
      await expectPath(router, `${main}/topics/${unit.dataset.topicId}`);
    });

    it('lists the learners, opens a learner\'s posts and goes back', async () => {
      const { router } = renderRoutes(routes, `${main}/learners`);
      await click(await screen.findByText('Learner-1'));
      await expectPath(router, `${main}/learners/${learner}/posts`);
      expect(await screen.findByText(/Activity for/i)).toBeInTheDocument();

      await click(screen.getByRole('button', { name: 'Back' }));
      await expectPath(router, `${main}/learners`);
    });

    it('ignores a leftover ?inContextSidebar', async () => {
      const { router } = renderRoutes(routes, `${main}/posts?inContextSidebar`);
      expect(await screen.findByRole('link', { name: 'All posts' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
      expect(router.state.location.pathname).toBe(`${main}/posts`);
    });
  });

  describe('the sidebar, at /discussions/sidebar', () => {
    it('renders in sidebar mode: a close button, no navigation bar, no tour', async () => {
      renderRoutes(routes, `${sidebar}/category/${unitId}`);
      expect(await screen.findByRole('button', { name: 'Close' })).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'All posts' })).not.toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('lists a unit\'s posts, opens one, goes back and opens the editor', async () => {
      const { router, container } = renderRoutes(routes, `${sidebar}/category/${unitId}`);

      await click(await screen.findByText(threadTitle));
      await expectPath(router, `${sidebar}/category/${unitId}/posts/${threadId}`);
      expect(await screen.findByTestId(`post-${threadId}`)).toBeInTheDocument();

      await goBack(router);
      await expectPath(router, `${sidebar}/category/${unitId}`);

      await click((await screen.findAllByRole('button', { name: 'Add a post' }))[0]);
      await waitFor(() => expect(container.querySelector('.post-form')).toBeInTheDocument());
      expect(router.state.location.pathname).toBe(`${sidebar}/category/${unitId}`);
    });

    it.each([
      ['all posts', 'posts'],
      ['my posts', 'my-posts'],
      ['a topic', `topics/${topicId}`],
    ])('lists %s', async (_name, path) => {
      const { router } = renderRoutes(routes, `${sidebar}/${path}`);
      expect(await screen.findByText(threadTitle)).toBeInTheDocument();
      expect(router.state.location.pathname).toBe(`${sidebar}/${path}`);
    });

    it('opens a post from a topic and edits it', async () => {
      const { router, container } = renderRoutes(routes, `${sidebar}/topics/${topicId}`);
      await click(await screen.findByText(threadTitle));
      await expectPath(router, `${sidebar}/topics/${topicId}/posts/${threadId}`);
      const post = await screen.findByTestId(`post-${threadId}`);

      await click(within(post).getByRole('button', { name: 'Actions menu' }));
      await click(await screen.findByRole('button', { name: 'Edit' }));
      await expectPath(router, `${sidebar}/topics/${topicId}/posts/${threadId}/edit`);
      await waitFor(() => expect(container.querySelector('.post-form')).toBeInTheDocument());
    });

    it('lists the learners and opens a learner\'s posts', async () => {
      const { router } = renderRoutes(routes, `${sidebar}/learners`);
      await click(await screen.findByText('Learner-1'));
      await expectPath(router, `${sidebar}/learners/${learner}/posts`);
      expect(await screen.findByText(/Activity for/i)).toBeInTheDocument();
    });
  });

  // A v1 topic for the post, so its "Related to" link shows: the app only fetches these outside the sidebar.
  const renderPost = (path: string, basename?: string) => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(courseTopicsQuery(courseId).queryKey, normaliseTopics({
      coursewareTopics: [],
      nonCoursewareTopics: [{ id: topicId, name: 'General', threadCounts: { discussion: 1, question: 0 } }],
    }));
    return renderRoutes(routes, path, { queryClient, basename });
  };

  describe('links to the app itself', () => {
    beforeEach(() => {
      Object.assign(navigator, { clipboard: { writeText: jest.fn() } });
    });

    it.each([
      ['main app', `${main}/posts/${threadId}`],
      ['sidebar', `${sidebar}/topics/${topicId}/posts/${threadId}`],
    ])('point at the main app from the %s', async (_name, path) => {
      renderPost(path);
      const post = await screen.findByTestId(`post-${threadId}`);

      expect(within(post).getByRole('link', { name: 'General' }))
        .toHaveAttribute('href', `http://localhost/discussions/${courseId}/topics/${topicId}`);

      await click(within(post).getByRole('button', { name: 'Actions menu' }));
      await click(await screen.findByRole('button', { name: 'Copy link' }));
      expect(navigator.clipboard.writeText)
        .toHaveBeenCalledWith(`http://localhost/discussions/${courseId}/posts/${threadId}`);
    });
  });

  describe('under a site basename', () => {
    const basename = '/site';

    beforeEach(() => {
      Object.assign(navigator, { clipboard: { writeText: jest.fn() } });
    });

    it('lists the posts, opens one and goes back', async () => {
      const { router } = renderRoutes(routes, `${basename}${main}/posts`, { basename });

      const postLink = await screen.findByText(threadTitle);
      expect(screen.getByRole('link', { name: 'All posts' })).toHaveAttribute('href', `${basename}${main}/posts`);

      await click(postLink);
      await expectPath(router, `${basename}${main}/posts/${threadId}`);
      expect(await screen.findByTestId(`post-${threadId}`)).toBeInTheDocument();

      await goBack(router);
      await expectPath(router, `${basename}${main}/posts`);

      await click(await screen.findByRole('link', { name: 'My posts' }));
      await expectPath(router, `${basename}${main}/my-posts`);
      expect(await screen.findByText(threadTitle)).toBeInTheDocument();
    });

    it.each([
      ['main app', `${main}/posts/${threadId}`],
      ['sidebar', `${sidebar}/topics/${topicId}/posts/${threadId}`],
    ])('links to the main app from the %s with the basename once', async (_name, path) => {
      renderPost(`${basename}${path}`, basename);
      const post = await screen.findByTestId(`post-${threadId}`);

      expect(within(post).getByRole('link', { name: 'General' }))
        .toHaveAttribute('href', `http://localhost${basename}/discussions/${courseId}/topics/${topicId}`);

      await click(within(post).getByRole('button', { name: 'Actions menu' }));
      await click(await screen.findByRole('button', { name: 'Copy link' }));
      expect(navigator.clipboard.writeText)
        .toHaveBeenCalledWith(`http://localhost${basename}/discussions/${courseId}/posts/${threadId}`);
    });
  });
});
