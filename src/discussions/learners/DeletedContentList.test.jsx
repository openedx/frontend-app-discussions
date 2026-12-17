import {
  fireEvent, screen, waitFor, within,
} from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { Route, Routes } from 'react-router-dom';
import { Factory } from 'rosie';

import { getAuthenticatedHttpClient, initializeMockApp } from '@openedx/frontend-base';

import { courseConfigQuery, DEFAULT_CONFIG } from '@src/discussions/data/apiHooks';
import { createTestQueryClient, seedQueryData } from '@src/tests/queryClient';
import { renderWithProviders } from '@src/tests/render';
import { deletedContentApiUrl, learnerPostsApiUrl, restoreContentApiUrl } from './data/api';
import LearnerPostsView from './LearnerPostsView';

import './data/__factories__';

const courseId = 'course-v1:edX+TestX+Test_Course';
const username = 'abc123';
const thread = {
  id: '1',
  content_type: 'thread',
  title: 'My post',
  rendered_body: '<p>Post body</p>',
  deleted_at: new Date().toISOString(),
  deleted_by: 'mod',
};
// Posts and comments are numbered separately, so they can have the same id.
const response = {
  id: '1',
  content_type: 'response',
  thread_title: 'Other post',
  rendered_body: '<p>Response body</p>',
  deleted_at: new Date().toISOString(),
  deleted_by: null,
};
let axiosMock;
let deleted;

const requests = (method, url) => axiosMock.history[method].filter(request => request.url === url);

function renderComponent(config = { canRestoreDeletedContent: true }) {
  const queryClient = createTestQueryClient();
  seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, { ...DEFAULT_CONFIG, ...config });
  renderWithProviders(
    <Routes>
      <Route path="/:courseId/learners/:learnerUsername/posts" element={<LearnerPostsView />} />
    </Routes>,
    {
      queryClient,
      route: `/${courseId}/learners/${username}/posts`,
      discussionContext: { learnerUsername: username, courseId, page: 'learners' },
    },
  );
}

function openFilters() {
  fireEvent.click(document.querySelector('.collapsible-trigger'));
}

async function showDeleted() {
  renderComponent();
  openFilters();
  fireEvent.click(screen.getByLabelText('Deleted'));
  await screen.findByTestId('deleted-content');
}

async function restoreItem(card) {
  fireEvent.click(within(card).getByRole('button', { name: 'Restore' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Restore' }));
}

describe('DeletedContentList', () => {
  beforeEach(() => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3, username: 'mod', administrator: false, roles: [],
      },
    });
    Factory.resetAll();
    deleted = [thread, response];
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    axiosMock.onGet(learnerPostsApiUrl(courseId)).reply(() => [200, Factory.build('learnerPosts')]);
    axiosMock.onGet(deletedContentApiUrl(courseId)).reply(() => [200, {
      results: deleted, pagination: { count: deleted.length, num_pages: 1 },
    }]);
    axiosMock.onPost(restoreContentApiUrl()).reply((config) => {
      const { content_type: type, content_id: id } = JSON.parse(config.data);
      deleted = deleted.filter(item => item.content_type !== type || item.id !== id);
      return [204];
    });
  });

  it('only offers the filter to users who can restore content', () => {
    renderComponent({ hasModerationPrivileges: true });
    openFilters();
    expect(screen.getByLabelText('Reported')).toBeInTheDocument();
    expect(screen.queryByLabelText('Deleted')).not.toBeInTheDocument();
  });

  it('shows what was deleted, by whom, and where', async () => {
    await showDeleted();

    const post = await screen.findByRole('article', { name: 'Deleted post' });
    expect(within(post).getByText('My post')).toBeInTheDocument();
    expect(within(post).getByText(/^Deleted by mod/)).toBeInTheDocument();
    await waitFor(() => expect(within(post).getByText('Post body')).toBeInTheDocument());
    const reply = screen.getByRole('article', { name: 'Deleted response' });
    expect(within(reply).getByText('In post: Other post')).toBeInTheDocument();
    expect(within(reply).getByText(/^Deleted (?!by|response)/)).toBeInTheDocument();
    expect(requests('get', deletedContentApiUrl(courseId))[0].params).toEqual({ username, page: 1 });
  });

  it('replaces the list of active posts, and can be turned off again', async () => {
    await showDeleted();
    await screen.findByText('My post');
    expect(document.querySelectorAll('.discussion-post')).toHaveLength(0);
    expect(screen.getByText('All deleted posts sorted by most recently deleted')).toBeInTheDocument();
    openFilters();
    expect(screen.queryByLabelText('Questions')).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Any status'));
    await waitFor(() => expect(document.querySelectorAll('.discussion-post')).not.toHaveLength(0));
    expect(screen.queryByTestId('deleted-content')).not.toBeInTheDocument();
  });

  it('restores an item after confirmation', async () => {
    await showDeleted();
    const card = await screen.findByRole('article', { name: 'Deleted response' });
    fireEvent.click(within(card).getByRole('button', { name: 'Restore' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(requests('post', restoreContentApiUrl())).toHaveLength(0);

    await restoreItem(card);

    // The list is hidden from assistive technology, and from `*ByRole`, while the dialog is open.
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByRole('article', { name: 'Deleted post' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('In post: Other post')).not.toBeInTheDocument());
    expect(JSON.parse(requests('post', restoreContentApiUrl())[0].data)).toEqual({
      course_id: courseId, content_type: 'response', content_id: '1',
    });
  });

  it('shows an error on the item that could not be restored', async () => {
    axiosMock.onPost(restoreContentApiUrl()).reply(500);
    await showDeleted();

    await restoreItem(await screen.findByRole('article', { name: 'Deleted post' }));

    const alert = await screen.findByRole('alert');
    expect(screen.getByRole('article', { name: 'Deleted post' })).toContainElement(alert);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('loads more pages', async () => {
    axiosMock.onGet(deletedContentApiUrl(courseId)).reply(({ params }) => [200, {
      results: [deleted[params.page - 1]], pagination: { count: 2, num_pages: 2 },
    }]);
    await showDeleted();
    await screen.findByRole('article', { name: 'Deleted post' });
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByRole('article', { name: 'Deleted response' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
  });

  it('says so if nothing is deleted', async () => {
    deleted = [];
    await showDeleted();
    expect(await screen.findByText('This learner has no deleted posts, responses or comments.')).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });
});
