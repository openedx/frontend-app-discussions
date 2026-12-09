import React from 'react';
import PropTypes from 'prop-types';

import { getTopicsInCategoryIds, useCourseTopics } from '@src/discussions/topics/data/apiHooks';
import TopicGroupBase from './TopicGroupBase';

const LegacyTopicGroup = ({ categoryId }) => {
  const topicsIds = getTopicsInCategoryIds(useCourseTopics(), categoryId);

  return (
    <TopicGroupBase groupId={categoryId} groupTitle={categoryId} topicsIds={topicsIds} />
  );
};

LegacyTopicGroup.propTypes = {
  categoryId: PropTypes.string,
};

LegacyTopicGroup.defaultProps = {
  categoryId: null,
};

export default React.memo(LegacyTopicGroup);
