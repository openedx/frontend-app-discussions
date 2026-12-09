import React, { useCallback } from 'react';
import propTypes from 'prop-types';

import { useIntl } from '@openedx/frontend-base';
import { useParams } from 'react-router-dom';

import withPostingRestrictions from '@src/discussions/common/withPostingRestrictions';
import { useContentCreationRateLimited, useShouldShowEmailConfirmation } from '@src/discussions/data/apiHooks';
import { useIsOnTablet, useTotalTopicThreadCount } from '@src/discussions/data/hooks';
import messages from '@src/discussions/messages';
import { usePostsContext } from '@src/discussions/posts/data/PostsContext';
import postMessages from '@src/discussions/posts/post-actions-bar/messages';
import { getTopic, useCourseTopics } from '@src/discussions/topics/data/apiHooks';
import EmptyPage from './EmptyPage';

const getTopicThreadCount = (topic) => (
  topic ? topic.threadCounts.question + topic.threadCounts.discussion : 0
);

const EmptyTopics = ({ openRestrictionDialogue }) => {
  const intl = useIntl();
  const { topicId } = useParams();
  const { showPostEditor } = usePostsContext();
  const isOnTabletorDesktop = useIsOnTablet();
  const hasGlobalThreads = useTotalTopicThreadCount() > 0;
  const courseTopics = useCourseTopics();
  const topicThreadCount = getTopicThreadCount(topicId && getTopic(courseTopics, topicId));
  const shouldShowEmailConfirmation = useShouldShowEmailConfirmation();
  const contentCreationRateLimited = useContentCreationRateLimited();

  const addPost = useCallback(() => {
    if (shouldShowEmailConfirmation || contentCreationRateLimited) {
      openRestrictionDialogue();
    } else {
      showPostEditor();
    }
  }, [shouldShowEmailConfirmation, openRestrictionDialogue, contentCreationRateLimited]);

  let title = messages.emptyTitle;
  let fullWidth = false;
  let subTitle;
  let action;
  let actionText;

  if (!isOnTabletorDesktop) {
    return null;
  }

  if (topicId) {
    if (topicThreadCount > 0) {
      title = messages.noPostSelected;
    } else {
      action = addPost;
      actionText = postMessages.addAPost;
      subTitle = messages.emptyTopic;
      fullWidth = true;
    }
  } else if (hasGlobalThreads) {
    title = messages.noTopicSelected;
  } else {
    action = addPost;
    actionText = postMessages.addAPost;
    subTitle = messages.emptyAllTopics;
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

EmptyTopics.propTypes = {
  openRestrictionDialogue: propTypes.func.isRequired,
};

export default React.memo(withPostingRestrictions(EmptyTopics));
