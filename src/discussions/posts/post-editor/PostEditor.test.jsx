import React from 'react';

import {
  fireEvent, screen, waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { act } from 'react-dom/test-utils';
import { useGoogleReCaptcha } from 'react-google-recaptcha-v3';
import { Route, Routes, useLocation } from 'react-router-dom';
import { Factory } from 'rosie';

import { getAuthenticatedHttpClient, initializeMockApp } from '@openedx/frontend-base';

import { getCourseMetadataApiUrl } from '@src/components/NavigationBar/data/api';
import { courseMetadataQuery } from '@src/components/NavigationBar/data/apiHooks';
import { getApiBaseUrl, Routes as ROUTES } from '@src/data/constants';
import { createTestQueryClient, seedQueryData } from '@src/tests/queryClient';
import { renderWithProviders } from '@src/tests/render';
import { getCohortsApiUrl } from '@src/discussions/cohorts/data/api';
import { courseConfigQuery, DEFAULT_CONFIG } from '@src/discussions/data/apiHooks';
import { courseTopicsQuery } from '@src/discussions/topics/data/apiHooks';
import { useToursContext } from '@src/discussions/tours/data/ToursContext';
import { getThreadsApiUrl } from '@src/discussions/posts/data/api';
import { threadQuery } from '@src/discussions/posts/data/apiHooks';
import { PostsProvider, usePostsContext } from '@src/discussions/posts/data/PostsContext';
import PostEditor from './PostEditor';

import '@src/discussions/cohorts/data/__factories__';
import '@src/discussions/data/__factories__';
import '@src/discussions/topics/data/__factories__';
import '@src/discussions/posts/data/__factories__';
import '@src/components/NavigationBar/data/__factories__';

const courseId = 'course-v1:edX+DemoX+Demo_Course';
const topicsApiUrl = `${getApiBaseUrl()}/api/discussion/v1/course_topics/${courseId}`;
const threadsApiUrl = getThreadsApiUrl();
let queryClient;
let axiosMock;
let container;

jest.mock('react-google-recaptcha-v3', () => ({
  useGoogleReCaptcha: jest.fn(),
  // eslint-disable-next-line react/prop-types
  GoogleReCaptchaProvider: ({ children }) => <div>{children}</div>,
}));

// Shows where the app is and the client state the editor changes.
const StateProbe = () => {
  const location = useLocation();
  const { postEditorVisible } = usePostsContext();
  const { enabledByName } = useToursContext();
  return (
    <>
      <span data-testid="location">{location.pathname}</span>
      <span data-testid="editor-visible">{String(postEditorVisible)}</span>
      <span data-testid="tour-enabled">{String(enabledByName.notify_all_learners)}</span>
    </>
  );
};

async function renderComponent(editExisting = false, location = `/${courseId}/posts/`) {
  const paths = editExisting ? ROUTES.POSTS.EDIT_POST : [ROUTES.POSTS.NEW_POST];
  const wrapper = await renderWithProviders(
    <PostsProvider initialState={{ postEditorVisible: true }}>
      <Routes>
        {paths.map((path) => (
          <Route key={path} path={path} element={<PostEditor editExisting={editExisting} />} />
        ))}
      </Routes>
      <StateProbe />
    </PostsProvider>,
    { queryClient, route: location, discussionContext: { courseId, category: null } },
  );
  container = wrapper.container;
}

function seedConfig(config = {}) {
  seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, {
    ...DEFAULT_CONFIG,
    provider: 'legacy',
    ...config,
  });
}

async function fillAndSubmitForm() {
  await act(async () => {
    fireEvent.change(screen.getByTestId('topic-select'), {
      target: { value: 'ncw-topic-1' },
    });
    const postTitle = await screen.findByTestId('post-title-input');
    const tinymceEditor = await screen.findByTestId('tinymce-editor');

    fireEvent.change(postTitle, { target: { value: 'Test Post Title' } });
    fireEvent.change(tinymceEditor, { target: { value: 'Test Post Content' } });
  });

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /submit/i }));
  });
}

describe('PostEditor submit Form', () => {
  beforeEach(async () => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username: 'abc123',
        administrator: true,
        roles: [],
      },
    });

    Factory.resetAll();
    queryClient = createTestQueryClient();
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    const cwtopics = Factory.buildList('category', 2);
    Factory.reset('topic');
    axiosMock.onGet(topicsApiUrl).reply(200, {
      courseware_topics: cwtopics,
      non_courseware_topics: Factory.buildList('topic', 3, {}, { topicPrefix: 'ncw-' }),
    });
    axiosMock.onGet(`${getCourseMetadataApiUrl(courseId)}`).reply(200, (Factory.build('navigationBar', 1, { isEnrolled: true })));

    seedConfig({
      allowAnonymous: true,
      allowAnonymousToPeers: true,
      hasModerationPrivileges: false,
      settings: {
        ...DEFAULT_CONFIG.settings,
        dividedInlineDiscussions: ['category-1-topic-2'],
        dividedCourseWideDiscussions: ['ncw-topic-2'],
      },
      captchaSettings: {
        enabled: true,
        siteKey: 'test-key',
      },
    });
    await queryClient.fetchQuery(courseMetadataQuery(courseId));
    await queryClient.fetchQuery(courseTopicsQuery(courseId));
    axiosMock.onGet(getCohortsApiUrl(courseId)).reply(200, Factory.buildList('cohort', 3));
  });

  test('successfully submits a new post with CAPTCHA', async () => {
    const mockExecuteRecaptcha = jest.fn(() => Promise.resolve('mock-token'));
    useGoogleReCaptcha.mockReturnValue({ executeRecaptcha: mockExecuteRecaptcha });
    const newThread = Factory.build('thread', { id: 'new-thread-1', topic_id: 'ncw-topic-1' });
    axiosMock.onPost(threadsApiUrl).reply(200, newThread);

    await renderComponent();
    await fillAndSubmitForm();

    await waitFor(() => {
      expect(axiosMock.history.post).toHaveLength(1);
      expect(JSON.parse(axiosMock.history.post[0].data)).toMatchObject({
        course_id: 'course-v1:edX+DemoX+Demo_Course',
        topic_id: 'ncw-topic-1',
        type: 'discussion',
        title: 'Test Post Title',
        raw_body: 'Test Post Content',
        following: true,
        anonymous: false,
        anonymous_to_peers: false,
        enable_in_context_sidebar: false,
        notify_all_learners: false,
        captcha_token: 'mock-token',
      });
    });
  });

  test('hides the editor and navigates to the new post', async () => {
    useGoogleReCaptcha.mockReturnValue({ executeRecaptcha: jest.fn(() => Promise.resolve('mock-token')) });
    axiosMock.onPost(threadsApiUrl).reply(200, Factory.build('thread', { id: 'new-thread-1', topic_id: 'ncw-topic-1' }));

    await renderComponent();
    expect(screen.getByTestId('editor-visible')).toHaveTextContent('true');
    await fillAndSubmitForm();

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(`/${courseId}/my-posts/new-thread-1`));
    expect(screen.getByTestId('editor-visible')).toHaveTextContent('false');
  });

  test('keeps the form and shows an error when the post fails', async () => {
    useGoogleReCaptcha.mockReturnValue({ executeRecaptcha: jest.fn(() => Promise.resolve('mock-token')) });
    axiosMock.onPost(threadsApiUrl).reply(500);

    await renderComponent();
    await fillAndSubmitForm();

    await waitFor(() => expect(axiosMock.history.post).toHaveLength(1));
    expect(await screen.findByText('Submission failed. Please try again.')).toBeInTheDocument();
    expect(screen.getByTestId('post-title-input')).toHaveValue('Test Post Title');
    expect(screen.getByTestId('editor-visible')).toHaveTextContent('true');
    expect(screen.getByTestId('location')).toHaveTextContent(`/${courseId}/posts/`);
  });

  test('shows an error and does not post when the CAPTCHA script has not loaded', async () => {
    // What useGoogleReCaptcha returns when the script is blocked and never loads.
    useGoogleReCaptcha.mockReturnValue({ executeRecaptcha: undefined });
    axiosMock.onPost(threadsApiUrl).reply(200, Factory.build('thread', { id: 'new-thread-1' }));

    await renderComponent();
    await fillAndSubmitForm();

    expect(await screen.findByText(
      'CAPTCHA could not be loaded. Check your connection, reload the page and try again.',
    )).toBeInTheDocument();
    expect(axiosMock.history.post).toHaveLength(0);
    expect(screen.getByTestId('post-title-input')).toHaveValue('Test Post Title');
    expect(screen.getByTestId('editor-visible')).toHaveTextContent('true');
  });

  test('successfully updated a post', async () => {
    const mockThread = {
      id: 'post1',
      courseId: 'course-v1:edX+DemoX+Demo_Course',
      topicId: 'ncw-topic-1',
      type: 'discussion',
      title: 'Test Post Title',
      rawBody: 'Test Post Content',
      following: true,
      anonymous: false,
      anonymousToPeers: false,
      enableInContextSidebar: false,
      notifyAllLearners: false,
      captchaToken: 'mock-token',
    };
    seedQueryData(queryClient, threadQuery('post1', courseId).queryKey, mockThread);

    const newThread = Factory.build('thread', { id: 'post1' });
    axiosMock.onPatch(`${threadsApiUrl}post1/`).reply(200, newThread);

    await renderComponent(true, `/${courseId}/posts/post1/edit`);

    await act(async () => {
      fireEvent.change(screen.getByTestId('topic-select'), {
        target: { value: 'ncw-topic-1' },
      });
      const postTitle = await screen.findByTestId('post-title-input');
      const tinymceEditor = await screen.findByTestId('tinymce-editor');

      fireEvent.change(postTitle, { target: { value: 'Test Post Title' } });
      fireEvent.change(tinymceEditor, { target: { value: 'Test Post Content' } });
    });

    await act(async () => {
      fireEvent.click(container.querySelector('[data-testid="show-preview-button"]'));
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /submit/i }));
    });

    await waitFor(() => expect(axiosMock.history.patch).toHaveLength(1));
    // The editor goes back to the post.
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(`/${courseId}/posts/post1`));
  });

  test('successfully show captcha error if executeRecaptcha returns null token', async () => {
    const mockExecuteRecaptcha = jest.fn().mockResolvedValue(null);
    useGoogleReCaptcha.mockReturnValue({ executeRecaptcha: mockExecuteRecaptcha });
    const newThread = Factory.build('thread', { id: 'new-thread-1' });
    axiosMock.onPost(threadsApiUrl).reply(200, newThread);

    await renderComponent();
    await fillAndSubmitForm();

    expect(screen.getByText('CAPTCHA verification failed.')).toBeInTheDocument();
  });

  test('successfully show captcha error if executeRecaptcha throws', async () => {
    const mockExecuteRecaptcha = jest.fn().mockRejectedValue(new Error('recaptcha failed'));
    useGoogleReCaptcha.mockReturnValue({ executeRecaptcha: mockExecuteRecaptcha });
    const newThread = Factory.build('thread', { id: 'new-thread-1' });
    axiosMock.onPost(threadsApiUrl).reply(200, newThread);

    await renderComponent();
    await fillAndSubmitForm();

    expect(screen.getByText('CAPTCHA verification failed.')).toBeInTheDocument();
  });
});

describe('PostEditor', () => {
  beforeEach(async () => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username: 'abc123',
        administrator: true,
        roles: [],
      },
    });

    Factory.resetAll();
    queryClient = createTestQueryClient();
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    const cwtopics = Factory.buildList('category', 2);
    Factory.reset('topic');
    axiosMock.onGet(topicsApiUrl).reply(200, {
      courseware_topics: cwtopics,
      non_courseware_topics: Factory.buildList('topic', 3, {}, { topicPrefix: 'ncw-' }),
    });
  });

  describe.each([
    {
      allowAnonymous: false,
      allowAnonymousToPeers: false,
    },
    {
      allowAnonymous: false,
      allowAnonymousToPeers: true,
    },
    {
      allowAnonymous: true,
      allowAnonymousToPeers: false,
    },
    {
      allowAnonymous: true,
      allowAnonymousToPeers: true,
    },
  ])('anonymous posting', ({
    allowAnonymous,
    allowAnonymousToPeers,
  }) => {
    beforeEach(async () => {
      seedConfig({ allowAnonymous, allowAnonymousToPeers });
      await queryClient.fetchQuery(courseTopicsQuery(courseId));
      await queryClient.fetchQuery(courseMetadataQuery(courseId)).catch(() => {});
    });

    test(`new post when anonymous posts are ${allowAnonymous ? '' : 'not'} allowed and anonymous posts to peers are ${
      allowAnonymousToPeers ? '' : 'not'} allowed`, async () => {
      await renderComponent();

      expect(screen.queryAllByRole('radio')).toHaveLength(2);
      // 2 categories with 4 subcategories each
      expect(screen.queryAllByText(/category-\d-topic \d/)).toHaveLength(8);
      // 3 non courseware topics
      expect(screen.queryAllByText(/ncw-topic \d/)).toHaveLength(3);
      expect(screen.queryByText('cohort', { exact: false })).not.toBeInTheDocument();
      expect(screen.queryByText('Post anonymously')).not.toBeInTheDocument();

      if (allowAnonymousToPeers) {
        expect(screen.queryByText('Post anonymously to peers')).toBeInTheDocument();
      } else {
        expect(screen.queryByText('Post anonymously to peers')).not.toBeInTheDocument();
      }
    });

    test('no thread is fetched while creating a new post', async () => {
      await renderComponent();

      expect(axiosMock.history.get.filter(({ url }) => url.startsWith(threadsApiUrl))).toHaveLength(0);
    });
  });

  describe.each([
    {
      isNotifyAllLearnersEnabled: true,
      description: 'when "Notify All Learners" is enabled',
    },
    {
      isNotifyAllLearnersEnabled: false,
      description: 'when "Notify All Learners" is disabled',
    },
  ])('$description', ({ isNotifyAllLearnersEnabled }) => {
    beforeEach(async () => {
      seedConfig({ isNotifyAllLearnersEnabled });
      renderComponent();
    });

    test(`should ${isNotifyAllLearnersEnabled ? 'show' : 'not show'} the "Notify All Learners" option`, async () => {
      if (isNotifyAllLearnersEnabled) {
        await waitFor(() => expect(screen.queryByText('Notify All Learners')).toBeInTheDocument());
      } else {
        await waitFor(() => expect(screen.queryByText('Notify All Learners')).not.toBeInTheDocument());
      }
    });
  });

  test('enables the "notify all learners" tour while mounted', async () => {
    seedConfig();
    await renderComponent();

    expect(screen.getByTestId('tour-enabled')).toHaveTextContent('true');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    });

    expect(screen.getByTestId('editor-visible')).toHaveTextContent('false');
  });

  describe('cohorting', () => {
    const dividedncw = ['ncw-topic-2'];
    const dividedcw = ['category-1-topic-2', 'category-2-topic-1', 'category-2-topic-2'];

    beforeEach(async () => {
      axiosMock.onGet(`${getCourseMetadataApiUrl(courseId)}`).reply(200, (Factory.build('navigationBar', 1, { isEnrolled: true })));
      axiosMock.onGet(getCohortsApiUrl(courseId)).reply(200, Factory.buildList('cohort', 3));
    });

    async function setupData(config = {}, settings = {}) {
      seedConfig({
        userRoles: ['Student', 'Moderator'],
        hasModerationPrivileges: true,
        settings: {
          ...DEFAULT_CONFIG.settings,
          dividedInlineDiscussions: dividedcw,
          dividedCourseWideDiscussions: dividedncw,
          ...settings,
        },
        ...config,
      });
      await queryClient.fetchQuery(courseTopicsQuery(courseId));
      await queryClient.fetchQuery(courseMetadataQuery(courseId));
    }

    test('test privileged user', async () => {
      await setupData();
      await renderComponent();
      // Initially the user can't select a cohort
      expect(screen.queryByRole('combobox', { name: /cohort visibility/i })).not.toBeInTheDocument();
      // If a cohorted topic is selected, the cohort visibility selector is displayed
      ['ncw-topic 2', 'category-1-topic 2', 'category-2-topic 1', 'category-2-topic 2'].forEach(async (topicName) => {
        act(() => {
          userEvent.selectOptions(
            screen.getByRole('combobox', { name: /topic area/i }),
            screen.getByRole('option', { name: topicName }),
          );
        });

        expect(screen.queryByRole('combobox', { name: /cohort visibility/i })).toBeInTheDocument();
      });
      // Now if a non-cohorted topic is selected, the cohort visibility selector is hidden
      ['ncw-topic 1', 'category-1-topic 1', 'category-2-topic 4'].forEach(async (topicName) => {
        act(() => {
          userEvent.selectOptions(
            screen.getByRole('combobox', { name: /topic area/i }),
            screen.getByRole('option', { name: topicName }),
          );
        });
        expect(screen.queryByRole('combobox', { name: /cohort visibility/i })).not.toBeInTheDocument();
      });
    });

    test('test always divided inline', async () => {
      await setupData({}, { alwaysDivideInlineDiscussions: true });
      await renderComponent();
      // Initially the user can't select a cohort
      expect(screen.queryByRole('combobox', { name: /cohort visibility/i })).not.toBeInTheDocument();
      // All courseware topics are divided
      [1, 2].forEach(catId => {
        [1, 2, 3, 4].forEach((topicId) => {
          act(() => {
            userEvent.selectOptions(
              screen.getByRole('combobox', { name: /topic area/i }),
              screen.getByRole('option', { name: `category-${catId}-topic ${topicId}` }),
            );
          });

          expect(screen.queryByRole('combobox', { name: /cohort visibility/i })).toBeInTheDocument();
        });
      });

      // Non-courseware topics can still have cohort visibility hidden
      ['ncw-topic 1', 'ncw-topic 3'].forEach((topicName) => {
        act(() => {
          userEvent.selectOptions(
            screen.getByRole('combobox', { name: /topic area/i }),
            screen.getByRole('option', { name: topicName }),
          );
        });
        expect(screen.queryByRole('combobox', { name: /cohort visibility/i })).not.toBeInTheDocument();
      });
    });

    test('lists the cohorts for a cohorted topic', async () => {
      await setupData();
      await renderComponent();

      act(() => {
        userEvent.selectOptions(
          screen.getByRole('combobox', { name: /topic area/i }),
          screen.getByRole('option', { name: 'ncw-topic 2' }),
        );
      });

      // "All learners" and the 3 cohorts.
      await waitFor(() => expect(
        screen.getByRole('combobox', { name: /cohort visibility/i }).querySelectorAll('option'),
      ).toHaveLength(4));
    });

    test('test unprivileged user', async () => {
      await setupData({ hasModerationPrivileges: false });
      await renderComponent();

      ['ncw-topic 1', 'ncw-topic 2', 'category-1-topic 1', 'category-2-topic 1'].forEach((topicName) => {
        act(() => {
          userEvent.selectOptions(
            screen.getByRole('combobox', { name: /topic area/i }),
            screen.getByRole('option', { name: topicName }),
          );
        });
        // If a cohorted topic is selected, the cohort visibility selector is displayed
        expect(screen.queryByRole('combobox', { name: /cohort visibility/i })).not.toBeInTheDocument();
      });
      expect(axiosMock.history.get.filter(({ url }) => url === getCohortsApiUrl(courseId))).toHaveLength(0);
    });

    test('edit existing post should not show cohort selector to unprivileged users', async () => {
      const threadId = 'thread-1';
      await setupData({ hasModerationPrivileges: false });
      axiosMock.onGet(`${threadsApiUrl}${threadId}/`).reply(200, Factory.build('thread'));
      await queryClient.fetchQuery(threadQuery(threadId, courseId));
      await act(async () => {
        await renderComponent(true, `/${courseId}/posts/${threadId}/edit`);
      });

      ['ncw-topic 1', 'ncw-topic 2', 'category-1-topic 1', 'category-2-topic 1'].forEach((topicName) => {
        act(() => {
          userEvent.selectOptions(
            screen.getByRole('combobox', {
              name: /topic area/i,
            }),
            screen.getByRole('option', { name: topicName }),
          );
        });
        // If a cohorted topic is selected, the cohort visibility selector is displayed
        expect(screen.queryByRole('combobox', { name: /cohort visibility/i })).not.toBeInTheDocument();
      });
    });

    test('cancel posting of existing post', async () => {
      const threadId = 'thread-1';
      await setupData({
        editReasons: [
          {
            code: 'reason-1',
            label: 'Reason 1',
          },
          {
            code: 'reason-2',
            label: 'Reason 2',
          },
        ],
      });
      axiosMock.onGet(`${threadsApiUrl}${threadId}/`).reply(200, Factory.build('thread'));
      await queryClient.fetchQuery(threadQuery(threadId, courseId));
      await act(async () => {
        await renderComponent(true, `/${courseId}/posts/${threadId}/edit`);
      });

      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      await act(async () => {
        fireEvent.click(cancelButton);
      });
      expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    });
  });

  describe('Edit codes', () => {
    const threadId = 'thread-1';

    beforeEach(async () => {
      const dividedncw = ['ncw-topic-2'];
      const dividedcw = ['category-1-topic-2', 'category-2-topic-1', 'category-2-topic-2'];

      seedConfig({
        hasModerationPrivileges: true,
        editReasons: [
          {
            code: 'reason-1',
            label: 'Reason 1',
          },
          {
            code: 'reason-2',
            label: 'Reason 2',
          },
        ],
        settings: {
          ...DEFAULT_CONFIG.settings,
          dividedInlineDiscussions: dividedcw,
          dividedCourseWideDiscussions: dividedncw,
        },
      });
      await queryClient.fetchQuery(courseTopicsQuery(courseId));
      axiosMock.onGet(`${threadsApiUrl}${threadId}/`).reply(200, Factory.build('thread'));
      await queryClient.fetchQuery(threadQuery(threadId, courseId));
    });

    test('Edit post and see reasons', async () => {
      await act(async () => {
        await renderComponent(true, `/${courseId}/posts/${threadId}/edit`);
      });

      expect(screen.queryByRole('combobox', { name: /reason for editing/i })).toBeInTheDocument();
      expect(screen.getAllByRole('option', { name: /reason \d/i })).toHaveLength(2);
    });

    test('refetches the post being edited', async () => {
      await act(async () => {
        await renderComponent(true, `/${courseId}/posts/${threadId}/edit`);
      });

      await waitFor(() => expect(
        axiosMock.history.get.filter(({ url }) => url === `${threadsApiUrl}${threadId}/`),
      ).toHaveLength(2));
    });

    test('shows a spinner, then "no thread found", for a post that cannot be loaded', async () => {
      axiosMock.onGet(`${threadsApiUrl}missing-thread/`).reply(404);
      await act(async () => {
        await renderComponent(true, `/${courseId}/posts/missing-thread/edit`);
      });

      expect(await screen.findByText('Thread not found')).toBeInTheDocument();
    });

    it('should show Preview Panel', async () => {
      await renderComponent(true, `/${courseId}/posts/${threadId}/edit`);

      await act(async () => {
        fireEvent.click(container.querySelector('[data-testid="show-preview-button"]'));
      });

      await waitFor(() => {
        expect(container.querySelector('[data-testid="hide-preview-button"]')).toBeInTheDocument();
        expect(container.querySelector('[data-testid="show-preview-button"]')).not.toBeInTheDocument();
      });
    });

    it('should hide Preview Panel', async () => {
      await renderComponent(true, `/${courseId}/posts/${threadId}/edit`);

      await act(async () => {
        fireEvent.click(container.querySelector('[data-testid="show-preview-button"]'));
      });

      await waitFor(() => {
        expect(container.querySelector('[data-testid="hide-preview-button"]')).toBeInTheDocument();
      });

      await act(async () => {
        fireEvent.click(container.querySelector('[data-testid="hide-preview-button"]'));
      });

      await waitFor(() => {
        expect(container.querySelector('[data-testid="show-preview-button"]')).toBeInTheDocument();
        expect(container.querySelector('[data-testid="hide-preview-button"]')).not.toBeInTheDocument();
      });
    });

    it('should show Help Panel', async () => {
      await renderComponent(true, `/${courseId}/posts/${threadId}/edit`);

      await act(async () => {
        fireEvent.click(container.querySelector('[data-testid="help-button"]'));
      });

      await waitFor(() => {
        expect(container.querySelector('[data-testid="hide-help-button"]')).toBeInTheDocument();
      });
    });

    it('should hide Help Panel', async () => {
      await renderComponent(true, `/${courseId}/posts/${threadId}/edit`);

      await act(async () => {
        fireEvent.click(container.querySelector('[data-testid="help-button"]'));
      });

      await act(async () => {
        fireEvent.click(container.querySelector('[data-testid="hide-help-button"]'));
      });

      await waitFor(() => {
        expect(container.querySelector('[data-testid="help-button"]')).toBeInTheDocument();
        expect(container.querySelector('[data-testid="hide-help-button"]')).not.toBeInTheDocument();
      });
    });

    it('should open the rate limit dialogue.', async () => {
      axiosMock.onPost(threadsApiUrl).reply(429);

      await renderComponent();
      await fillAndSubmitForm();

      expect(await screen.findByText('Post limit reached')).toBeInTheDocument();
    });
  });
});
