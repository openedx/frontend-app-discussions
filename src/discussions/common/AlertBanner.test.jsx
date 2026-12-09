import { screen } from '@testing-library/react';
import { Factory } from 'rosie';

import { camelCaseObject, initializeMockApp, snakeCaseObject } from '@openedx/frontend-base';

import { ThreadType } from '@src/data/constants';
import { createTestQueryClient, seedQueryData } from '@src/tests/queryClient';
import { renderWithProviders } from '@src/tests/render';
import { courseConfigQuery, DEFAULT_CONFIG } from '@src/discussions/data/apiHooks';
import messages from '@src/discussions/post-comments/messages';
import AlertBanner from './AlertBanner';

import '@src/discussions/post-comments/data/__factories__';
import '@src/discussions/posts/data/__factories__';

const courseId = 'course-v1:edX+TestX+Test_Course';
let queryClient;

function buildTestContent(type, buildParams) {
  const buildParamsSnakeCase = snakeCaseObject(buildParams);
  return camelCaseObject(Factory.build(type, { ...buildParamsSnakeCase }, null));
}

function renderComponent(
  content,
) {
  renderWithProviders(
    <AlertBanner
      author={content.author}
      abuseFlagged={content.abuseFlagged}
      lastEdit={content.lastEdit}
      closed={content.closed}
      closedBy={content.closedBy}
      closeReason={content.closeReason}
      editByLabel={content.editByLabel}
      closedByLabel={content.closedByLabel}
    />,
    { queryClient, route: '/', discussionContext: { courseId } },
  );
}

describe.each([
  {
    label: 'flagged comment',
    type: 'comment',
    postType: ThreadType.QUESTION,
    props: { abuseFlagged: true },
    expectText: [messages.abuseFlaggedMessage.defaultMessage],
  },
  {
    label: 'flagged thread',
    type: 'thread',
    postType: null,
    props: { abuseFlagged: true },
    expectText: [messages.abuseFlaggedMessage.defaultMessage],
  },
  {
    label: 'edited content',
    type: 'thread',
    postType: null,
    props: { closed: false, last_edit: { reason: 'test-reason', editorUsername: 'editor-user' } },
    expectText: [messages.editedBy.defaultMessage, messages.reason.defaultMessage, 'editor-user', 'test-reason'],
  },
  {
    label: 'closed post',
    type: 'thread',
    postType: null,
    props: { closed: true, closeReason: 'test-close-reason', closedBy: 'closing-user' },
    expectText: [messages.closedBy.defaultMessage, 'closing-user', 'test-close-reason'],
  },
])('AlertBanner', ({
  label, type, props, expectText,
}) => {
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
    seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, {
      ...DEFAULT_CONFIG,
      hasModerationPrivileges: true,
    });
    const content = buildTestContent(type, props);
    renderComponent(content);
  });

  it(`should show correct banner for a ${label}`, async () => {
    expectText.forEach(message => {
      expect(screen.queryAllByText(message, { exact: false }).length).toBeGreaterThan(0);
    });
  });
});
