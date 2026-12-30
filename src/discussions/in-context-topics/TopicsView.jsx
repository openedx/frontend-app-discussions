import { useCallback, useEffect, useMemo } from 'react';

import { Spinner } from '@openedx/paragon';
import classNames from 'classnames';
import isEmpty from 'lodash/isEmpty';

import SearchInfo from '@src/components/SearchInfo';
import { usePostsContext } from '@src/discussions/posts/data/PostsContext';
import NoResults from '@src/discussions/posts/NoResults';
import { useInContextTopicFilter, useTopicsContext } from '@src/discussions/topics/data/TopicsContext';
import { handleKeyDown } from '@src/discussions/utils';
import { getFilteredTopics, useCourseTopicsV3 } from './data/apiHooks';
import { ArchivedBaseGroup, SectionBaseGroup, Topic } from './topic';

const TopicsList = () => {
  const {
    coursewareTopics, nonCoursewareTopics, archivedTopics, isLoading,
  } = useCourseTopicsV3();

  const renderNonCoursewareTopics = useMemo(() => (
    nonCoursewareTopics?.map((topic, index) => (
      <Topic
        key={topic.id}
        topic={topic}
        showDivider={(nonCoursewareTopics.length - 1) !== index}
      />
    ))
  ), [nonCoursewareTopics]);

  const renderCoursewareTopics = useMemo(() => (
    coursewareTopics?.map((topic, index) => (
      <SectionBaseGroup
        key={topic.id}
        section={topic?.children}
        sectionId={topic.id}
        sectionTitle={topic.displayName}
        showDivider={(coursewareTopics.length - 1) !== index}
      />
    ))
  ), [coursewareTopics]);

  return (
    <>
      <ul className="list-unstyled mb-0">
        {renderNonCoursewareTopics}
        {renderCoursewareTopics}
        {!isEmpty(archivedTopics) && (
          <ArchivedBaseGroup
            archivedTopics={archivedTopics}
            showDivider={(!isEmpty(nonCoursewareTopics) || !isEmpty(coursewareTopics))}
          />
        )}
      </ul>
      {isLoading && (
        <div className="d-flex justify-content-center p-4">
          <Spinner animation="border" variant="primary" size="lg" />
        </div>
      )}
    </>
  );
};

const TopicsView = () => {
  const { setInContextFilter } = useTopicsContext();
  const topicFilter = useInContextTopicFilter();
  const {
    topics, units, nonCoursewareTopics, isLoading, isSuccess,
  } = useCourseTopicsV3();
  const filteredTopics = useMemo(
    () => getFilteredTopics({ units, nonCoursewareTopics }, topicFilter),
    [units, nonCoursewareTopics, topicFilter],
  );
  const { isFiltered: isPostsFiltered, clearFilter, clearSort } = usePostsContext();

  useEffect(() => {
    if (isPostsFiltered) {
      clearFilter();
      clearSort();
    }
  }, [isPostsFiltered]);

  const handleOnClear = useCallback(() => {
    setInContextFilter('');
  }, []);

  return (
    <div className="d-flex flex-column h-100" data-testid="inContext-topics-view">
      {topicFilter && (
        <>
          <SearchInfo
            text={topicFilter}
            count={filteredTopics.length}
            isLoading={isLoading}
            onClear={handleOnClear}
          />
          {filteredTopics.length === 0 && isSuccess && <NoResults />}
        </>
      )}
      <div
        className={classNames('list-group list-group-flush flex-fill', {
          'justify-content-center': isLoading && isEmpty(topics),
        })}
        onKeyDown={e => handleKeyDown(e)}
      >
        {topicFilter ? (
          <ul className="list-unstyled mb-0">
            {filteredTopics?.map((topic) => (
              <Topic
                key={topic.id}
                topic={topic}
              />
            ))}
          </ul>
        ) : (
          <TopicsList />
        )}
      </div>
    </div>
  );
};

export default TopicsView;
