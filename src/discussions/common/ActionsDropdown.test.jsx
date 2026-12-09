import {
  fireEvent, screen, waitFor,
} from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { act } from 'react-dom/test-utils';
import { Factory } from 'rosie';

import {
  camelCaseObject, getAuthenticatedHttpClient, initializeMockApp, logError, snakeCaseObject,
} from '@openedx/frontend-base';

import { ContentActions } from '@src/data/constants';
import { createTestQueryClient, seedQueryData } from '@src/tests/queryClient';
import { renderWithProviders } from '@src/tests/render';
import { getCourseConfigApiUrl } from '@src/discussions/data/api';
import { courseConfigQuery, DEFAULT_CONFIG } from '@src/discussions/data/apiHooks';
import messages from '@src/discussions/messages';
import PostCommentsContext from '@src/discussions/post-comments/postCommentsContext';
import { ACTIONS_LIST } from '@src/discussions/utils';
import ActionsDropdown from './ActionsDropdown';

import '@src/discussions/post-comments/data/__factories__';
import '@src/discussions/posts/data/__factories__';

jest.mock('@openedx/frontend-base', () => ({
  ...jest.requireActual('@openedx/frontend-base'),
  logError: jest.fn(),
}));

let queryClient;
let axiosMock;
const courseId = 'course-v1:edX+TestX+Test_Course';
const discussionThreadId = 'thread-1';
const questionThreadId = 'thread-2';
let discussionThread;
let questionThread;
let comment;

const buildTestContent = (buildParams, testMeta) => {
  const buildParamsSnakeCase = snakeCaseObject(buildParams);
  discussionThread = Factory.build('thread', { ...buildParamsSnakeCase, id: discussionThreadId }, null);
  questionThread = Factory.build('thread', { ...buildParamsSnakeCase, id: questionThreadId }, null);
  comment = Factory.build('comment', { ...buildParamsSnakeCase, thread_id: discussionThreadId }, null);

  return {
    discussion: {
      testFor: 'discussion threads',
      ...camelCaseObject(discussionThread),
      ...testMeta,
    },
    question: {
      testFor: 'question threads',
      ...camelCaseObject(questionThread),
      ...testMeta,
    },
    comment: {
      testFor: 'comments',
      type: 'discussion',
      ...camelCaseObject(comment),
      ...testMeta,
    },
  };
};

const canPerformActionTestData = ACTIONS_LIST.flatMap(({
  id, action, conditions, label: { defaultMessage },
}) => {
  const buildParams = { editable_fields: [action] };

  if (conditions) {
    Object.entries(conditions).forEach(([conditionKey, conditionValue]) => {
      buildParams[conditionKey] = conditionValue;
    });
  }

  const testContent = buildTestContent(buildParams, { label: defaultMessage, action });

  switch (id) {
    case 'answer':
    case 'unanswer':
      return [testContent.question];
    case 'endorse':
    case 'unendorse':
      return [testContent.comment, testContent.discussion];
    default:
      return [testContent.discussion, testContent.question, testContent.comment];
  }
});

const canNotPerformActionTestData = ACTIONS_LIST.flatMap(({ action, conditions, label: { defaultMessage } }) => {
  const label = defaultMessage;

  if (!conditions) {
    const content = buildTestContent({ editable_fields: [] }, { reason: 'field is not editable', label: defaultMessage });
    return [content.discussion, content.question, content.comment];
  }

  const reversedConditions = Object.fromEntries(Object.entries(conditions).map(([key, value]) => [key, !value]));

  const content = {
    // can edit field, but doesn't pass conditions
    ...buildTestContent({
      editable_fields: [action],
      ...reversedConditions,
    }, { reason: 'field is editable but does not pass condition', label, action }),

    // passes conditions, but can't edit field
    ...(action === ContentActions.DELETE ? {} : buildTestContent({
      editable_fields: [],
      ...conditions,
    }, { reason: 'passes conditions but field is not editable', label, action })),

    // can't edit field, and doesn't pass conditions
    ...buildTestContent({
      editable_fields: [],
      ...reversedConditions,
    }, { reason: 'can not edit field and does not match conditions', label, action }),
  };

  return [content.discussion, content.question, content.comment];
});

// Everything but the render options is the thread or comment.
const renderComponent = ({
  postId = '',
  disabled = false,
  actionHandlers = {},
  enableInContextSidebar = false,
  ...content
} = {}) => {
  const { closed = false, type = 'discussion' } = content;
  renderWithProviders(
    <PostCommentsContext.Provider value={{
      isClosed: closed,
      postType: type,
      postId,
    }}
    >
      <ActionsDropdown
        content={content}
        disabled={disabled}
        actionHandlers={actionHandlers}
      />
    </PostCommentsContext.Provider>,
    { queryClient, discussionContext: { courseId, enableInContextSidebar } },
  );
};

const findOpenActionsDropdownButton = async () => (
  screen.findByRole('button', { name: messages.actionsAlt.defaultMessage })
);

describe('ActionsDropdown', () => {
  beforeEach(async () => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username: 'abc123',
        administrator: false,
        roles: [],
      },
    });
    queryClient = createTestQueryClient();
    Factory.resetAll();
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());

    axiosMock.onGet(`${getCourseConfigApiUrl()}${courseId}/`)
      .reply(200, { isPostingEnabled: true });

    await queryClient.fetchQuery(courseConfigQuery(courseId));
  });

  it.each(Object.values(buildTestContent()))('can open drop down if enabled', async (commentOrPost) => {
    renderComponent({ ...commentOrPost });

    const openButton = await findOpenActionsDropdownButton();
    await act(async () => {
      fireEvent.click(openButton);
    });

    await waitFor(() => expect(screen.queryByTestId('actions-dropdown-modal-popup')).toBeInTheDocument());
  });

  it.each(Object.values(buildTestContent()))('can not open drop down if disabled', async (commentOrPost) => {
    renderComponent({ ...commentOrPost, disabled: true });

    const openButton = await findOpenActionsDropdownButton();
    await act(async () => {
      fireEvent.click(openButton);
    });

    await waitFor(() => expect(screen.queryByTestId('actions-dropdown-modal-popup')).not.toBeInTheDocument());
  });

  it('copy link action should be visible on posts', async () => {
    const discussionObject = buildTestContent({ editable_fields: ['copy_link'] }).discussion;
    renderComponent({ ...camelCaseObject(discussionObject) });

    const openButton = await findOpenActionsDropdownButton();
    await act(async () => {
      fireEvent.click(openButton);
    });

    await waitFor(() => expect(screen.queryByText('Copy link')).toBeInTheDocument());
  });

  it('copy link action should not be visible on a comment', async () => {
    const commentObject = buildTestContent().comment;
    renderComponent({ ...camelCaseObject(commentObject) });

    const openButton = await findOpenActionsDropdownButton();
    await act(async () => {
      fireEvent.click(openButton);
    });

    await waitFor(() => expect(screen.queryByText('Copy link')).not.toBeInTheDocument());
  });

  it('should close the dropdown when pressing escape', async () => {
    const discussionObject = buildTestContent({ editable_fields: ['copy_link'] }).discussion;
    renderComponent({ ...camelCaseObject(discussionObject) });

    const openButton = await findOpenActionsDropdownButton();
    await act(async () => {
      fireEvent.click(openButton);
    });

    await waitFor(() => expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument());

    await act(async () => {
      fireEvent.keyDown(document.body, { key: 'Escape', code: 'Escape' });
    });

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Copy link' })).toBeNull());
  });

  describe.each(canPerformActionTestData)('Actions', ({
    testFor, action, label, ...commentOrPost
  }) => {
    describe(`for ${testFor}`, () => {
      it(`can "${label}" when allowed`, async () => {
        const mockHandler = jest.fn();
        renderComponent({ ...commentOrPost, actionHandlers: { [action]: mockHandler } });

        const openButton = await findOpenActionsDropdownButton();
        await act(async () => {
          fireEvent.click(openButton);
        });

        await waitFor(() => expect(screen.queryByText(label))
          .toBeInTheDocument());

        await act(async () => {
          fireEvent.click(screen.queryByText(label));
        });
        expect(mockHandler).toHaveBeenCalled();
      });
    });
  });

  describe.each(canNotPerformActionTestData)('Actions', ({
    testFor, action, label, reason, ...commentOrPost
  }) => {
    describe(`for ${testFor}`, () => {
      it(`can't "${label}" when ${reason}`, async () => {
        renderComponent({ ...commentOrPost });

        const openButton = await findOpenActionsDropdownButton();
        await act(async () => {
          fireEvent.click(openButton);
        });

        await waitFor(() => expect(screen.queryByText(label)).not.toBeInTheDocument());
      });
    });
  });

  it('applies in-context-sidebar class in the sidebar', async () => {
    const discussionObject = buildTestContent().discussion;

    renderComponent({ ...camelCaseObject(discussionObject), enableInContextSidebar: true });

    const openButton = await findOpenActionsDropdownButton();
    await act(async () => {
      fireEvent.click(openButton);
    });

    const dropdown = screen.getByTestId('actions-dropdown-modal-popup').closest('.actions-dropdown');
    expect(dropdown).toHaveClass('in-context-sidebar');
  });

  it('does not apply in-context-sidebar class in the main app', async () => {
    const discussionObject = buildTestContent().discussion;

    renderComponent({ ...camelCaseObject(discussionObject) });

    const openButton = await findOpenActionsDropdownButton();
    await act(async () => {
      fireEvent.click(openButton);
    });

    const dropdown = screen.getByTestId('actions-dropdown-modal-popup').closest('.actions-dropdown');
    expect(dropdown).not.toHaveClass('in-context-sidebar');
  });

  it('calls logError for unknown action', async () => {
    const discussionObject = buildTestContent().discussion;

    logError.mockClear();

    renderComponent({
      ...discussionObject,
      actionHandlers: {
        [ContentActions.EDIT_CONTENT]: jest.fn(),
      },
    });

    const openButton = await findOpenActionsDropdownButton();
    await act(async () => {
      fireEvent.click(openButton);
    });

    const copyLinkButton = await screen.findByText('Copy link');
    await act(async () => {
      fireEvent.click(copyLinkButton);
    });

    expect(logError).toHaveBeenCalledWith('Unknown or unimplemented action copy_link');
  });

  describe('posting restrictions', () => {
    it('removes edit action when posting is disabled', async () => {
      const discussionObject = buildTestContent({
        editable_fields: ['raw_body'],
      }).discussion;

      seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, { ...DEFAULT_CONFIG, isPostingEnabled: false });

      renderComponent({ ...discussionObject });

      const openButton = await findOpenActionsDropdownButton();
      await act(async () => {
        fireEvent.click(openButton);
      });

      await waitFor(() => {
        expect(screen.queryByText('Edit')).not.toBeInTheDocument();
      });
    });

    it('keeps edit action when posting is enabled', async () => {
      const discussionObject = buildTestContent({
        editable_fields: ['raw_body'],
      }).discussion;

      seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, { ...DEFAULT_CONFIG, isPostingEnabled: true });

      renderComponent({ ...discussionObject });

      const openButton = await findOpenActionsDropdownButton();
      await act(async () => {
        fireEvent.click(openButton);
      });

      await waitFor(() => {
        expect(screen.queryByText('Edit')).toBeInTheDocument();
      });
    });
  });
});
