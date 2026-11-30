import React, { useCallback, useContext } from 'react';
import PropTypes from 'prop-types';

import { useParams } from 'react-router-dom';

import { useIntl } from '@edx/frontend-platform/i18n';

import DiscussionContext from '../../common/context';
import withPostingRestrictions from '../../common/withPostingRestrictions';
import { useContentCreationRateLimited, useShouldShowEmailConfirmation } from '../../data/apiHooks';
import { useIsOnTablet } from '../../data/hooks';
import EmptyPage from '../../empty-posts/EmptyPage';
import messages from '../../messages';
import { messages as postMessages } from '../../posts';
import { useCurrentThreadList } from '../../posts/data/apiHooks';
import { usePostsContext } from '../../posts/data/PostsContext';
import { getCourseWareThreadsCount, getTotalTopicsThreadsCount, useCourseTopicsV3 } from '../data/apiHooks';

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
