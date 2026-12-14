import React, { useMemo } from 'react';
import PropTypes from 'prop-types';

import {
  act, fireEvent, screen, waitFor, within,
} from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { useGoogleReCaptcha } from 'react-google-recaptcha-v3';
import {
  Route, Routes, useLocation,
} from 'react-router-dom';
import { Factory } from 'rosie';

import {
  camelCaseObject, getAuthenticatedHttpClient, initializeMockApp, mergeAppConfig,
} from '@openedx/frontend-base';

import { appId } from '@src/constants';
import { getCourseMetadataApiUrl } from '@src/components/NavigationBar/data/api';
import { courseMetadataQuery } from '@src/components/NavigationBar/data/apiHooks';
import { getApiBaseUrl, Routes as ROUTES, ThreadType } from '@src/data/constants';
import { createTestQueryClient, seedQueryData } from '@src/tests/queryClient';
import { renderWithProviders } from '@src/tests/render';
import { getCohortsApiUrl } from '@src/discussions/cohorts/data/api';
import { courseCohortsQuery } from '@src/discussions/cohorts/data/apiHooks';
import DiscussionContext from '@src/discussions/common/context';
import { courseConfigQuery, DEFAULT_CONFIG } from '@src/discussions/data/apiHooks';
import { getThreadsApiUrl } from '@src/discussions/posts/data/api';
import { threadListQuery, threadQuery } from '@src/discussions/posts/data/apiHooks';
import { courseTopicsQuery } from '@src/discussions/topics/data/apiHooks';
import { useToursContext } from '@src/discussions/tours/data/ToursContext';
import { getCommentsApiUrl } from './data/api';
import PostCommentsView from './PostCommentsView';

import '@src/discussions/posts/data/__factories__';
import './data/__factories__';
import '@src/discussions/topics/data/__factories__';
import '@src/discussions/cohorts/data/__factories__';
import '@src/components/NavigationBar/data/__factories__';

const commentsApiUrl = getCommentsApiUrl();
const threadsApiUrl = getThreadsApiUrl();
const discussionPostId = 'thread-1';
const questionPostId = 'thread-2';
const closedPostId = 'thread-2';
const courseId = 'course-v1:edX+TestX+Test_Course';
const topicsApiUrl = `${getApiBaseUrl()}/api/discussion/v1/course_topics/${courseId}`;
const configQueryKey = courseConfigQuery(courseId).queryKey;
let queryClient;
let axiosMock;
let testLocation;
let container;
let rerender;

jest.mock('react-google-recaptcha-v3', () => ({
  useGoogleReCaptcha: jest.fn(),
  // eslint-disable-next-line react/prop-types
  GoogleReCaptchaProvider: ({ children }) => <div>{children}</div>,
}));

async function mockAxiosReturnPagedComments(threadId, threadType = ThreadType.DISCUSSION, page = 1, count = 2) {
  axiosMock.onGet(commentsApiUrl).reply(200, Factory.build('commentsResult', { can_delete: true }, {
    threadId,
    threadType,
    pageSize: 1,
    count,
    childCount: page === 1 ? 2 : 0,
  }));
}

// The responses to `comment-1`, one per page. `Comment` fetches them when it mounts.
function mockAxiosReturnPagedCommentsResponses({ pageSize = 1, count = 2 } = {}) {
  const parentId = 'comment-1';
  const commentsResponsesApiUrl = `${commentsApiUrl}${parentId}/`;
  const paramsTemplate = {
    page: undefined,
    page_size: undefined,
    requested_fields: 'profile_image',
    reverse_order: true,
  };

  [1, 2].forEach((page) => {
    axiosMock.onGet(commentsResponsesApiUrl, { params: { ...paramsTemplate, page } }).reply(
      200,
      Factory.build('commentsResult', null, {
        threadId: discussionPostId,
        parentId,
        endorsed: false,
        page,
        pageSize,
        count,
      }),
    );
  });
}

async function getThreadAPIResponse(attr = null) {
  const thread = Factory.build('thread', attr);
  axiosMock.onGet(`${threadsApiUrl}${thread.id}/`).reply(200, thread);
  await queryClient.fetchQuery(threadQuery(thread.id, courseId));
}

// Seed the course config, merged over what is already cached.
function seedCourseConfig(config) {
  seedQueryData(queryClient, configQueryKey, {
    ...DEFAULT_CONFIG,
    ...queryClient.getQueryData(configQueryKey),
    ...config,
  });
}

async function setupCourseConfig(
  isEmailVerified = true,
  onlyVerifiedUsersCanPost = false,
  hasModerationPrivileges = true,
  contentCreationRateLimited = false,
) {
  seedCourseConfig({
    hasModerationPrivileges,
    isPostingEnabled: true,
    editReasons: [
      { code: 'reason-1', label: 'reason 1' },
      { code: 'reason-2', label: 'reason 2' },
    ],
    postCloseReasons: [
      { code: 'reason-1', label: 'reason 1' },
      { code: 'reason-2', label: 'reason 2' },
    ],
    isEmailVerified,
    onlyVerifiedUsersCanPost,
    contentCreationRateLimited,
  });
}

const LocationComponent = () => {
  testLocation = useLocation();
  return null;
};

const ResponseSortTourStatus = () => {
  const { enabledByName } = useToursContext();
  return <div data-testid="response-sort-tour">{String(enabledByName.response_sort)}</div>;
};

const TestView = ({
  postId, isClosed, page, showView,
}) => {
  const discussionContext = useMemo(() => ({
    courseId, postId, page, isClosed, topicId: 'topic-id',
  }), [postId, page, isClosed]);

  return (
    <DiscussionContext.Provider value={discussionContext}>
      {showView && (
        <Routes>
          {ROUTES.COMMENTS.PATH.map(route => (
            <Route key={route} path={route} element={<PostCommentsView />} />
          ))}
        </Routes>
      )}
      <LocationComponent />
      <ResponseSortTourStatus />
    </DiscussionContext.Provider>
  );
};

TestView.propTypes = {
  postId: PropTypes.string.isRequired,
  isClosed: PropTypes.bool,
  page: PropTypes.string,
  showView: PropTypes.bool,
};

TestView.defaultProps = {
  isClosed: false,
  page: 'posts',
  showView: true,
};

function renderComponent(postId, isClosed = false, page = 'posts', path = `/${courseId}/posts/${postId}`) {
  const wrapper = renderWithProviders(
    <TestView postId={postId} isClosed={isClosed} page={page} />,
    { queryClient, route: path },
  );
  container = wrapper.container;
  rerender = (props) => wrapper.rerender(<TestView isClosed={isClosed} page={page} {...props} />);
}

const initializeApp = () => {
  initializeMockApp({
    authenticatedUser: {
      userId: 3,
      username: 'abc123',
      administrator: true,
      roles: [],
    },
  });
};

afterEach(() => {
  mergeAppConfig(appId, { ENABLE_PROFILE_IMAGE: false });
});

describe('PostView', () => {
  beforeEach(async () => {
    initializeApp();
    queryClient = createTestQueryClient();
    Factory.resetAll();
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    useGoogleReCaptcha.mockReturnValue({ executeRecaptcha: jest.fn(() => Promise.resolve('mock-token')) });

    axiosMock.onGet(topicsApiUrl)
      .reply(200, {
        non_courseware_topics: Factory.buildList('topic', 1, {}, { topicPrefix: 'non-courseware-' }),
        courseware_topics: Factory.buildList('category', 1, {}, { name: 'courseware' }),
      });
    await queryClient.fetchQuery(courseTopicsQuery(courseId));
  });

  it('should show Topic Info for non-courseware topics', async () => {
    await getThreadAPIResponse({ id: 'thread-1', topic_id: 'non-courseware-topic-1' });
    renderComponent(discussionPostId);
    expect(await screen.findByText('Related to')).toBeInTheDocument();
    expect(await screen.findByText('non-courseware-topic 1')).toBeInTheDocument();
  });

  it('should show Topic Info for courseware topics with category', async () => {
    await getThreadAPIResponse({ id: 'thread-2', topic_id: 'courseware-topic-2' });

    renderComponent('thread-2');
    expect(await screen.findByText('Related to')).toBeInTheDocument();
    expect(await screen.findByText('category-1 / courseware-topic 2')).toBeInTheDocument();
  });

  it('fetches a thread that is in no list, showing the spinner first', async () => {
    const thread = Factory.build('thread', { id: 'thread-9' });
    axiosMock.onGet(`${threadsApiUrl}thread-9/`).reply(200, thread);

    renderComponent('thread-9');

    expect(screen.getByTestId('spinner')).toBeInTheDocument();
    expect(screen.queryByText('Thread not found', { exact: true })).not.toBeInTheDocument();
    expect(await screen.findByTestId('post-thread-9')).toBeInTheDocument();
    expect(axiosMock.history.get.filter(request => request.url === `${threadsApiUrl}thread-9/`)).toHaveLength(1);
  });

  it('marks an unread thread as read when it is opened', async () => {
    await getThreadAPIResponse({ id: 'thread-1', read: false });
    axiosMock.onPatch(`${threadsApiUrl}thread-1/`).reply(200, Factory.build('thread', { id: 'thread-1', read: true }));

    renderComponent(discussionPostId);

    await waitFor(() => expect(axiosMock.history.patch).toHaveLength(1));
    expect(JSON.parse(axiosMock.history.patch[0].data)).toEqual({ read: true });
    expect(queryClient.getQueryData(threadQuery('thread-1', courseId).queryKey).read).toBe(true);
  });

  it('marks an unread thread as read when it loads after the view opens', async () => {
    axiosMock.onGet(`${threadsApiUrl}thread-9/`).reply(200, Factory.build('thread', { id: 'thread-9', read: false }));
    axiosMock.onPatch(`${threadsApiUrl}thread-9/`).reply(200, Factory.build('thread', { id: 'thread-9', read: true }));

    renderComponent('thread-9');

    await waitFor(() => expect(axiosMock.history.patch).toHaveLength(1));
    expect(JSON.parse(axiosMock.history.patch[0].data)).toEqual({ read: true });
    expect(queryClient.getQueryData(threadQuery('thread-9', courseId).queryKey).read).toBe(true);
  });

  it('does not mark a thread that was already read', async () => {
    await getThreadAPIResponse({ id: 'thread-1', read: true });

    renderComponent(discussionPostId);

    expect(await screen.findByTestId('post-thread-1')).toBeInTheDocument();
    expect(axiosMock.history.patch).toHaveLength(0);
  });
});

describe('ThreadView', () => {
  beforeEach(async () => {
    initializeApp();
    queryClient = createTestQueryClient();
    Factory.resetAll();
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    useGoogleReCaptcha.mockReturnValue({ executeRecaptcha: jest.fn(() => Promise.resolve('mock-token')) });
    axiosMock.onGet(`${getCourseMetadataApiUrl(courseId)}`).reply(200, (Factory.build('navigationBar', 1, { isEnrolled: true })));
    axiosMock.onGet(threadsApiUrl).reply(200, Factory.build('threadsResult'));
    axiosMock.onGet(getCohortsApiUrl(courseId)).reply(200, Factory.buildList('cohort', 3));
    axiosMock.onPatch(new RegExp(`${commentsApiUrl}*`)).reply(({ url, data }) => {
      const commentId = url.match(/comments\/(?<id>[a-z1-9-]+)\//).groups.id;
      const { rawBody } = camelCaseObject(JSON.parse(data));
      return [200, Factory.build('comment', {
        id: commentId,
        rendered_body: rawBody,
        raw_body: rawBody,
        endorsed: false,
      })];
    });
    axiosMock.onPost(commentsApiUrl).reply(({ data }) => {
      const { rawBody, threadId } = camelCaseObject(JSON.parse(data));
      return [200, Factory.build('comment', {
        rendered_body: rawBody,
        raw_body: rawBody,
        thread_id: threadId,
        endorsed: false,
      })];
    });
    window.HTMLElement.prototype.scrollIntoView = jest.fn();

    await queryClient.fetchQuery(courseMetadataQuery(courseId));
    seedCourseConfig({
      isPostingEnabled: true,
      captchaSettings: {
        enabled: true,
        siteKey: 'test-key',
      },
    });
    await queryClient.fetchQuery(courseCohortsQuery(courseId));
    await mockAxiosReturnPagedComments(discussionPostId);
    // A thread list: opening one of its threads makes no request for it.
    await queryClient.fetchInfiniteQuery(threadListQuery(courseId, { endpoint: 'threads', filters: {} }));
    mockAxiosReturnPagedCommentsResponses();
  });

  afterEach(() => {
    axiosMock.reset();
  });

  describe('for all post types', () => {
    function assertLastUpdateData(data) {
      expect(JSON.parse(axiosMock.history.patch[axiosMock.history.patch.length - 1].data)).toMatchObject(data);
    }

    it('should not allow posting a reply on a closed post', async () => {
      axiosMock.reset();
      await mockAxiosReturnPagedComments(closedPostId, ThreadType.QUESTION);
      renderComponent(closedPostId, true);
      const comments = await screen.findAllByTestId('comment-comment-4');
      const hoverCard = within(comments[0]).getByTestId('hover-card-comment-4');

      expect(within(hoverCard).getByRole('button', { name: /Add comment/i })).toBeDisabled();
    });

    it('should display post content', async () => {
      renderComponent(discussionPostId);
      const post = await screen.findByTestId('post-thread-1');

      expect(within(post).queryByTestId(discussionPostId)).toBeInTheDocument();
    });

    it('should display comment content', async () => {
      renderComponent(discussionPostId);
      const comment = await screen.findByTestId('comment-comment-1');

      expect(within(comment).queryByTestId('comment-1')).toBeInTheDocument();
    });

    it('should not show post footer', async () => {
      Factory.resetAll();
      await getThreadAPIResponse({
        vote_count: 0, following: false, closed: false, group_id: null,
      });
      renderComponent(discussionPostId);
      await screen.findByTestId('post-thread-1');

      expect(screen.queryByTestId('post-footer')).not.toBeInTheDocument();
    });

    it('should show post footer', async () => {
      Factory.resetAll();
      await getThreadAPIResponse({
        vote_count: 4, following: true, closed: false, group_id: null,
      });
      renderComponent(discussionPostId);
      await screen.findByTestId('post-thread-1');

      expect(screen.queryByTestId('post-footer')).toBeInTheDocument();
    });

    it('opens a thread from a list without requesting it', async () => {
      renderComponent(discussionPostId);
      await screen.findByTestId('post-thread-1');

      expect(axiosMock.history.get.filter(request => request.url === `${threadsApiUrl}thread-1/`)).toHaveLength(0);
    });

    it('should show and hide the editor', async () => {
      await setupCourseConfig();
      const mockExecuteRecaptchaNew = jest.fn(() => Promise.resolve('mock-token'));
      useGoogleReCaptcha.mockReturnValue({ executeRecaptcha: mockExecuteRecaptchaNew });
      renderComponent(discussionPostId);

      const post = await screen.findByTestId('post-thread-1');
      const hoverCard = within(post).getByTestId('hover-card-thread-1');
      const addResponseButton = within(hoverCard).getByRole('button', { name: /Add response/i });

      await act(async () => { fireEvent.click(addResponseButton); });
      expect(screen.queryByTestId('tinymce-editor')).toBeInTheDocument();

      await act(async () => { fireEvent.click(screen.getByRole('button', { name: /cancel/i })); });
      expect(screen.queryByTestId('tinymce-editor')).not.toBeInTheDocument();
    });

    it('should open the confirmation link dialogue box by clicking on add comment button.', async () => {
      await setupCourseConfig(false, true);
      renderComponent(discussionPostId);

      const comment = await screen.findByTestId('comment-comment-1');
      const hoverCard = within(comment).getByTestId('hover-card-comment-1');
      await act(async () => { fireEvent.click(within(hoverCard).getByRole('button', { name: /Add comment/i })); });

      expect(screen.queryByText('Send confirmation link')).toBeInTheDocument();
    });

    it('should open the confirmation link dialogue box by clicking on add response.', async () => {
      await setupCourseConfig(false, true);
      renderComponent(discussionPostId);

      const post = await screen.findByTestId('post-thread-1');
      const hoverCard = within(post).getByTestId('hover-card-thread-1');
      const addResponseButton = within(hoverCard).getByRole('button', { name: /Add response/i });
      await act(async () => { fireEvent.click(addResponseButton); });

      expect(screen.queryByText('Send confirmation link')).toBeInTheDocument();
    });

    it('should allow posting a comment with CAPTCHA', async () => {
      await setupCourseConfig(true, false, false);
      const mockExecuteRecaptcha = jest.fn(() => Promise.resolve('mock-token'));
      useGoogleReCaptcha.mockReturnValue({ executeRecaptcha: mockExecuteRecaptcha });

      renderComponent(discussionPostId);

      const comment = await screen.findByTestId('comment-comment-1');
      const hoverCard = within(comment).getByTestId('hover-card-comment-1');

      await act(async () => { fireEvent.click(within(hoverCard).getByRole('button', { name: /Add comment/i })); });

      await act(async () => { fireEvent.click(screen.getByText(/submit/i)); });
      await act(async () => { fireEvent.change(screen.getByTestId('tinymce-editor'), { target: { value: 'New comment with CAPTCHA' } }); });
      await act(async () => { fireEvent.click(screen.getByText(/submit/i)); });

      await waitFor(() => {
        expect(axiosMock.history.post).toHaveLength(1);
        expect(JSON.parse(axiosMock.history.post[0].data)).toMatchObject({
          captcha_token: 'mock-token',
          enable_in_context_sidebar: false,
          parent_id: 'comment-1',
          raw_body: 'New comment with CAPTCHA',
          thread_id: 'thread-1',
        });
      });
    });

    it('should show captcha error if executeRecaptcha returns null token', async () => {
      await setupCourseConfig(true, false, false);

      const mockExecuteRecaptcha = jest.fn().mockResolvedValue(null);
      useGoogleReCaptcha.mockReturnValue({ executeRecaptcha: mockExecuteRecaptcha });

      renderComponent(discussionPostId);

      const comment = await screen.findByTestId('comment-comment-1');
      const hoverCard = within(comment).getByTestId('hover-card-comment-1');
      await act(async () => { fireEvent.click(within(hoverCard).getByRole('button', { name: /Add comment/i })); });
      await act(async () => { fireEvent.change(screen.getByTestId('tinymce-editor'), { target: { value: 'New comment with CAPTCHA' } }); });
      await act(async () => { fireEvent.click(screen.getByText(/submit/i)); });

      expect(screen.getByText('CAPTCHA verification failed.')).toBeInTheDocument();
      expect(axiosMock.history.post).toHaveLength(0);
    });

    it('should show captcha error if executeRecaptcha throws', async () => {
      await setupCourseConfig(true, false, false);

      const mockExecuteRecaptcha = jest.fn().mockRejectedValue(new Error('recaptcha failed'));
      useGoogleReCaptcha.mockReturnValue({ executeRecaptcha: mockExecuteRecaptcha });

      renderComponent(discussionPostId);

      const comment = await screen.findByTestId('comment-comment-1');
      const hoverCard = within(comment).getByTestId('hover-card-comment-1');
      await act(async () => { fireEvent.click(within(hoverCard).getByRole('button', { name: /Add comment/i })); });
      await act(async () => { fireEvent.change(screen.getByTestId('tinymce-editor'), { target: { value: 'New comment with CAPTCHA' } }); });
      await act(async () => { fireEvent.click(screen.getByText(/submit/i)); });

      expect(screen.getByText('CAPTCHA verification failed.')).toBeInTheDocument();
      expect(axiosMock.history.post).toHaveLength(0);
    });

    it('should show an error and not post if the CAPTCHA script has not loaded', async () => {
      await setupCourseConfig(true, false, false);

      // What useGoogleReCaptcha returns when the script is blocked and never loads.
      useGoogleReCaptcha.mockReturnValue({ executeRecaptcha: undefined });

      renderComponent(discussionPostId);

      const comment = await screen.findByTestId('comment-comment-1');
      const hoverCard = within(comment).getByTestId('hover-card-comment-1');
      await act(async () => { fireEvent.click(within(hoverCard).getByRole('button', { name: /Add comment/i })); });
      await act(async () => { fireEvent.change(screen.getByTestId('tinymce-editor'), { target: { value: 'New comment with CAPTCHA' } }); });
      await act(async () => { fireEvent.click(screen.getByText(/submit/i)); });

      expect(screen.getByText(
        'CAPTCHA could not be loaded. Check your connection, reload the page and try again.',
      )).toBeInTheDocument();
      expect(axiosMock.history.post).toHaveLength(0);
      expect(screen.getByTestId('tinymce-editor')).toHaveValue('New comment with CAPTCHA');
    });

    it('should allow posting a comment', async () => {
      await setupCourseConfig();
      renderComponent(discussionPostId);

      const post = await screen.findByTestId('post-thread-1');
      const hoverCard = within(post).getByTestId('hover-card-thread-1');
      const addResponseButton = within(hoverCard).getByRole('button', { name: /Add response/i });
      await act(async () => { fireEvent.click(addResponseButton); });
      await act(async () => { fireEvent.change(screen.getByTestId('tinymce-editor'), { target: { value: 'testing123' } }); });
      await act(async () => { fireEvent.click(screen.getByText(/submit/i)); });

      // The new response is added to the list, and the editor closes.
      expect(await screen.findByText('testing123')).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByTestId('tinymce-editor')).not.toBeInTheDocument());
      expect(screen.queryByTestId('comment-1')).toBeInTheDocument();
    });

    it('keeps the editor and its content, and shows an error, when posting a response fails', async () => {
      await setupCourseConfig();
      axiosMock.onPost(commentsApiUrl).reply(500);
      renderComponent(discussionPostId);

      const post = await screen.findByTestId('post-thread-1');
      const hoverCard = within(post).getByTestId('hover-card-thread-1');
      await act(async () => { fireEvent.click(within(hoverCard).getByRole('button', { name: /Add response/i })); });
      await act(async () => { fireEvent.change(screen.getByTestId('tinymce-editor'), { target: { value: 'Not lost' } }); });
      await act(async () => { fireEvent.click(screen.getByText(/submit/i)); });

      await waitFor(() => expect(axiosMock.history.post).toHaveLength(1));
      await waitFor(() => expect(screen.getByRole('button', { name: /submit/i })).not.toBeDisabled());
      expect(screen.getByTestId('tinymce-editor')).toHaveValue('Not lost');
      expect(await screen.findByText('Submission failed. Please try again.')).toBeInTheDocument();
    });

    it('should not allow posting a response on a closed post', async () => {
      renderComponent(closedPostId);
      const post = await screen.findByTestId('post-thread-2');
      const hoverCard = within(post).getByTestId('hover-card-thread-2');

      expect(within(hoverCard).getByRole('button', { name: /Add response/i })).toBeDisabled();
    });

    it('should allow posting a comment', async () => {
      await setupCourseConfig();
      renderComponent(discussionPostId);

      const comment = await screen.findByTestId('comment-comment-1');
      const hoverCard = within(comment).getByTestId('hover-card-comment-1');
      await act(async () => { fireEvent.click(within(hoverCard).getByRole('button', { name: /Add comment/i })); });
      await act(async () => { fireEvent.change(screen.getByTestId('tinymce-editor'), { target: { value: 'testing123' } }); });
      await act(async () => { fireEvent.click(screen.getByText(/submit/i)); });

      await waitFor(async () => expect(await screen.findByTestId('reply-comment-2')).toBeInTheDocument());
    });

    it('shows the first reply to a response that had none, in either sort order', async () => {
      await setupCourseConfig();
      axiosMock.onGet(commentsApiUrl).reply(200, Factory.build('commentsResult', null, {
        threadId: discussionPostId, pageSize: 1, count: 1, childCount: 0,
      }));
      axiosMock.onPost(commentsApiUrl).reply(({ data }) => {
        const { rawBody, threadId, parentId } = camelCaseObject(JSON.parse(data));
        return [200, Factory.build('comment', {
          id: 'first-reply', rendered_body: rawBody, raw_body: rawBody, thread_id: threadId, parent_id: parentId,
        })];
      });
      renderComponent(discussionPostId);

      const comment = await screen.findByTestId('comment-comment-4');
      const hoverCard = within(comment).getByTestId('hover-card-comment-4');
      await act(async () => { fireEvent.click(within(hoverCard).getByRole('button', { name: /Add comment/i })); });
      await act(async () => { fireEvent.change(screen.getByTestId('tinymce-editor'), { target: { value: 'First reply' } }); });
      await act(async () => { fireEvent.click(screen.getByText(/submit/i)); });

      expect(await screen.findByTestId('reply-first-reply')).toBeInTheDocument();
      expect(axiosMock.history.get.filter(request => request.url === `${commentsApiUrl}comment-4/`)).toHaveLength(0);

      await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Newest first/i })); });
      const dropdown = await screen.findByTestId('comment-sort-dropdown-modal-popup');
      await act(async () => { fireEvent.click(within(dropdown).getByRole('button', { name: /Oldest first/i })); });

      expect(await screen.findByTestId('reply-first-reply')).toBeInTheDocument();
    });

    it('should allow editing an existing comment', async () => {
      renderComponent(discussionPostId);

      const comment = await screen.findByTestId('comment-comment-1');
      const hoverCard = within(comment).getByTestId('hover-card-comment-1');
      await act(async () => { fireEvent.click(within(hoverCard).getByRole('button', { name: /actions menu/i })); });
      await act(async () => { fireEvent.click(screen.getByRole('button', { name: /edit/i })); });
      await act(async () => { fireEvent.change(screen.getByTestId('tinymce-editor'), { target: { value: 'testing123' } }); });
      await act(async () => { fireEvent.click(screen.getByRole('button', { name: /submit/i })); });

      expect(await screen.findByText('testing123')).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByTestId('tinymce-editor')).not.toBeInTheDocument());
      expect(screen.getByTestId('comment-comment-1')).toBeInTheDocument();
    });

    it('should show reason codes when closing a post', async () => {
      await setupCourseConfig();
      renderComponent(discussionPostId);

      const post = await screen.findByTestId('post-thread-1');
      const hoverCard = within(post).getByTestId('hover-card-thread-1');
      await act(async () => {
        fireEvent.click(
          within(hoverCard).getByRole('button', { name: /actions menu/i }),
        );
      });
      expect(screen.queryByRole('dialog', { name: /close post/i })).not.toBeInTheDocument();
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /close/i }));
      });
      expect(screen.queryByRole('dialog', { name: /close post/i })).toBeInTheDocument();
      expect(screen.queryByRole('combobox', { name: /reason/i })).toBeInTheDocument();
      expect(screen.getAllByRole('option', { name: /reason \d/i })).toHaveLength(2);
      await act(async () => {
        fireEvent.change(screen.queryByRole('combobox', { name: /reason/i }), { target: { value: 'reason-1' } });
      });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /close post/i }));
      });

      expect(screen.queryByRole('dialog', { name: /close post/i })).not.toBeInTheDocument();
      assertLastUpdateData({ closed: true, close_reason_code: 'reason-1' });
    });

    it('should show reason codes when editing an existing comment', async () => {
      setupCourseConfig();
      renderComponent(discussionPostId);
      const comment = await screen.findByTestId('comment-comment-1');
      const hoverCard = within(comment).getByTestId('hover-card-comment-1');
      await act(async () => {
        fireEvent.click(
          within(hoverCard).getByRole('button', { name: /actions menu/i }),
        );
      });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /edit/i }));
      });
      expect(screen.queryByRole('combobox', { name: /reason for editing/i })).toBeInTheDocument();
      expect(screen.getAllByRole('option', { name: /reason \d/i })).toHaveLength(2);
      await act(async () => {
        fireEvent.change(
          screen.queryByRole('combobox', { name: /reason for editing/i }),
          { target: { value: null } },
        );
      });
      await act(async () => {
        fireEvent.change(screen.queryByRole('combobox', { name: /reason for editing/i }), { target: { value: 'reason-1' } });
      });
      await act(async () => {
        fireEvent.change(screen.getByTestId('tinymce-editor'), { target: { value: 'testing123' } });
      });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /submit/i }));
      });
      await waitFor(() => assertLastUpdateData({ edit_reason_code: 'reason-1' }));
    });

    it('should reopen the post', async () => {
      await setupCourseConfig();
      renderComponent(closedPostId);

      const post = await screen.findByTestId('post-thread-2');
      const hoverCard = within(post).getByTestId('hover-card-thread-2');
      await act(async () => {
        fireEvent.click(
          within(hoverCard).getByRole('button', { name: /actions menu/i }),
        );
      });
      expect(screen.queryByRole('dialog', { name: /close post/i })).not.toBeInTheDocument();
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /reopen/i }));
      });
      expect(screen.queryByRole('dialog', { name: /close post/i })).not.toBeInTheDocument();
      assertLastUpdateData({ closed: false });
    });

    it('should show the editor if the post is edited', async () => {
      await setupCourseConfig(false);
      renderComponent(discussionPostId);

      const post = await screen.findByTestId('post-thread-1');
      const hoverCard = within(post).getByTestId('hover-card-thread-1');
      await act(async () => {
        fireEvent.click(
          within(hoverCard).getByRole('button', { name: /actions menu/i }),
        );
      });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /edit/i }));
      });
      expect(testLocation.pathname).toBe(`/${courseId}/posts/${discussionPostId}/edit`);
    });

    it('should show the editor if the post is edited on topics page', async () => {
      await setupCourseConfig(false);
      renderComponent(
        discussionPostId,
        false,
        'topics',
        `/${courseId}/topics/topic-id/posts/${discussionPostId}`,
      );

      const post = await screen.findByTestId('post-thread-1');
      const hoverCard = within(post).getByTestId('hover-card-thread-1');
      await act(async () => {
        fireEvent.click(
          within(hoverCard).getByRole('button', { name: /actions menu/i }),
        );
      });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /edit/i }));
      });
      expect(testLocation.pathname).toBe(`/${courseId}/topics/topic-id/posts/${discussionPostId}/edit`);
    });

    it('should allow pinning the post', async () => {
      renderComponent(discussionPostId);
      const post = await screen.findByTestId('post-thread-1');
      const hoverCard = within(post).getByTestId('hover-card-thread-1');
      await act(async () => {
        fireEvent.click(
          within(hoverCard).getByRole('button', { name: /actions menu/i }),
        );
      });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /pin/i }));
      });
      assertLastUpdateData({ pinned: false });
    });

    it('should allow copying a link to the post', async () => {
      renderComponent(discussionPostId);
      const post = await screen.findByTestId('post-thread-1');
      const hoverCard = within(post).getByTestId('hover-card-thread-1');
      Object.assign(navigator, { clipboard: { writeText: jest.fn() } });
      await act(async () => {
        fireEvent.click(within(hoverCard).getByRole('button', { name: /actions menu/i }));
      });
      await act(async () => {
        fireEvent.click(within(hoverCard).getByRole('button', { name: /copy link/i }));
      });
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(`http://localhost/${courseId}/posts/${discussionPostId}`);
    });

    it('should allow reporting the post', async () => {
      renderComponent(discussionPostId);
      const post = await screen.findByTestId('post-thread-1');
      const hoverCard = within(post).getByTestId('hover-card-thread-1');
      await act(async () => {
        fireEvent.click(
          within(hoverCard).getByRole('button', { name: /actions menu/i }),
        );
      });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /report/i }));
      });
      expect(screen.queryByRole('dialog', { name: /Report \w+/i, exact: false })).toBeInTheDocument();
      await act(async () => {
        fireEvent.click(screen.queryByRole('button', { name: /Confirm/i }));
      });
      expect(screen.queryByRole('dialog', { name: /Report \w+/i, exact: false })).not.toBeInTheDocument();
      assertLastUpdateData({ abuse_flagged: true });
    });

    it('handles liking a post', async () => {
      renderComponent(discussionPostId);

      const post = await screen.findByTestId('post-thread-1');
      const hoverCard = within(post).getByTestId('hover-card-thread-1');
      await act(async () => {
        fireEvent.click(
          within(hoverCard).getByRole('button', { name: /like/i }),
        );
      });
      // The first update marks the thread as read.
      await waitFor(() => expect(axiosMock.history.patch).toHaveLength(2));
      expect(JSON.parse(axiosMock.history.patch[1].data)).toMatchObject({ voted: true });
    });

    it('handles liking a comment', async () => {
      renderComponent(discussionPostId);

      const comment = await screen.findByTestId('comment-comment-1');
      const hoverCard = within(comment).getByTestId('hover-card-comment-1');
      await act(async () => {
        fireEvent.click(
          within(hoverCard).getByRole('button', { name: /like/i }),
        );
      });
      await waitFor(() => expect(axiosMock.history.patch).toHaveLength(2));
      expect(JSON.parse(axiosMock.history.patch[1].data)).toMatchObject({ voted: true });
    });

    it('handles endorsing comments', async () => {
      renderComponent(discussionPostId);
      // Wait for the content to load
      const comment = await screen.findByTestId('comment-comment-1');
      const hoverCard = within(comment).getByTestId('hover-card-comment-1');

      const endorseButton = await waitFor(() => within(hoverCard).getByRole('button', { name: /Endorse/i }));

      await act(async () => {
        fireEvent.click(endorseButton);
      });
      await waitFor(() => expect(axiosMock.history.patch).toHaveLength(2));
      expect(JSON.parse(axiosMock.history.patch[1].data)).toMatchObject({ endorsed: true });
      // Then the thread is refetched, so the post knows it has an endorsed response.
      await waitFor(() => expect(
        axiosMock.history.get.filter(request => request.url === `${threadsApiUrl}thread-1/`),
      ).toHaveLength(1));
    });

    it('handles endorsing replies, without refetching the thread', async () => {
      renderComponent(discussionPostId);
      const reply = await screen.findByTestId('reply-comment-2');

      await act(async () => {
        fireEvent.click(within(reply).getByRole('button', { name: /actions menu/i }));
      });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Endorse/i }));
      });

      await waitFor(() => expect(axiosMock.history.patch).toHaveLength(2));
      expect(axiosMock.history.patch[1].url).toBe(`${commentsApiUrl}comment-2/`);
      expect(JSON.parse(axiosMock.history.patch[1].data)).toMatchObject({ endorsed: true });
      expect(axiosMock.history.get.filter(request => request.url === `${threadsApiUrl}thread-1/`)).toHaveLength(0);
    });

    it('handles reporting comments', async () => {
      renderComponent(discussionPostId);
      // Wait for the content to load
      const comment = await screen.findByTestId('comment-comment-1');
      const hoverCard = within(comment).getByTestId('hover-card-comment-1');
      await act(async () => {
        fireEvent.click(
          within(hoverCard).getByRole('button', { name: /actions menu/i }),
        );
      });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Report/i }));
      });
      expect(screen.queryByRole('dialog', { name: /Report \w+/i, exact: false })).toBeInTheDocument();
      await act(async () => {
        fireEvent.click(screen.queryByRole('button', { name: /Confirm/i }));
      });
      expect(screen.queryByRole('dialog', { name: /Report \w+/i, exact: false })).not.toBeInTheDocument();
      await waitFor(() => expect(axiosMock.history.patch).toHaveLength(2));
      expect(JSON.parse(axiosMock.history.patch[1].data)).toMatchObject({ abuse_flagged: true });
    });
  });

  describe('for discussion thread', () => {
    const findLoadMoreCommentsButton = () => screen.findByTestId('load-more-comments');

    it('shown post not found when post id does not belong to course', async () => {
      renderComponent('unloaded-id');
      expect(await screen.findByText('Thread not found', { exact: true }))
        .toBeInTheDocument();
    });

    it('initially loads only the first page', async () => {
      renderComponent(discussionPostId);
      expect(await screen.findByTestId('comment-comment-1'))
        .toBeInTheDocument();
      expect(screen.queryByTestId('comment-comment-2'))
        .not
        .toBeInTheDocument();
    });

    it('pressing load more button will load next page of comments', async () => {
      renderComponent(discussionPostId);
      const loadMoreButton = await findLoadMoreCommentsButton();
      await mockAxiosReturnPagedComments(discussionPostId, ThreadType.DISCUSSION, 2);

      await act(async () => {
        fireEvent.click(loadMoreButton);
      });

      await screen.findByTestId('comment-comment-1');
      await screen.findByTestId('comment-comment-4');
    });

    it('newly loaded comments are appended to the old ones', async () => {
      renderComponent(discussionPostId);
      const loadMoreButton = await findLoadMoreCommentsButton();
      await mockAxiosReturnPagedComments(discussionPostId, ThreadType.DISCUSSION, 2);

      await act(async () => {
        fireEvent.click(loadMoreButton);
      });

      await screen.findByTestId('comment-comment-4');
      // check that comments from the first page are also displayed
      expect(screen.queryByTestId('comment-comment-1'))
        .toBeInTheDocument();
      const pages = axiosMock.history.get
        .filter(request => request.url === commentsApiUrl)
        .map(request => request.params.page);
      expect(pages).toEqual([1, 2]);
    });

    it('it show avatar for reply author when ENABLE_PROFILE_IMAGE is true', async () => {
      mergeAppConfig(appId, { ENABLE_PROFILE_IMAGE: 'true' });
      renderComponent(discussionPostId);

      const comment = await screen.findByTestId('comment-comment-1');

      expect(comment).toBeInTheDocument();
      const replyAuthorAvatar = within(comment).getAllByAltText('edx');
      expect(replyAuthorAvatar.length).toBeGreaterThan(0);
    });
  });

  describe('for question thread', () => {
    const findLoadMoreCommentsButtons = () => screen.findByTestId('load-more-comments');

    it('initially loads only the first page', async () => {
      await mockAxiosReturnPagedComments(questionPostId, ThreadType.QUESTION);
      renderComponent(questionPostId);

      expect(await screen.findByTestId('comment-comment-4'))
        .toBeInTheDocument();
      expect(screen.queryByTestId('comment-comment-5'))
        .not
        .toBeInTheDocument();
      expect(axiosMock.history.get.find(request => request.url === commentsApiUrl).params)
        .toMatchObject({ thread_id: questionPostId, merge_question_type_responses: true });
    });

    it('pressing load more button will load next page of comments', async () => {
      await mockAxiosReturnPagedComments(questionPostId, ThreadType.QUESTION);
      renderComponent(questionPostId);

      const loadMoreButton = await findLoadMoreCommentsButtons();

      expect(await screen.findByTestId('comment-comment-4'))
        .toBeInTheDocument();
      // Comments from next page should not be loaded yet.
      expect(await screen.queryByTestId('comment-comment-5'))
        .not
        .toBeInTheDocument();
      await mockAxiosReturnPagedComments(questionPostId, ThreadType.QUESTION, 2, 1);
      await act(async () => {
        fireEvent.click(loadMoreButton);
      });
      // Endorsed comment from next page should be loaded now.
      await waitFor(() => expect(screen.queryByTestId('comment-comment-5'))
        .toBeInTheDocument());
    });
  });

  describe('for comments replies', () => {
    const findLoadMoreCommentsResponsesButton = () => screen.findByTestId('load-more-comments-responses');

    it('initially loads only the first page', async () => {
      renderComponent(discussionPostId);

      await screen.findByTestId('reply-comment-2');
      expect(screen.queryByTestId('reply-comment-3')).not.toBeInTheDocument();
    });

    it('successfully added comment in the draft.', async () => {
      await setupCourseConfig();
      renderComponent(discussionPostId);
      const addCommentButton = await screen.findByText('Add comment');

      await act(async () => {
        fireEvent.click(addCommentButton);
      });

      await waitFor(() => {
        fireEvent.change(screen.queryByTestId('tinymce-editor'), { target: { value: 'Draft comment!' } });
      });

      await act(async () => {
        fireEvent.click(screen.queryByText('Cancel'));
      });

      await act(async () => {
        fireEvent.click(screen.queryByText('Add comment'));
      });

      expect(screen.queryByText('Draft comment!')).toBeInTheDocument();
    });

    it('successfully updated comment in the draft.', async () => {
      renderComponent(discussionPostId);

      const comment = await screen.findByTestId('reply-comment-2');
      const actionBtn = comment.querySelector('button[aria-label="Actions menu"]');

      await act(async () => {
        fireEvent.click(actionBtn);
      });

      await act(async () => {
        fireEvent.click(screen.queryByTestId('edit'));
      });

      await waitFor(() => {
        fireEvent.change(screen.queryByTestId('tinymce-editor'), { target: { value: 'Draft comment!' } });
      });

      await act(async () => {
        fireEvent.click(screen.queryByText('Cancel'));
      });

      await act(async () => {
        fireEvent.click(actionBtn);
      });

      await act(async () => {
        fireEvent.click(screen.queryByTestId('edit'));
      });

      await act(async () => {
        fireEvent.click(screen.queryByText('Submit'));
      });

      await waitFor(() => expect(screen.queryByText('Draft comment!')).toBeInTheDocument());
    });

    it('successfully removed comment from the draft.', async () => {
      await setupCourseConfig();
      renderComponent(discussionPostId);
      const addCommentButton = await screen.findByText('Add comment');

      await act(async () => {
        fireEvent.click(addCommentButton);
      });

      await waitFor(() => {
        fireEvent.change(screen.queryByTestId('tinymce-editor'), { target: { value: 'Draft comment 123!' } });
      });

      await act(async () => {
        fireEvent.click(screen.queryByText('Submit'));
      });
      await waitFor(() => expect(screen.queryByTestId('tinymce-editor')).not.toBeInTheDocument());

      await act(async () => {
        fireEvent.click(screen.queryAllByText('Add comment')[0]);
      });

      expect(screen.queryByTestId('tinymce-editor').value).not.toBe('Draft comment 123!');
    });

    it('successfully added response in the draft.', async () => {
      await setupCourseConfig();
      renderComponent(discussionPostId);
      const addResponseButton = await screen.findByText('Add response');

      await act(async () => {
        fireEvent.click(addResponseButton);
      });

      await waitFor(() => {
        fireEvent.change(screen.queryByTestId('tinymce-editor'), { target: { value: 'Draft Response!' } });
      });

      await act(async () => {
        fireEvent.click(screen.queryByText('Cancel'));
      });

      await act(async () => {
        fireEvent.click(screen.queryByText('Add response'));
      });

      expect(screen.queryByText('Draft Response!')).toBeInTheDocument();
    });

    it('successfully removed response from the draft.', async () => {
      await setupCourseConfig();
      renderComponent(discussionPostId);
      const addResponseButton = await screen.findByText('Add response');

      await act(async () => {
        fireEvent.click(addResponseButton);
      });

      await waitFor(() => {
        fireEvent.change(screen.queryByTestId('tinymce-editor'), { target: { value: 'Draft Response!' } });
      });

      await act(async () => {
        fireEvent.click(screen.queryByText('Submit'));
      });
      await waitFor(() => expect(screen.queryByTestId('tinymce-editor')).not.toBeInTheDocument());

      await act(async () => {
        fireEvent.click(screen.queryAllByText('Add response')[0]);
      });

      expect(screen.queryByTestId('tinymce-editor').value).not.toBe('Draft Response!');
    });

    it('successfully maintain response for the specific post in the draft.', async () => {
      await setupCourseConfig();
      renderComponent(discussionPostId);
      const addResponseButton = await screen.findByText('Add response');

      await act(async () => {
        fireEvent.click(addResponseButton);
      });

      await waitFor(() => {
        fireEvent.change(screen.queryByTestId('tinymce-editor'), { target: { value: 'Hello, world!' } });
      });

      // Open another post, then come back.
      await act(async () => { rerender({ postId: 'thread-3' }); });
      await screen.findByTestId('post-thread-3');
      expect(screen.queryByTestId('tinymce-editor')).not.toBeInTheDocument();
      await act(async () => { rerender({ postId: discussionPostId }); });
      await screen.findByTestId('post-thread-1');

      await act(async () => {
        fireEvent.click(screen.queryAllByText('Add response')[0]);
      });

      expect(screen.queryByTestId('tinymce-editor')).toHaveValue('Hello, world!');
    });

    it('pressing load more button will load next page of replies', async () => {
      renderComponent(discussionPostId);

      const loadMoreButton = await findLoadMoreCommentsResponsesButton();
      await act(async () => {
        fireEvent.click(loadMoreButton);
      });
      await screen.findByTestId('reply-comment-3');
    });

    it('newly loaded replies are appended to the old ones', async () => {
      renderComponent(discussionPostId);

      const loadMoreButton = await findLoadMoreCommentsResponsesButton();
      await act(async () => {
        fireEvent.click(loadMoreButton);
      });

      await screen.findByTestId('reply-comment-3');
      // check that comments from the first page are also displayed
      expect(screen.queryByTestId('reply-comment-2')).toBeInTheDocument();
    });

    it('load more button is hidden when no more replies pages to load', async () => {
      renderComponent(discussionPostId);

      const loadMoreButton = await findLoadMoreCommentsResponsesButton();
      await act(async () => {
        fireEvent.click(loadMoreButton);
      });

      await screen.findByTestId('reply-comment-3');
      expect(screen.queryByTestId('load-more-comments-responses')).not.toBeInTheDocument();
    });
  });

  describe.each([
    { component: 'post', testId: 'post-thread-1', cardId: 'hover-card-thread-1' },
    { component: 'comment', testId: 'comment-comment-1', cardId: 'hover-card-comment-1' },
  ])('delete confirmation modal', ({
    component,
    testId,
    cardId,
  }) => {
    test(`for ${component}`, async () => {
      renderComponent(discussionPostId);
      // Wait for the content to load
      const post = await screen.findByTestId(testId);
      const hoverCard = within(post).getByTestId(cardId);
      expect(screen.queryByRole('dialog', { name: /Delete response/i, exact: false })).not.toBeInTheDocument();
      await act(async () => {
        fireEvent.click(
          within(hoverCard).getByRole('button', { name: /actions menu/i }),
        );
      });
      await act(async () => {
        fireEvent.click(screen.queryByRole('button', { name: /Delete/i }));
      });
      expect(screen.queryByRole('dialog', { name: /Delete/i, exact: false })).toBeInTheDocument();
    });
  });

  describe('For comments replies', () => {
    it('shows action dropdown for replies', async () => {
      renderComponent(discussionPostId);

      const reply = await screen.findByTestId('reply-comment-2');
      expect(within(reply).getByRole('button', { name: /actions menu/i })).toBeInTheDocument();
    });

    it('should display reply content', async () => {
      renderComponent(discussionPostId);

      const reply = await screen.findByTestId('reply-comment-2');
      expect(within(reply).queryByTestId('comment-2')).toBeInTheDocument();
    });

    it('shows delete confirmation modal', async () => {
      renderComponent(discussionPostId);

      const reply = await screen.findByTestId('reply-comment-2');
      await act(async () => { fireEvent.click(within(reply).getByRole('button', { name: /actions menu/i })); });
      await act(async () => { fireEvent.click(screen.queryByRole('button', { name: /Delete/i })); });

      expect(screen.queryByRole('dialog', { name: /Delete/i, exact: false })).toBeInTheDocument();
    });

    it('deletes a reply', async () => {
      axiosMock.onDelete(`${commentsApiUrl}comment-2/`).reply(204);
      renderComponent(discussionPostId);

      const reply = await screen.findByTestId('reply-comment-2');
      await act(async () => { fireEvent.click(within(reply).getByRole('button', { name: /actions menu/i })); });
      await act(async () => { fireEvent.click(screen.queryByRole('button', { name: /Delete/i })); });
      const dialog = screen.getByRole('dialog', { name: /Delete/i, exact: false });
      await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: /Delete/i })); });

      await waitFor(() => expect(screen.queryByTestId('reply-comment-2')).not.toBeInTheDocument());
      expect(axiosMock.history.delete).toHaveLength(1);
      expect(screen.getByTestId('comment-comment-1')).toBeInTheDocument();
    });
  });

  describe('for comments sort', () => {
    const getCommentSortDropdown = async () => {
      renderComponent(discussionPostId);

      await screen.findByTestId('comment-comment-1');
      await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Newest first/i })); });
      return screen.findByTestId('comment-sort-dropdown-modal-popup');
    };

    it('should show sort dropdown if there are endorse or unendorsed comments', async () => {
      renderComponent(discussionPostId);

      const comment = await screen.findByTestId('comment-comment-1');
      const sortWrapper = container.querySelector('.comments-sort');
      const sortDropDown = within(sortWrapper).getByRole('button', { name: /Newest first/i });

      expect(comment).toBeInTheDocument();
      expect(sortDropDown).toBeInTheDocument();
    });

    it('should not show sort dropdown if there is no response', async () => {
      const commentId = 'comment-1';
      axiosMock.onDelete(`${commentsApiUrl}${commentId}/`).reply(201);
      renderComponent(discussionPostId);

      const comment = await screen.findByTestId('comment-comment-1');
      const hoverCard = within(comment).getByTestId('hover-card-comment-1');
      await act(async () => { fireEvent.click(within(hoverCard).getByRole('button', { name: /actions menu/i })); });
      await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Delete/i })); });
      const dialog = screen.getByRole('dialog', { name: /Delete/i, exact: false });
      await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: /Delete/i })); });

      expect(await screen.findByText('No responses', { exact: true })).toBeInTheDocument();
      expect(container.querySelector('.comments-sort')).not.toBeInTheDocument();
    });

    it('should have only two options', async () => {
      const dropdown = await getCommentSortDropdown();

      expect(dropdown).toBeInTheDocument();
      expect(await within(dropdown).getAllByRole('button')).toHaveLength(2);
    });

    it('should be selected Newest first and auto focus', async () => {
      const dropdown = await getCommentSortDropdown();

      expect(within(dropdown).getByRole('button', { name: /Newest first/i })).toBeInTheDocument();
      expect(within(dropdown).getByRole('button', { name: /Newest first/i })).toHaveFocus();
      expect(within(dropdown).getByRole('button', { name: /Oldest first/i })).not.toHaveFocus();
    });

    test('successfully handles sort state update', async () => {
      const dropdown = await getCommentSortDropdown();
      const sortOrders = () => axiosMock.history.get
        .filter(request => request.url === commentsApiUrl)
        .map(request => request.params.reverse_order);

      expect(sortOrders()).toEqual([true]);
      await act(async () => { fireEvent.click(within(dropdown).getByRole('button', { name: /Oldest first/i })); });

      await waitFor(() => expect(sortOrders()).toEqual([true, false]));
      expect(await screen.findByRole('button', { name: /Oldest first/i })).toBeInTheDocument();
      expect(await screen.findByTestId('comment-comment-1')).toBeInTheDocument();
    });

    test('successfully handles tour state update', async () => {
      renderComponent(discussionPostId);

      await screen.findByTestId('comment-comment-1');
      const responseSortTour = () => screen.getByTestId('response-sort-tour');

      await waitFor(() => expect(responseSortTour()).toHaveTextContent('true'));
      await act(async () => { rerender({ postId: discussionPostId, showView: false }); });
      expect(responseSortTour()).toHaveTextContent('false');
    });
  });

  it('should open the confirmation link dialogue box on add response button.', async () => {
    await setupCourseConfig(false, true);
    renderComponent(discussionPostId);

    const addResponseButton = await screen.findByTestId('add-response');

    await act(async () => { fireEvent.click(addResponseButton); });

    expect(screen.queryByText('Send confirmation link')).toBeInTheDocument();
  });

  it('should open the comment editor by clicking on add response button.', async () => {
    await setupCourseConfig(true, true);
    renderComponent(discussionPostId);

    const addResponseButton = await screen.findByTestId('add-response');

    await act(async () => { fireEvent.click(addResponseButton); });

    expect(screen.queryByTestId('tinymce-editor')).toBeInTheDocument();
  });

  it('should open the rate limit dialogue.', async () => {
    await setupCourseConfig(true, true);
    axiosMock.onPost(commentsApiUrl).reply(429);

    renderComponent(discussionPostId);

    const addResponseButton = await screen.findByTestId('add-response');

    await act(async () => { fireEvent.click(addResponseButton); });

    await act(async () => { fireEvent.change(screen.getByTestId('tinymce-editor'), { target: { value: 'New response' } }); });
    await act(async () => { fireEvent.click(screen.getByText(/submit/i)); });

    expect(await screen.findByText('Post limit reached')).toBeInTheDocument();
  });

  it('should open the dialogue Post limit reached by clicking on add response button.', async () => {
    await setupCourseConfig(true, true, true, true);
    renderComponent(discussionPostId);

    const addResponseButton = await screen.findByTestId('add-response');

    await act(async () => { fireEvent.click(addResponseButton); });

    expect(screen.queryByText('Post limit reached')).toBeInTheDocument();
  });

  it('should open the editor by clicking on add comment button.', async () => {
    // Five replies on the first page: the button to add one more shows under them.
    mockAxiosReturnPagedCommentsResponses({ pageSize: 5, count: 5 });

    renderComponent(discussionPostId);

    const addCommentButton = await screen.findByTestId('add-comment-2');

    await act(async () => { fireEvent.click(addCommentButton); });

    expect(screen.queryByTestId('tinymce-editor')).toBeInTheDocument();
  });
});
