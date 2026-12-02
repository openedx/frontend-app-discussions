import { useContext, useMemo } from 'react';

import { queryOptions, useQuery } from '@tanstack/react-query';

import { appId } from '../../../constants';
import { referenceDataDefaults } from '../../../data/queryClient';
import DiscussionContext from '../../../discussions/common/context';
import { getHttpErrorStatus } from '../../../discussions/utils';
import { getCourseHomeCourseMetadata } from './api';
import {
  DENIED, FAILED, LOADED, LOADING,
} from './constants';

export const courseMetadataQuery = (courseId) => queryOptions({
  ...referenceDataDefaults,
  queryKey: [appId, 'courseMetadata', courseId],
  queryFn: () => getCourseHomeCourseMetadata(courseId),
});

/**
 * The course metadata query, for its single fetching owner.
 */
export const useCourseMetadataQuery = (courseId, { enabled = true } = {}) => useQuery({
  ...courseMetadataQuery(courseId),
  enabled,
});

const DEFAULT_COURSE_METADATA = {
  isEnrolled: false,
  org: null,
  courseNumber: null,
  courseTitle: null,
  tabs: [],
};

const getCourseStatus = (data, error) => {
  if (data) {
    return data.courseAccess?.hasAccess ? LOADED : DENIED;
  }
  if (error) {
    return getHttpErrorStatus(error) === 403 ? DENIED : FAILED;
  }
  return LOADING;
};

/**
 * Passive reader of the course metadata of the current course.
 * @returns {{courseStatus: string, isEnrolled: boolean, org: string|null, courseNumber: string|null,
 *   courseTitle: string|null, tabs: Array}}
 */
export const useCourseMetadata = () => {
  const { courseId } = useContext(DiscussionContext);
  const { data, error } = useCourseMetadataQuery(courseId, { enabled: false });

  return useMemo(() => {
    const courseStatus = getCourseStatus(data, error);
    if (courseStatus !== LOADED) {
      return { ...DEFAULT_COURSE_METADATA, courseStatus };
    }
    return {
      courseStatus,
      isEnrolled: data.isEnrolled,
      org: data.org,
      courseNumber: data.number,
      courseTitle: data.title,
      tabs: data.tabs,
    };
  }, [data, error]);
};
