import React from 'react';

import { QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent, render, screen, waitFor,
} from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { MemoryRouter } from 'react-router-dom';

import { getAuthenticatedHttpClient, initializeMockApp } from '@openedx/frontend-base';

import { createTestQueryClient } from '@src/tests/queryClient';
import { getThreadsApiUrl } from '@src/discussions/posts/data/api';
import { threadKeys } from '@src/discussions/posts/data/apiHooks';
import Post from './Post';

const mockNavigate = jest.fn();

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useLocation: () => ({ pathname: '/test/123' }),
  useNavigate: () => mockNavigate,
}));

jest.mock('@openedx/frontend-base', () => ({
  ...jest.requireActual('@openedx/frontend-base'),
  useIntl: () => ({
    formatMessage: (msg) => ((msg && msg.defaultMessage) ? msg.defaultMessage : 'test-message'),
  }),
  defineMessages: (msgs) => msgs,
}));

jest.mock('@openedx/paragon', () => {
  const actual = jest.requireActual('@openedx/paragon');
  // eslint-disable-next-line global-require
  const PropTypes = require('prop-types');

  const MockHyperlink = ({ children }) => <div>{children}</div>;
  MockHyperlink.propTypes = { children: PropTypes.node.isRequired };

  return {
    ...actual,
    Hyperlink: MockHyperlink,
    useToggle: actual.useToggle,
  };
});

jest.mock('@src/discussions/common', () => {
  // eslint-disable-next-line global-require
  const PropTypes = require('prop-types');

  const MockConfirmation = ({ confirmButtonVariant, isOpen, confirmAction }) => {
    if (!isOpen) { return null; }
    return (
      <div data-testid="mock-confirmation" data-variant={confirmButtonVariant}>
        Mock Confirmation
        <button type="button" data-testid="confirm" onClick={confirmAction}>Confirm</button>
      </div>
    );
  };

  MockConfirmation.propTypes = {
    confirmButtonVariant: PropTypes.string,
    isOpen: PropTypes.bool.isRequired,
    confirmAction: PropTypes.func.isRequired,
  };

  // eslint-disable-next-line react/prop-types
  const MockAlertBanner = () => <div />;

  return {
    Confirmation: MockConfirmation,
    AlertBanner: MockAlertBanner,
  };
});

jest.mock('./PostHeader', () => function MockPostHeader() { return <div>PostHeader</div>; });
jest.mock('./PostFooter', () => function MockPostFooter() { return <div>PostFooter</div>; });
jest.mock('./ClosePostReasonModal', () => function MockCloseModal() { return <div />; });
jest.mock('@src/components/HTMLLoader', () => function MockLoader() { return <div>Body Content</div>; });

jest.mock('@src/discussions/common/HoverCard', () => {
  // eslint-disable-next-line global-require
  const { ContentActions } = require('@src/data/constants');
  // eslint-disable-next-line global-require
  const PropTypes = require('prop-types');

  const MockHoverCard = ({ actionHandlers }) => (
    <div>
      <button
        type="button"
        data-testid="trigger-delete"
        onClick={() => actionHandlers[ContentActions.DELETE] && actionHandlers[ContentActions.DELETE]()}
      >
        Delete Post
      </button>
      <button
        type="button"
        data-testid="trigger-report"
        onClick={() => actionHandlers[ContentActions.REPORT] && actionHandlers[ContentActions.REPORT]()}
      >
        Report Post
      </button>
    </div>
  );

  MockHoverCard.propTypes = {
    actionHandlers: PropTypes.shape({}).isRequired,
  };

  return MockHoverCard;
});

describe('Post Component - Delete/Report Confirmation', () => {
  const mockPostId = '123';
  let queryClient;

  beforeEach(() => {
    queryClient = createTestQueryClient();
    // `Post` reads the thread passively from the cache.
    queryClient.setQueryData(threadKeys.detail(mockPostId), {
      id: mockPostId,
      topicId: 'topic-1',
      abuseFlagged: false,
      closed: false,
      pinned: false,
      voted: false,
      following: false,
      author: {},
      title: 'Test Post',
      renderedBody: '<div>Hello</div>',
      users: {},
      editableFields: [],
    });
  });

  const renderPost = () => {
    // eslint-disable-next-line global-require
    const DiscussionContext = require('@src/discussions/common/context').default;

    // A router: `Post` builds its links to the main app with `useHref`.
    return render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <DiscussionContext.Provider value={{ postId: mockPostId, enableInContextSidebar: false, courseId: 'course-1' }}>
            <Post
              handleAddResponseButton={jest.fn()}
              openRestrictionDialogue={jest.fn()}
            />
          </DiscussionContext.Provider>
        </QueryClientProvider>
      </MemoryRouter>,
    );
  };

  it('passes "danger" variant to Confirmation modal when deleting a post', () => {
    renderPost();

    const deleteBtn = screen.getByTestId('trigger-delete');
    fireEvent.click(deleteBtn);

    const confirmation = screen.getByTestId('mock-confirmation');
    expect(confirmation).toHaveAttribute('data-variant', 'danger');
  });

  it('does NOT pass "danger" variant to Confirmation modal when reporting a post', () => {
    renderPost();

    const reportBtn = screen.getByTestId('trigger-report');
    fireEvent.click(reportBtn);

    const confirmation = screen.getByTestId('mock-confirmation');
    expect(confirmation).not.toHaveAttribute('data-variant', 'danger');
  });

  describe('with the API', () => {
    const threadUrl = `${getThreadsApiUrl()}${mockPostId}/`;
    let axiosMock;

    beforeEach(() => {
      initializeMockApp({
        authenticatedUser: {
          userId: 3, username: 'abc123', administrator: true, roles: [],
        },
      });
      axiosMock = new MockAdapter(getAuthenticatedHttpClient());
      mockNavigate.mockClear();
    });

    it('deletes the post, then navigates to the list', async () => {
      axiosMock.onDelete(threadUrl).reply(204);
      renderPost();

      fireEvent.click(screen.getByTestId('trigger-delete'));
      fireEvent.click(screen.getByTestId('confirm'));

      await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith({ pathname: '/test' }));
      expect(axiosMock.history.delete).toHaveLength(1);
      expect(queryClient.getQueryData(threadKeys.detail(mockPostId))).toBeUndefined();
    });

    it('navigates to the list even when the delete fails', async () => {
      axiosMock.onDelete(threadUrl).reply(500);
      renderPost();

      fireEvent.click(screen.getByTestId('trigger-delete'));
      fireEvent.click(screen.getByTestId('confirm'));

      await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith({ pathname: '/test' }));
      expect(queryClient.getQueryData(threadKeys.detail(mockPostId))).toBeDefined();
    });

    it('reports the post on confirmation', async () => {
      axiosMock.onPatch(threadUrl).reply(200, { id: mockPostId, abuse_flagged: true });
      renderPost();

      fireEvent.click(screen.getByTestId('trigger-report'));
      fireEvent.click(screen.getByTestId('confirm'));

      await waitFor(() => expect(axiosMock.history.patch).toHaveLength(1));
      expect(JSON.parse(axiosMock.history.patch[0].data)).toMatchObject({ abuse_flagged: true });
      await waitFor(() => expect(queryClient.getQueryData(threadKeys.detail(mockPostId)).abuseFlagged).toBe(true));
    });
  });

  it('renders nothing when the thread is not in the cache', () => {
    queryClient.removeQueries({ queryKey: threadKeys.detail(mockPostId) });
    renderPost();

    expect(screen.queryByTestId(`post-${mockPostId}`)).not.toBeInTheDocument();
  });
});
