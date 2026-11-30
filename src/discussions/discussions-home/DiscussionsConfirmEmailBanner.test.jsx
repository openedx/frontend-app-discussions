import {
  fireEvent, screen, waitFor,
} from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { act } from 'react-dom/test-utils';
import { Context as ResponsiveContext } from 'react-responsive';

import { getConfig, initializeMockApp } from '@edx/frontend-platform';
import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';

import { createTestQueryClient } from '../../tests/queryClient';
import { renderWithProviders } from '../../tests/render';
import { getDiscussionsConfigUrl } from '../data/api';
import { courseConfigQuery } from '../data/apiHooks';
import DiscussionsConfirmEmailBanner from './DiscussionsConfirmEmailBanner';
import messages from './messages';

const courseId = 'course-v1:edX+DemoX+Demo_Course';
let axiosMock;
let queryClient;

function renderComponent() {
  renderWithProviders(
    <ResponsiveContext.Provider value={{ width: 1280 }}>
      <DiscussionsConfirmEmailBanner />
    </ResponsiveContext.Provider>,
    { queryClient, discussionContext: { courseId } },
  );
}

describe('DiscussionsConfirmEmailBanner', () => {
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
  });

  describe('render', () => {
    it('does not show when email is verified', async () => {
      axiosMock.onGet(getDiscussionsConfigUrl(courseId)).reply(200, { isEmailVerified: true });
      await queryClient.fetchQuery(courseConfigQuery(courseId));
      renderComponent();
      expect(screen.queryByRole('alert')).toBeNull();
    });

    describe('when email is unverified', () => {
      let resendEmailUrl;
      beforeEach(async () => {
        resendEmailUrl = `${getConfig().LMS_BASE_URL}/api/send_account_activation_email`;
        axiosMock.onGet(getDiscussionsConfigUrl(courseId)).reply(200, { isEmailVerified: false });
        axiosMock.onPost(resendEmailUrl).reply(200);
        await queryClient.fetchQuery(courseConfigQuery(courseId));
        renderComponent();
      });

      it('shows banner and confirm now button', async () => {
        const banner = await screen.findByRole('alert');
        expect(banner.textContent).toContain('Remember to confirm');
        const confirmButton = await screen.findByRole('button', { name: messages.confirmNowButton.defaultMessage });
        expect(confirmButton).toBeInTheDocument();
      });

      it('opens modal, closes banner, and calls resend email API when confirm now button is clicked', async () => {
        const confirmButton = await screen.findByRole('button', { name: messages.confirmNowButton.defaultMessage });
        await act(async () => {
          fireEvent.click(confirmButton);
        });
        await waitFor(() => {
          expect(screen.getByRole('dialog')).toBeInTheDocument();
          expect(screen.queryByRole('alert')).not.toBeInTheDocument();
          expect(axiosMock.history.post).toHaveLength(1);
          expect(axiosMock.history.post[0].url).toBe(resendEmailUrl);
        });
      });

      it('shows modal header, body, image, and confirm email button and closes modal and banner on click', async () => {
        const confirmButton = await screen.findByRole('button', { name: messages.confirmNowButton.defaultMessage });
        await act(async () => {
          fireEvent.click(confirmButton);
        });
        await waitFor(() => {
          expect(screen.getByText(messages.confirmEmailModalHeader.defaultMessage)).toBeInTheDocument();
          expect(screen.getByText(messages.confirmEmailModalBody.defaultMessage)).toBeInTheDocument();
          expect(screen.getByRole('img', { name: messages.confirmEmailImageAlt.defaultMessage })).toBeInTheDocument();

          const verifyButton = screen.getByRole('button', { name: messages.verifiedConfirmEmailButton.defaultMessage });
          expect(verifyButton).toBeInTheDocument();
          act(() => {
            fireEvent.click(verifyButton);
          });
        });
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
          expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        });
      });
    });
  });
});
