import React, { useContext, useMemo } from 'react';
import PropTypes from 'prop-types';

import { useIntl } from '@openedx/frontend-base';

import { Routes } from '@src/data/constants';
import DiscussionContext from '@src/discussions/common/context';
import { discussionsPath } from '@src/discussions/utils';
import { getTopicsById, useCourseTopics } from '@src/discussions/topics/data/apiHooks';
import { useLegacyTopicFilter } from '@src/discussions/topics/data/TopicsContext';
import messages from '@src/discussions/topics/messages';
import { Link } from '@src/routing';
import Topic from './topic/Topic';

const TopicGroupBase = ({
  groupId,
  groupTitle,
  linkToGroup,
  topicsIds,
}) => {
  const intl = useIntl();
  const { basePath, courseId } = useContext(DiscussionContext);
  const filter = useLegacyTopicFilter();
  const { topics: topicsById } = useCourseTopics();
  const topics = useMemo(
    () => getTopicsById({ topics: topicsById }, topicsIds),
    [topicsById, topicsIds],
  );
  const hasTopics = topics.length > 0;
  const { pathname } = discussionsPath(basePath, Routes.TOPICS.CATEGORY, {
    courseId,
    category: groupId,
  })();

  const matchesFilter = useMemo(() => (
    filter ? groupTitle?.toLowerCase().includes(filter) : true
  ), [filter, groupTitle]);

  const filteredTopicElements = useMemo(() => (
    topics.filter(topic => (
      filter ? (topic.name.toLowerCase().includes(filter) || matchesFilter) : true
    ))
  ), [topics, filter, matchesFilter]);

  const hasFilteredSubtopics = (filteredTopicElements.length > 0);

  const renderFilteredTopics = useMemo(() => {
    if (!hasFilteredSubtopics) {
      return null;
    }

    return (
      filteredTopicElements.map((topic, index) => (
        <Topic
          topicId={topic.id}
          key={topic.id}
          index={index}
          showDivider={(filteredTopicElements.length - 1) !== index}
        />
      ))
    );
  }, [filteredTopicElements]);

  if (!hasTopics || (!matchesFilter && !hasFilteredSubtopics)) {
    return null;
  }

  return (
    <li
      className="discussion-topic-group d-flex flex-column text-primary-500"
      data-category-id={groupId}
      data-testid="topic-group"
    >
      <div className="pt-2.5 px-4 font-weight-bold">
        {linkToGroup && groupId ? (
          <Link
            className="text-decoration-none text-primary-500"
            to={pathname}
          >
            {groupTitle}
          </Link>
        ) : (
          groupTitle || intl.formatMessage(messages.unnamedTopicCategories)
        )}
      </div>
      {renderFilteredTopics && (
        <ul className="list-unstyled mb-0">
          {renderFilteredTopics}
        </ul>
      )}
    </li>
  );
};

TopicGroupBase.propTypes = {
  groupId: PropTypes.string.isRequired,
  groupTitle: PropTypes.string.isRequired,
  topicsIds: PropTypes.arrayOf(PropTypes.string).isRequired,
  linkToGroup: PropTypes.bool,
};

TopicGroupBase.defaultProps = {
  linkToGroup: true,
};

export default React.memo(TopicGroupBase);
