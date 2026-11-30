import React from 'react';

import { screen } from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';

import { initializeMockApp } from '@edx/frontend-platform';
import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';

import { createTestQueryClient } from '../../tests/queryClient';
import { renderWithProviders } from '../../tests/render';
import { getDiscussionsConfigUrl, getDiscussionsSettingsUrl } from '../data/api';
import { courseConfigQuery } from '../data/apiHooks';
import AuthorLabel from './AuthorLabel';

const courseId = 'course-v1:edX+DemoX+Demo_Course';
let queryClient;
let axiosMock;
let container;

function renderComponent(author, authorLabel, linkToProfile, labelColor, enableInContextSidebar) {
  const wrapper = renderWithProviders(
    <AuthorLabel
      author={author}
      authorLabel={authorLabel}
      linkToProfile={linkToProfile}
      labelColor={labelColor}
    />,
    { queryClient, route: '/', discussionContext: { courseId, enableInContextSidebar } },
  );
  container = wrapper.container;
  return container;
}

describe('Author label', () => {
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
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    axiosMock.onGet(getDiscussionsConfigUrl(courseId)).reply(200, {
      has_moderation_privileges: true,
    });
    axiosMock.onGet(getDiscussionsSettingsUrl(courseId)).reply(200, {});
    await queryClient.fetchQuery(courseConfigQuery(courseId));
  });

  describe.each([
    ['anonymous', null, false, ''],
    ['ta_user', 'Community TA', true, 'text-TA-color'],
    ['moderator_user', 'Moderator', true, 'text-TA-color'],
    ['retired__user', null, false, ''],
    ['staff_user', 'Staff', true, 'text-staff-color'],
    ['learner_user', null, false, ''],
  ])('for %s', (author, authorLabel, linkToProfile, labelColor) => {
    it(
      'it has author name text',
      async () => {
        renderComponent(author, authorLabel, linkToProfile, labelColor);
        const authorElement = container.querySelector('[role=heading]');
        const authorName = author.startsWith('retired__user') ? '[Deactivated]' : author;

        expect(authorElement).toHaveTextContent(authorName);
      },
    );

    it(
      `it is "${(!linkToProfile) && 'not'}" clickable when linkToProfile is ${!!linkToProfile} and enableInContextSidebar is false`,
      async () => {
        renderComponent(author, authorLabel, linkToProfile, labelColor, false);

        if (linkToProfile) {
          expect(screen.queryByTestId('learner-posts-link')).toBeInTheDocument();
        } else {
          expect(screen.queryByTestId('learner-posts-link')).not.toBeInTheDocument();
        }
      },
    );

    it(
      'it is not clickable when enableInContextSidebar is true',
      async () => {
        renderComponent(author, authorLabel, linkToProfile, labelColor, true);

        expect(screen.queryByTestId('learner-posts-link')).not.toBeInTheDocument();
      },
    );

    it(
      `it has "${!linkToProfile && 'not'}" label text and label color when linkToProfile is ${!!linkToProfile}`,
      async () => {
        renderComponent(author, authorLabel, linkToProfile, labelColor);
        const authorElement = container.querySelector('[role=heading]');
        const labelParentNode = authorElement.parentNode.parentNode;
        const labelElement = labelParentNode.lastChild.lastChild;
        const label = ['CTA', 'TA', 'Staff'].includes(labelElement.textContent) && labelElement.textContent;

        if (linkToProfile) {
          expect(labelParentNode).toHaveClass(labelColor);
          expect(labelElement).toHaveTextContent(label);
        } else {
          expect(authorElement.parentNode.lastChild).not.toHaveTextContent(label, { exact: true });
          expect(authorElement.parentNode).not.toHaveClass(labelColor, { exact: true });
        }
      },
    );
  });
});
