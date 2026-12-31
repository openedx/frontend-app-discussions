import {
  fireEvent, screen, within,
} from '@testing-library/react';
import { Factory } from 'rosie';

import { camelCaseObject, initializeMockApp } from '@openedx/frontend-base';

import { ContentActions } from '@src/data/constants';
import { createTestQueryClient, seedQueryData } from '@src/tests/queryClient';
import { renderWithProviders } from '@src/tests/render';
import { courseConfigQuery, DEFAULT_CONFIG } from '@src/discussions/data/apiHooks';
import PostCommentsContext from '@src/discussions/post-comments/postCommentsContext';
import { ACTIONS_LIST } from '@src/discussions/utils';
import HoverCard from './HoverCard';

import '@src/discussions/posts/data/__factories__';
import '@src/discussions/post-comments/data/__factories__';

const courseId = 'course-v1:edX+TestX+Test_Course';
const endorseIcons = ACTIONS_LIST.find(({ id }) => id === 'endorse');
let queryClient;

const buildThread = (params = {}) => camelCaseObject(Factory.build('thread', { id: 'thread-1', ...params }, null));
const buildComment = (params = {}) => camelCaseObject(Factory.build('comment', { id: 'comment-1', ...params }, null));

function renderComponent(content, {
  config = { isPostingEnabled: true },
  isClosed = false,
  ...props
} = {}) {
  seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, { ...DEFAULT_CONFIG, ...config });
  const handlers = {
    actionHandlers: { [ContentActions.ENDORSE]: jest.fn() },
    handleResponseCommentButton: jest.fn(),
    onLike: jest.fn(),
    onFollow: jest.fn(),
  };
  renderWithProviders(
    <PostCommentsContext.Provider value={{ isClosed, postType: 'discussion' }}>
      <HoverCard
        content={content}
        addResponseCommentButtonMessage="Add response"
        voted={false}
        {...handlers}
        {...props}
      />
    </PostCommentsContext.Provider>,
    { queryClient, discussionContext: { courseId } },
  );
  return { hoverCard: screen.getByTestId(`hover-card-${content.id}`), ...handlers };
}

describe('HoverCard', () => {
  beforeEach(() => {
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
  });

  it('shows add response, like, follow and actions menu for a post', () => {
    const { hoverCard } = renderComponent(buildThread(), { following: false });

    expect(hoverCard).toHaveAttribute('id', 'hover-card-thread-1');
    expect(within(hoverCard).getByRole('button', { name: /Add response/i })).toBeInTheDocument();
    expect(within(hoverCard).getByRole('button', { name: /like/i })).toBeInTheDocument();
    expect(within(hoverCard).getByRole('button', { name: /follow/i })).toBeInTheDocument();
    expect(within(hoverCard).getByRole('button', { name: /actions menu/i })).toBeInTheDocument();
  });

  it('shows add comment, endorse, like and actions menu for a comment, without follow', () => {
    const { hoverCard } = renderComponent(buildComment(), {
      addResponseCommentButtonMessage: 'Add comment',
      endorseIcons,
    });

    expect(within(hoverCard).getByRole('button', { name: /Add comment/i })).toBeInTheDocument();
    expect(within(hoverCard).getByRole('button', { name: /Endorse/i })).toBeInTheDocument();
    expect(within(hoverCard).getByRole('button', { name: /like/i })).toBeInTheDocument();
    expect(within(hoverCard).queryByRole('button', { name: /follow/i })).not.toBeInTheDocument();
    expect(within(hoverCard).getByRole('button', { name: /actions menu/i })).toBeInTheDocument();
  });

  it('calls the handlers', () => {
    const {
      hoverCard, actionHandlers, handleResponseCommentButton, onLike, onFollow,
    } = renderComponent(buildComment({ editable_fields: ['voted'] }), { endorseIcons, following: true });

    fireEvent.click(within(hoverCard).getByRole('button', { name: /Add response/i }));
    fireEvent.click(within(hoverCard).getByRole('button', { name: /Endorse/i }));
    fireEvent.click(within(hoverCard).getByRole('button', { name: /like/i }));
    fireEvent.click(within(hoverCard).getByRole('button', { name: /follow/i }));

    expect(handleResponseCommentButton).toHaveBeenCalledTimes(1);
    expect(actionHandlers[ContentActions.ENDORSE]).toHaveBeenCalledTimes(1);
    expect(onLike).toHaveBeenCalledTimes(1);
    expect(onFollow).toHaveBeenCalledTimes(1);
  });

  it('enables like only when the content can be voted on', () => {
    renderComponent(buildThread({ editable_fields: ['voted'] }));
    renderComponent(buildThread({ id: 'thread-2', editable_fields: [] }));

    expect(within(screen.getByTestId('hover-card-thread-1')).getByRole('button', { name: /like/i })).toBeEnabled();
    expect(within(screen.getByTestId('hover-card-thread-2')).getByRole('button', { name: /like/i })).toBeDisabled();
  });

  it('disables add response in a closed post', () => {
    const { hoverCard } = renderComponent(buildThread(), { isClosed: true });

    expect(within(hoverCard).getByRole('button', { name: /Add response/i })).toBeDisabled();
  });

  it('hides add response from learners when posting is disabled', () => {
    const { hoverCard } = renderComponent(buildThread(), { config: { isPostingEnabled: false } });

    expect(within(hoverCard).queryByRole('button', { name: /Add response/i })).not.toBeInTheDocument();
  });

  it('shows add response to moderators when posting is disabled', () => {
    const { hoverCard } = renderComponent(buildThread(), {
      config: { isPostingEnabled: false, hasModerationPrivileges: true },
    });

    expect(within(hoverCard).getByRole('button', { name: /Add response/i })).toBeInTheDocument();
  });

  it('names the endorse, like and follow buttons after what they do', () => {
    const { hoverCard } = renderComponent(buildComment(), {
      endorseIcons: ACTIONS_LIST.find(({ id }) => id === 'answer'),
      voted: true,
      following: true,
    });

    expect(within(hoverCard).getByRole('button', { name: 'Mark as answered' })).toBeInTheDocument();
    expect(within(hoverCard).getByRole('button', { name: 'Unlike' })).toBeInTheDocument();
    expect(within(hoverCard).getByRole('button', { name: 'Unfollow' })).toBeInTheDocument();
  });
});
