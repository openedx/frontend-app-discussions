import React, {
  useCallback, useContext, useMemo,
} from 'react';

import { Spinner } from '@openedx/paragon';

import { useIntl } from '@openedx/frontend-base';

import { Routes } from '@src/data/constants';
import DiscussionContext from '@src/discussions/common/context';
import PostsList from '@src/discussions/posts/PostsList';
import { discussionsPath, handleKeyDown } from '@src/discussions/utils';
import { useLocation } from '@src/routing';
import {
  getArchivedTopic, getSubsection, getSubsectionUnits, useCourseTopicsV3,
} from './data/apiHooks';
import { BackButton, NoResults } from './components';
import messages from './messages';
import { Topic } from './topic';

const TopicPostsView = () => {
  const intl = useIntl();
  const location = useLocation();
  const {
    basePath, courseId, topicId, category,
  } = useContext(DiscussionContext);
  const courseTopics = useCourseTopicsV3();
  const {
    units, nonCoursewareTopics, isLoading: topicsInProgress, isSuccess,
  } = courseTopics;
  const selectedSubsectionUnits = getSubsectionUnits(courseTopics, category);
  const selectedSubsection = getSubsection(courseTopics, category);
  const selectedArchivedTopic = getArchivedTopic(courseTopics, topicId);

  const selectedUnit = useMemo(() => (
    units?.find(unit => unit.id === topicId)
  ), [units, topicId]);

  const selectedNonCoursewareTopic = useMemo(() => (
    nonCoursewareTopics?.find(topic => topic.id === topicId)
  ), [nonCoursewareTopics, topicId]);

  const backButtonPath = useCallback(() => {
    const path = selectedUnit ? Routes.TOPICS.CATEGORY : Routes.TOPICS.ALL;
    const params = selectedUnit ? { courseId, category: selectedUnit?.parentId } : { courseId };
    return discussionsPath(basePath, path, params)(location);
  }, [selectedUnit, basePath]);

  return (
    <div className="discussion-posts d-flex flex-column h-100">
      {topicId ? (
        <BackButton
          loading={topicsInProgress}
          path={backButtonPath()}
          title={selectedUnit?.name || selectedNonCoursewareTopic?.name || selectedArchivedTopic?.name
            || intl.formatMessage(messages.unnamedTopic)}
        />
      ) : (
        <BackButton
          loading={topicsInProgress}
          path={discussionsPath(basePath, Routes.TOPICS.ALL, { courseId })(location)}
          title={selectedSubsection?.displayName || intl.formatMessage(messages.unnamedSubsection)}
        />
      )}
      <div className="border-bottom border-light-400" />
      <div className="list-group list-group-flush flex-fill" onKeyDown={e => handleKeyDown(e)}>
        {topicId ? (
          <PostsList parentIsLoading={topicsInProgress} />
        ) : (
          selectedSubsectionUnits?.length > 0 && (
            <ul className="list-unstyled mb-0">
              {selectedSubsectionUnits.map((unit) => (
                <Topic
                  key={unit.id}
                  topic={unit}
                />
              ))}
            </ul>
          )
        )}
        {(category && selectedSubsectionUnits.length === 0 && isSuccess) && (
          <NoResults />
        )}
        {(category && topicsInProgress) && (
          <div className="d-flex justify-content-center p-4">
            <Spinner animation="border" variant="primary" size="lg" />
          </div>
        )}
      </div>
    </div>
  );
};

export default React.memo(TopicPostsView);
