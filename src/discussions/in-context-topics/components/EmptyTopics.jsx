import React, { useCallback, useContext } from 'react';
import PropTypes from 'prop-types';

import { useParams } from 'react-router-dom';

import { useIntl } from '@openedx/frontend-base';

import DiscussionContext from '@src/discussions/common/context';
import withPostingRestrictions from '@src/discussions/common/withPostingRestrictions';
import { useContentCreationRateLimited, useShouldShowEmailConfirmation } from '@src/discussions/data/apiHooks';
import { useIsOnTablet } from '@src/discussions/data/hooks';
import EmptyPage from '@src/discussions/empty-posts/EmptyPage';
import messages from '@src/discussions/messages';
import { messages as postMessages } from '@src/discussions/posts';
import { useCurrentThreadList } from '@src/discussions/posts/data/apiHooks';
import { usePostsContext } from '@src/discussions/posts/data/PostsContext';
import { getCourseWareThreadsCount, getTotalTopicsThreadsCount, useCourseTopicsV3 } from '@src/discussions/in-context-topics/data/apiHooks';

const EmptyTopics = ({ openRestrictionDialogue }) => {
  const intl = useIntl();
  const { category, topicId } = useParams();
  const isOnTabletorDesktop = useIsOnTablet();
  const { enableInContextSidebar } = useContext(DiscussionContext);
  const { showPostEditor } = usePostsContext();
  const courseTopics = useCourseTopicsV3();
  const courseWareThreadsCount = getCourseWareThreadsCount(courseTopics, category);
  const { totalThreads: topicThreadsCount } = useCurrentThreadList({ enabled: false });
  // hasGlobalThreads is used to determine if there are any post available in courseware and non-courseware topics
  const hasGlobalThreads = getTotalTopicsThreadsCount(courseTopics) > 0;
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
    if (topicThreadsCount > 0) {
      title = messages.noPostSelected;
    } else {
      action = addPost;
      actionText = postMessages.addAPost;
      subTitle = messages.emptyTopic;
      fullWidth = true;
    }
  } else if (category) {
    if (enableInContextSidebar && topicThreadsCount > 0) {
      title = messages.noPostSelected;
    } else if (courseWareThreadsCount > 0) {
      title = messages.noTopicSelected;
    } else {
      action = addPost;
      actionText = postMessages.addAPost;
      subTitle = messages.emptyTopic;
      fullWidth = true;
    }
  } else if (hasGlobalThreads) {
    title = messages.noTopicSelected;
  } else {
    fullWidth = true;
  }

  return (
    <EmptyPage
      title={intl.formatMessage(title)}
      subTitle={subTitle && intl.formatMessage(subTitle)}
      action={action}
      actionText={actionText && intl.formatMessage(actionText)}
      fullWidth={fullWidth}
    />
  );
};

EmptyTopics.propTypes = {
  openRestrictionDialogue: PropTypes.func.isRequired,
};

export default React.memo(withPostingRestrictions(EmptyTopics));
