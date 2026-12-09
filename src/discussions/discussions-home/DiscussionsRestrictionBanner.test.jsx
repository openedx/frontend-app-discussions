import { initializeMockApp } from '@openedx/frontend-base';
import { screen } from '@testing-library/react';

import { createTestQueryClient, seedQueryData } from '@src/tests/queryClient';
import { renderWithProviders } from '@src/tests/render';
import { courseConfigQuery, DEFAULT_CONFIG } from '@src/discussions/data/apiHooks';
import messages from '@src/discussions/messages';
import DiscussionsRestrictionBanner from './DiscussionsRestrictionBanner';

let container;
const courseId = 'course-v1:edX+DemoX+Demo_Course';
let activeStartDate = new Date();
activeStartDate.setDate(activeStartDate.getDate() - 2);
let activeEndDate = new Date();
activeEndDate.setDate(activeEndDate.getDate() + 2);
activeStartDate = activeStartDate.toISOString();
activeEndDate = activeEndDate.toISOString();

const getConfigData = (isPostingEnabled) => ({
  id: 'course-v1:edX+DemoX+Demo_Course',
  userRoles: ['Admin', 'Student'],
  hasModerationPrivileges: false,
  isGroupTa: false,
  isUserAdmin: false,
  isPostingEnabled,
});

function renderComponent(queryClient) {
  const wrapper = renderWithProviders(
    <DiscussionsRestrictionBanner />,
    { queryClient, discussionContext: { courseId } },
  );
  container = wrapper.container;
  return container;
}

describe('Discussions Restriction Banner', () => {
  beforeEach(async () => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username: 'abc123',
        administrator: false,
        roles: ['Student'],
      },
    });
  });

  test.each([
    { isPostingEnabled: false, visibility: true },
    { isPostingEnabled: true, visibility: false },
  ])('Test Discussions Restriction is visible on app load if posting is disabled', async ({ isPostingEnabled, visibility }) => {
    const queryClient = createTestQueryClient();
    seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, {
      ...DEFAULT_CONFIG,
      ...getConfigData(isPostingEnabled),
    });
    renderComponent(queryClient);
    if (visibility) {
      const element = await screen.findByRole('alert');
      expect(element).toBeInTheDocument();
      expect(element).toHaveTextContent(messages.blackoutDiscussionInformation.defaultMessage);
    } else {
      const element = await screen.queryByRole('alert');
      expect(element).not.toBeInTheDocument();
    }
  });
});
