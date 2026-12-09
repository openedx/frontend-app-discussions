import { getAuthenticatedHttpClient, initializeMockApp } from '@openedx/frontend-base';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { Context as ResponsiveContext } from 'react-responsive';
import { Route, Routes } from 'react-router-dom';
import { Factory } from 'rosie';

import { getApiBaseUrl, Routes as ROUTES } from '@src/data/constants';
import { createTestQueryClient, seedQueryData } from '@src/tests/queryClient';
import { renderWithProviders } from '@src/tests/render';
import { courseConfigQuery, DEFAULT_CONFIG } from '@src/discussions/data/apiHooks';
import messages from '@src/discussions/messages';
import { usePostsContext } from '@src/discussions/posts/data/PostsContext';
import { courseTopicsQuery } from '@src/discussions/topics/data/apiHooks';
import EmptyTopics from './EmptyTopics';

import '@src/discussions/topics/data/__factories__';

let queryClient;
const courseId = 'course-v1:edX+DemoX+Demo_Course';
const topicsApiUrl = `${getApiBaseUrl()}/api/discussion/v1/course_topics/${courseId}`;

const PostEditorVisibility = () => {
  const { postEditorVisible } = usePostsContext();
  return postEditorVisible ? <div data-testid="post-editor-visible" /> : null;
};

function renderComponent(location = `/${courseId}/topics/`) {
  return renderWithProviders(
    <ResponsiveContext.Provider value={{ width: 1280 }}>
      <Routes>
        <Route path={ROUTES.TOPICS.ALL} element={<EmptyTopics />} />
        <Route path={ROUTES.TOPICS.TOPIC} element={<EmptyTopics />} />
      </Routes>
      <PostEditorVisibility />
    </ResponsiveContext.Provider>,
    { queryClient, route: location, discussionContext: { courseId } },
  );
}

function seedConfig(config = {}) {
  seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, {
    ...DEFAULT_CONFIG,
    provider: 'legacy',
    onlyVerifiedUsersCanPost: true,
    ...config,
  });
}

async function setupMockResponse() {
  const axiosMock = new MockAdapter(getAuthenticatedHttpClient());
  axiosMock
    .onGet(topicsApiUrl)
    .reply(200, {
      courseware_topics: Factory.buildList('category', 2),
      non_courseware_topics: Factory.buildList('topic.withThreads', 3, {}, { topicPrefix: 'ncw' }),
    });
  await queryClient.fetchQuery(courseTopicsQuery(courseId));
}

describe('EmptyTopics', () => {
  beforeEach(async () => {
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
  });

  test('"no topic selected" text shown when viewing topics page', async () => {
    renderComponent(`/${courseId}/topics/`);
    await screen.findByText(messages.emptyTitle.defaultMessage);
  });

  test('"no post selected" text shown when viewing a specific topic', async () => {
    await setupMockResponse();
    renderComponent(`/${courseId}/topics/ncwtopic-3/`);

    await screen.findByText(messages.noPostSelected.defaultMessage);
  });

  it('should open the confirmation link dialogue box.', async () => {
    renderComponent(`/${courseId}/topics/ncwtopic-3/`);

    const addPostButton = screen.getByRole('button', { name: 'Add a post' });
    await userEvent.click(addPostButton);

    expect(screen.queryByText('Send confirmation link')).toBeInTheDocument();
  });

  it('should show the post editor when email confirmation is not required and user clicks "Add a post"', async () => {
    seedConfig({ onlyVerifiedUsersCanPost: false });

    renderComponent(`/${courseId}/topics/ncwtopic-1/`);

    expect(screen.queryByTestId('post-editor-visible')).not.toBeInTheDocument();
    const addPostButton = await screen.findByRole('button', { name: 'Add a post' });
    await userEvent.click(addPostButton);

    expect(screen.getByTestId('post-editor-visible')).toBeInTheDocument();
  });
});
