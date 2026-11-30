import React, { useCallback } from 'react';
import propTypes from 'prop-types';

import { useIntl } from '@edx/frontend-platform/i18n';

import withPostingRestrictions from '../common/withPostingRestrictions';
import { useContentCreationRateLimited, useShouldShowEmailConfirmation } from '../data/apiHooks';
import { useIsOnTablet } from '../data/hooks';
import messages from '../messages';
import { useCurrentThreadList } from '../posts/data/apiHooks';
import { usePostsContext } from '../posts/data/PostsContext';
import postMessages from '../posts/post-actions-bar/messages';
import EmptyPage from './EmptyPage';

const EmptyPosts = ({ subTitleMessage, openRestrictionDialogue }) => {
  const intl = useIntl();
  const isOnTabletorDesktop = useIsOnTablet();
  const { isFiltered, showPostEditor } = usePostsContext();
  const { totalThreads } = useCurrentThreadList({ enabled: false });
  const shouldShowEmailConfirmation = useShouldShowEmailConfirmation();
  const contentCreationRateLimited = useContentCreationRateLimited();

  const addPost = useCallback(() => {
    if (shouldShowEmailConfirmation || contentCreationRateLimited) {
      openRestrictionDialogue();
    } else {
      showPostEditor();
    }
  }, [shouldShowEmailConfirmation, openRestrictionDialogue, contentCreationRateLimited]);

  let title = messages.noPostSelected;
  let subTitle = null;
  let action = null;
  let actionText = null;
  let fullWidth = false;

  const isEmpty = [0, null].includes(totalThreads) && !isFiltered;

  if (!(isOnTabletorDesktop || isEmpty)) {
    return null;
  } if (isEmpty) {
    subTitle = subTitleMessage;
    title = messages.emptyTitle;
    action = addPost;
    actionText = postMessages.addAPost;
    fullWidth = true;
  }

  return (
    <EmptyPage
      title={intl.formatMessage(title)}
      subTitle={subTitle ? intl.formatMessage(subTitle) : null}
      action={action}
      actionText={actionText ? intl.formatMessage(actionText) : null}
      fullWidth={fullWidth}
    />
  );
};

EmptyPosts.propTypes = {
  subTitleMessage: propTypes.shape({
    id: propTypes.string,
    defaultMessage: propTypes.string,
    description: propTypes.string,
  }).isRequired,
  openRestrictionDialogue: propTypes.func.isRequired,
};

export default React.memo(withPostingRestrictions(EmptyPosts));
