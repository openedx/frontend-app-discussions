import { screen } from '@testing-library/react';
import { Factory } from 'rosie';

import { camelCaseObject, initializeMockApp, snakeCaseObject } from '@openedx/frontend-base';

import { ThreadType } from '@src/data/constants';
import { createTestQueryClient, seedQueryData } from '@src/tests/queryClient';
import { renderWithProviders } from '@src/tests/render';
import { courseConfigQuery, DEFAULT_CONFIG } from '@src/discussions/data/apiHooks';
import messages from '@src/discussions/post-comments/messages';
import PostCommentsContext from '@src/discussions/post-comments/postCommentsContext';
import EndorsedAlertBanner from './EndorsedAlertBanner';

import '@src/discussions/post-comments/data/__factories__';
import '@src/discussions/posts/data/__factories__';

const courseId = 'course-v1:edX+DemoX+Demo_Course';
let queryClient;

function buildTestContent(type, buildParams) {
  const buildParamsSnakeCase = snakeCaseObject(buildParams);
  return camelCaseObject(Factory.build(type, { ...buildParamsSnakeCase }, null));
}

const renderComponent = (content, postType) => {
  renderWithProviders(
    <PostCommentsContext.Provider value={{
      postType,
    }}
    >
      <EndorsedAlertBanner
        endorsed={content.endorsed}
        endorsedAt={content.endorsedAt}
        endorsedBy={content.endorsedBy}
        endorsedByLabel={content.endorsedByLabel}
      />
    </PostCommentsContext.Provider>,
    { queryClient, route: '/', discussionContext: { courseId } },
  );
};

describe.each([
  {
    label: 'Staff endorsed comment in a question thread',
    type: 'comment',
    postType: ThreadType.QUESTION,
    props: { endorsed: true, endorsedBy: 'test-user', endorsedByLabel: 'Staff' },
    expectText: [messages.answer.defaultMessage, 'Staff'],
  },
  {
    label: 'TA endorsed comment in a question thread',
    type: 'comment',
    postType: ThreadType.QUESTION,
    props: { endorsed: true, endorsedBy: 'test-user', endorsedByLabel: 'Community TA' },
    expectText: [messages.answer.defaultMessage, 'TA'],
  },
  {
    label: 'endorsed comment in a discussion thread',
    type: 'comment',
    postType: ThreadType.DISCUSSION,
    props: { endorsed: true, endorsedBy: 'test-user' },
    expectText: [messages.endorsed.defaultMessage],
  },
])('EndorsedAlertBanner', ({
  label, type, postType, props, expectText,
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
    renderComponent(content, postType);
  });

  it(`should show correct banner for a ${label}`, async () => {
    expectText.forEach(message => {
      expect(screen.queryAllByText(message, { exact: false }).length).toBeGreaterThan(0);
    });
  });
});
