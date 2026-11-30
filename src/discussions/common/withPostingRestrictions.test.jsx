import PropTypes from 'prop-types';

import {
  act, fireEvent, screen, waitFor,
} from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';

import { initializeMockApp } from '@edx/frontend-platform';
import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';

import { createTestQueryClient, seedQueryData } from '../../tests/queryClient';
import { renderWithProviders } from '../../tests/render';
import { courseConfigQuery, DEFAULT_CONFIG } from '../data/apiHooks';
import { usePostsContext } from '../posts/data/PostsContext';
import withPostingRestrictions from './withPostingRestrictions';

const courseId = 'course-v1:edX+DemoX+Demo_Course';
const activationEmailUrl = 'http://localhost:18000/api/send_account_activation_email';
let axiosMock;
let queryClient;

const Editor = ({ openRestrictionDialogue }) => {
  const { postEditorVisible, showPostEditor } = usePostsContext();
  return (
    <>
      <button type="button" onClick={openRestrictionDialogue}>Add a post</button>
      <button type="button" onClick={showPostEditor}>Show editor</button>
      <span>{postEditorVisible ? 'editor visible' : 'editor hidden'}</span>
    </>
  );
};

Editor.propTypes = {
  openRestrictionDialogue: PropTypes.func.isRequired,
};

const RestrictedEditor = withPostingRestrictions(Editor);

function renderComponent(config, props = {}) {
  seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, { ...DEFAULT_CONFIG, ...config });
  return renderWithProviders(
    <>
      <RestrictedEditor {...props} />
      <RestrictedEditor />
    </>,
    { queryClient, discussionContext: { courseId } },
  );
}

const openDialogue = () => fireEvent.click(screen.getAllByRole('button', { name: 'Add a post' })[0]);

describe('withPostingRestrictions', () => {
  beforeEach(() => {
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
  });

  afterEach(() => {
    axiosMock.reset();
  });

  describe('with an unverified email', () => {
    const config = { isEmailVerified: false, onlyVerifiedUsersCanPost: true };

    it('opens the confirmation dialogue', () => {
      renderComponent(config);

      openDialogue();

      expect(screen.queryByText('Send confirmation link')).toBeInTheDocument();
    });

    it('sends the activation email on confirm, and shows the state to every wrapper', async () => {
      let respond;
      axiosMock.onPost(activationEmailUrl).reply(() => new Promise(resolve => { respond = resolve; }));
      renderComponent(config);

      openDialogue();
      fireEvent.click(screen.getByText('Send confirmation link'));

      await waitFor(() => expect(axiosMock.history.post).toHaveLength(1));
      await waitFor(() => expect(document.querySelector('.pgn__stateful-btn-state-pending')).toBeInTheDocument());

      await act(async () => { respond([200, {}]); });

      await waitFor(() => expect(document.querySelector('.pgn__stateful-btn-state-complete')).toBeInTheDocument());

      // A second wrapper reads the same, shared status.
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
      fireEvent.click(screen.getAllByRole('button', { name: 'Add a post' })[1]);
      await waitFor(() => expect(document.querySelector('.pgn__stateful-btn-state-complete')).toBeInTheDocument());
    });

    it('keeps the default button state when sending fails', async () => {
      axiosMock.onPost(activationEmailUrl).reply(500);
      renderComponent(config);

      openDialogue();
      fireEvent.click(screen.getByText('Send confirmation link'));

      await waitFor(() => expect(axiosMock.history.post).toHaveLength(1));
      await waitFor(() => expect(document.querySelector('.pgn__stateful-btn-state-pending')).not.toBeInTheDocument());
      expect(document.querySelector('.pgn__stateful-btn-state-primary')).toBeInTheDocument();
    });

    it('closes the dialogue, hides the post editor and calls onCloseEditor', async () => {
      const onCloseEditor = jest.fn();
      renderComponent(config, { onCloseEditor });
      fireEvent.click(screen.getAllByRole('button', { name: 'Show editor' })[0]);
      expect(screen.getAllByText('editor visible')).toHaveLength(2);

      openDialogue();
      fireEvent.click(screen.getByText('Close'));

      await waitFor(() => expect(screen.queryByText('Send confirmation link')).not.toBeInTheDocument());
      expect(screen.getAllByText('editor hidden')).toHaveLength(2);
      expect(onCloseEditor).toHaveBeenCalledTimes(1);
      expect(axiosMock.history.post).toHaveLength(0);
    });
  });

  it('shows the post limit dialogue when content creation is rate limited', () => {
    renderComponent({ isEmailVerified: true, contentCreationRateLimited: true });

    openDialogue();

    expect(screen.queryByText('Send confirmation link')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('shows no dialogue without restrictions', () => {
    renderComponent({ isEmailVerified: true });

    openDialogue();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
