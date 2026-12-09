import React, { useCallback } from 'react';
import propTypes from 'prop-types';

import { useIntl } from '@openedx/frontend-base';

import withPostingRestrictions from '@src/discussions/common/withPostingRestrictions';
import { useContentCreationRateLimited, useShouldShowEmailConfirmation } from '@src/discussions/data/apiHooks';
import { useIsOnTablet } from '@src/discussions/data/hooks';
import messages from '@src/discussions/messages';
import { useCurrentThreadList } from '@src/discussions/posts/data/apiHooks';
import { usePostsContext } from '@src/discussions/posts/data/PostsContext';
import postMessages from '@src/discussions/posts/post-actions-bar/messages';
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
