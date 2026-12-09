import React, { useCallback, useContext, useMemo } from 'react';

import { useParams } from 'react-router-dom';

import { Routes } from '@src/data/constants';
import DiscussionContext from '@src/discussions/common/context';
import {
  getNonCoursewareTopics,
  getTopic,
  getTopicsInCategory,
  useCourseTopics,
} from '@src/discussions/topics/data/apiHooks';
import { discussionsPath } from '@src/discussions/utils';
import BreadcrumbDropdown from './BreadcrumbDropdown';

const LegacyBreadcrumbMenu = () => {
  const {
    courseId,
    category,
    topicId: currentTopicId,
  } = useParams();
  const { basePath } = useContext(DiscussionContext);
  const courseTopics = useCourseTopics();
  const currentTopic = getTopic(courseTopics, currentTopicId);
  const currentCategory = category || currentTopic?.categoryId;
  const decodedCurrentCategory = String(currentCategory).replace('%23', '#');
  const topicsInCategory = useMemo(
    () => getTopicsInCategory(courseTopics, decodedCurrentCategory),
    [courseTopics.topicsInCategory, courseTopics.topics, decodedCurrentCategory],
  );
  const nonCoursewareTopics = useMemo(
    () => getNonCoursewareTopics(courseTopics),
    [courseTopics.nonCoursewareIds, courseTopics.topics],
  );
  const categories = courseTopics.categoryIds;
  const isNonCoursewareTopic = currentTopic && !currentCategory;

  const nonCoursewareItemLabel = useCallback((item) => (
    item?.name
  ), []);

  const nonCoursewareActive = useCallback((topic) => (
    topic?.id === currentTopicId
  ), [currentTopicId]);

  const nonCoursewareItemPath = useCallback((topic) => (
    discussionsPath(basePath, Routes.TOPICS.TOPIC, {
      courseId,
      topicId: topic.id,
    })
  ), [basePath, courseId]);

  const coursewareItemLabel = useCallback((catId) => (
    catId
  ), []);

  const coursewareActive = useCallback((catId) => (
    catId === currentCategory
  ), [currentTopicId]);

  const coursewareItemPath = useCallback((catId) => (
    discussionsPath(basePath, Routes.TOPICS.CATEGORY, {
      courseId,
      category: catId,
    })
  ), [basePath, courseId]);

  const categoryItemLabel = useCallback((item) => item?.name, []);

  const categoryActive = useCallback((topic) => (
    topic?.id === currentTopicId
  ), [currentTopicId]);

  const categoryItemPath = useCallback((topic) => (
    discussionsPath(basePath, Routes.TOPICS.TOPIC, {
      courseId,
      topicId: topic.id,
    })
  ), [basePath, courseId]);

  return (
    <div className="breadcrumb-menu d-flex flex-row bg-light-200 box-shadow-down-1 px-2.5 py-1">
      {isNonCoursewareTopic ? (
        <BreadcrumbDropdown
          currentItem={currentTopic}
          itemLabelFunc={nonCoursewareItemLabel}
          itemActiveFunc={nonCoursewareActive}
          items={nonCoursewareTopics}
          showAllPath={discussionsPath(basePath, Routes.TOPICS.ALL, { courseId })}
          itemPathFunc={nonCoursewareItemPath}
        />
      ) : (
        <BreadcrumbDropdown
          currentItem={decodedCurrentCategory}
          itemLabelFunc={coursewareItemLabel}
          itemActiveFunc={coursewareActive}
          items={categories}
          showAllPath={discussionsPath(basePath, Routes.TOPICS.ALL, { courseId })}
          itemPathFunc={coursewareItemPath}
        />
      )}
      {currentCategory && (
        <>
          <div className="d-flex py-2">/</div>
          <BreadcrumbDropdown
            currentItem={currentTopic}
            itemLabelFunc={categoryItemLabel}
            itemActiveFunc={categoryActive}
            items={topicsInCategory}
            showAllPath={discussionsPath(basePath, Routes.TOPICS.CATEGORY, {
              courseId,
              category: currentCategory,
            })}
            itemPathFunc={categoryItemPath}
          />
        </>
      )}
    </div>
  );
};

export default LegacyBreadcrumbMenu;
