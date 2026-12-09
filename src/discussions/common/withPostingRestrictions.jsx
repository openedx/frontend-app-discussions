import React, {
  useCallback, useMemo, useState,
} from 'react';
import PropTypes from 'prop-types';

import { useIntl } from '@openedx/frontend-base';

import { useContentCreationRateLimited, useShouldShowEmailConfirmation } from '@src/discussions/data/apiHooks';
import { useAccountActivationEmailStatus, useSendAccountActivationEmail } from '@src/discussions/posts/data/apiHooks';
import { usePostsContext } from '@src/discussions/posts/data/PostsContext';
import postMessages from '@src/discussions/posts/post-actions-bar/messages';
import { Confirmation } from '.';

const withPostingRestrictions = (WrappedComponent) => {
  const EnhancedComponent = ({ onCloseEditor, ...rest }) => {
    const intl = useIntl();
    const [isConfirming, setIsConfirming] = useState(false);
    const shouldShowEmailConfirmation = useShouldShowEmailConfirmation();
    const contentCreationRateLimited = useContentCreationRateLimited();
    const confirmEmailStatus = useAccountActivationEmailStatus();
    const { mutate: sendAccountActivationEmail } = useSendAccountActivationEmail();
    const { hidePostEditor } = usePostsContext();

    const openConfirmation = useCallback(() => {
      setIsConfirming(true);
    }, []);

    const closeConfirmation = useCallback(() => {
      setIsConfirming(false);
      hidePostEditor();
      onCloseEditor?.();
    }, [onCloseEditor]);

    const handleConfirmation = useCallback(() => {
      sendAccountActivationEmail();
    }, [sendAccountActivationEmail]);

    const confirmButtonState = useMemo(() => {
      if (confirmEmailStatus === 'pending') { return 'pending'; }
      if (confirmEmailStatus === 'success') { return 'complete'; }
      return 'primary';
    }, [confirmEmailStatus]);

    return (
      <>
        <WrappedComponent
          {...rest}
          onCloseEditor={onCloseEditor}
          openRestrictionDialogue={openConfirmation}
        />
        {shouldShowEmailConfirmation
         && (
         <Confirmation
           isOpen={isConfirming}
           title={intl.formatMessage(postMessages.confirmEmailTitle)}
           description={intl.formatMessage(postMessages.confirmEmailDescription)}
           onClose={closeConfirmation}
           confirmAction={handleConfirmation}
           closeButtonVariant="tertiary"
           confirmButtonState={confirmButtonState}
           confirmButtonText={intl.formatMessage(postMessages.confirmEmailButton)}
           closeButtonText={intl.formatMessage(postMessages.closeButton)}
           confirmButtonVariant="danger"
         />
         )}
        {contentCreationRateLimited
          && (
          <Confirmation
            isOpen={isConfirming}
            title={intl.formatMessage(postMessages.postLimitTitle)}
            description={intl.formatMessage(postMessages.postLimitDescription)}
            onClose={closeConfirmation}
            closeButtonText={intl.formatMessage(postMessages.closeButton)}
            closeButtonVariant="danger"
          />
          )}
      </>
    );
  };

  EnhancedComponent.propTypes = {
    onCloseEditor: PropTypes.func,
  };

  return EnhancedComponent;
};

export default withPostingRestrictions;
