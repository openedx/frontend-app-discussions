import React, { useCallback, useState } from 'react';

import { useIntl } from '@openedx/frontend-base';
import {
  Button,
  Image,
  MarketingModal,
  ModalDialog,
  PageBanner,
} from '@openedx/paragon';

import confirmEmailSVG from '@src/assets/confirm-email.svg';
import { useCourseConfig } from '@src/discussions/data/apiHooks';
import { useSendAccountActivationEmail } from '@src/discussions/posts/data/apiHooks';
import messages from './messages';

const DiscussionsConfirmEmailBanner = () => {
  const intl = useIntl();
  const { mutate: sendAccountActivationEmail } = useSendAccountActivationEmail();
  const { isEmailVerified } = useCourseConfig();
  const [showPageBanner, setShowPageBanner] = useState(!isEmailVerified);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const closePageBanner = useCallback(() => setShowPageBanner(false), [setShowPageBanner]);
  const closeConfirmModal = useCallback(() => setShowConfirmModal(false), [setShowConfirmModal]);
  const openConfirmModal = useCallback(() => setShowConfirmModal(true), [setShowConfirmModal]);

  const handleConfirmNowClick = useCallback(() => {
    sendAccountActivationEmail();
    openConfirmModal();
    closePageBanner();
  }, [sendAccountActivationEmail, openConfirmModal, closePageBanner]);

  const handleVerifiedClick = useCallback(() => {
    closeConfirmModal();
    closePageBanner();
  }, [closeConfirmModal, closePageBanner]);

  if (isEmailVerified) { return null; }

  return (
    <>
      <PageBanner show={showPageBanner} dismissible onDismiss={closePageBanner}>
        {intl.formatMessage(messages.confirmEmailTextReminderBanner, {
          confirmNowButton: (
            <Button
              className="confirm-email-now-button"
              variant="link"
              size="inline"
              onClick={handleConfirmNowClick}
            >
              {intl.formatMessage(messages.confirmNowButton)}
            </Button>
          ),
        })}
      </PageBanner>
      <MarketingModal
        title=""
        isOpen={showConfirmModal}
        onClose={closeConfirmModal}
        hasCloseButton={false}
        className="discussions-portal"
        heroNode={(
          <ModalDialog.Hero className="bg-gray-300">
            <Image
              className="m-auto"
              src={confirmEmailSVG}
              alt={intl.formatMessage(messages.confirmEmailImageAlt)}
            />
          </ModalDialog.Hero>
        )}
        footerNode={(
          <Button className="mx-auto my-3" variant="danger" onClick={handleVerifiedClick}>
            {intl.formatMessage(messages.verifiedConfirmEmailButton)}
          </Button>
        )}
      >
        <h2 className="text-center p-3 h1">{intl.formatMessage(messages.confirmEmailModalHeader)}</h2>
        <p className="text-center">{intl.formatMessage(messages.confirmEmailModalBody)}</p>
      </MarketingModal>
    </>
  );
};

export default DiscussionsConfirmEmailBanner;
