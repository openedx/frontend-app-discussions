import { screen } from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { Context as ResponsiveContext } from 'react-responsive';
import { Factory } from 'rosie';

import { initializeMockApp } from '@edx/frontend-platform';
import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';

import { createTestQueryClient, seedQueryData } from '../../tests/queryClient';
import { renderWithProviders } from '../../tests/render';
import { courseConfigQuery, DEFAULT_CONFIG } from '../data/apiHooks';
import { learnerPostsApiUrl } from '../learners/data/api';
import messages from '../messages';
import { useCurrentThreadList } from '../posts/data/apiHooks';
import EmptyPosts from './EmptyPosts';

import '../posts/data/__factories__';

let queryClient;
let axiosMock;
const courseId = 'course-v1:edX+DemoX+Demo_Course';

// Stands in for `PostsList`, the fetching owner of the current thread list.
const ThreadListOwner = () => {
  useCurrentThreadList();
  return null;
};

function renderComponent(location = `/${courseId}/`) {
  return renderWithProviders(
    <ResponsiveContext.Provider value={{ width: 1280 }}>
      <ThreadListOwner />
      <EmptyPosts subTitleMessage={messages.emptyMyPosts} />
    </ResponsiveContext.Provider>,
    { queryClient, route: location, discussionContext: { courseId, page: 'my-posts' } },
  );
}

describe('EmptyPage', () => {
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
    seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, DEFAULT_CONFIG);
  });

  test('"posts you\'ve interacted with" message shown when no posts in system', async () => {
    renderComponent(`/${courseId}/my-posts/`);
    expect(
      screen.queryByText(messages.emptyMyPosts.defaultMessage),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', { name: 'Add a post' }),
    ).toBeInTheDocument();
  });

  test('"no post selected" text shown when posts are in system', async () => {
    axiosMock.onGet(learnerPostsApiUrl(courseId)).reply(200, Factory.build('threadsResult'));
    renderComponent(`/${courseId}/my-posts/`);

    expect(
      await screen.findByText(messages.noPostSelected.defaultMessage),
    ).toBeInTheDocument();
  });
});
