import { useCallback, useMemo } from 'react';

import SearchInfo from '@src/components/SearchInfo';
import { useCourseConfig } from '@src/discussions/data/apiHooks';
import NoResults from '@src/discussions/posts/NoResults';
import { handleKeyDown } from '@src/discussions/utils';
import { useParams } from '@src/routing';
import { getNonCoursewareTopics, useCourseTopics } from './data/apiHooks';
import { useLegacyTopicFilter, useTopicsContext } from './data/TopicsContext';
import LegacyTopicGroup from './topic-group/LegacyTopicGroup';
import Topic from './topic-group/topic/Topic';
import countFilteredTopics from './utils';

const CourseWideTopics = () => {
  const { category } = useParams();
  const filter = useLegacyTopicFilter();
  const { topics, nonCoursewareIds } = useCourseTopics();
  const nonCoursewareTopics = useMemo(
    () => getNonCoursewareTopics({ topics, nonCoursewareIds }),
    [topics, nonCoursewareIds],
  );

  const filteredNonCoursewareTopics = useMemo(() => (
    nonCoursewareTopics.filter(item => (
      filter ? item.name.toLowerCase().includes(filter) : true
    ))), [nonCoursewareTopics, filter]);

  return (nonCoursewareTopics && category === undefined)
    && filteredNonCoursewareTopics.map((topic, index) => (
      <Topic
        topicId={topic.id}
        key={topic.id}
        index={index}
        showDivider={(filteredNonCoursewareTopics.length - 1) !== index}
      />
    ));
};

const LegacyCoursewareTopics = () => {
  const { category } = useParams();
  const { categoryIds: categories } = useCourseTopics();

  const filteredCategories = useMemo(() => (
    categories.filter(cat => (category ? cat === category : true))
  ), [categories, category]);

  return filteredCategories?.map(
    categoryId => (
      <LegacyTopicGroup
        categoryId={categoryId}
        key={categoryId}
      />
    ),
  );
};

const TopicsView = () => {
  const { provider } = useCourseConfig();
  const { setLegacyFilter } = useTopicsContext();
  const topicFilter = useLegacyTopicFilter();
  const {
    topics, nonCoursewareIds, categoryIds, topicsInCategory, isLoading, isSuccess,
  } = useCourseTopics();

  const handleOnClear = useCallback(() => {
    setLegacyFilter('');
  }, []);

  const filteredTopicsCount = useMemo(() => countFilteredTopics(
    {
      topics, nonCoursewareIds, categoryIds, topicsInCategory,
    },
    topicFilter,
    provider,
  ), [topics, nonCoursewareIds, categoryIds, topicsInCategory, topicFilter, provider]);

  return (
    <div className="discussion-topics d-flex flex-column h-100" data-testid="topics-view">
      {topicFilter && (
        <SearchInfo
          text={topicFilter}
          count={filteredTopicsCount}
          isLoading={isLoading}
          onClear={handleOnClear}
        />
      )}
      <div className="list-group list-group-flush flex-fill" onKeyDown={e => handleKeyDown(e)}>
        <ul className="list-unstyled mb-0">
          <CourseWideTopics />
          <LegacyCoursewareTopics />
        </ul>
      </div>
      {
        filteredTopicsCount === 0
        && isSuccess
        && topicFilter !== ''
        && <NoResults />
      }
    </div>
  );
};

export default TopicsView;
