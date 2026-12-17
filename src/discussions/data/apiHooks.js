import { useContext, useMemo } from 'react';

import { queryOptions, useQuery } from '@tanstack/react-query';

import { camelCaseObject } from '@openedx/frontend-base';

import { useCourseMetadata } from '@src/components/NavigationBar/data/apiHooks';
import { appId } from '@src/constants';
import { DiscussionProvider } from '@src/data/constants';
import { referenceDataDefaults } from '@src/data/queryClient';
import DiscussionContext from '@src/discussions/common/context';
import { isCourseStatusValid } from '@src/discussions/utils';
import { getDiscussionsConfig, getDiscussionsSettings } from './api';

// What components read until the config has loaded (or when it fails).
export const DEFAULT_CONFIG = {
  allowAnonymous: false,
  allowAnonymousToPeers: false,
  userRoles: [],
  groupAtSubsection: false,
  hasModerationPrivileges: false,
  isGroupTa: false,
  isCourseAdmin: false,
  isCourseStaff: false,
  isUserAdmin: false,
  isPostingEnabled: false,
  settings: {
    divisionScheme: 'none',
    alwaysDivideInlineDiscussions: false,
    dividedInlineDiscussions: [],
    dividedCourseWideDiscussions: [],
  },
  captchaSettings: {
    enabled: false,
    siteKey: '',
  },
  editReasons: [],
  postCloseReasons: [],
  enableInContext: false,
  isEmailVerified: false,
  contentCreationRateLimited: false,
  canRestoreDeletedContent: false,
};

async function fetchCourseConfig(courseId) {
  const config = await getDiscussionsConfig(courseId);
  if (config.has_moderation_privileges) {
    const settings = await getDiscussionsSettings(courseId);
    Object.assign(config, { settings });
  }
  return camelCaseObject({
    ...config,
    enable_in_context: config.provider === DiscussionProvider.OPEN_EDX,
  });
}

export const courseConfigQuery = (courseId) => queryOptions({
  ...referenceDataDefaults,
  queryKey: [appId, 'config', courseId],
  queryFn: () => fetchCourseConfig(courseId),
});

/**
 * The course config query, for its single fetching owner.  `refetchOnMount` is passed on when given.
 */
export const useCourseConfigQuery = (courseId, { enabled = true, refetchOnMount } = {}) => useQuery({
  ...courseConfigQuery(courseId),
  enabled,
  ...(refetchOnMount !== undefined && { refetchOnMount }),
});

const usePassiveCourseConfigQuery = () => {
  const { courseId } = useContext(DiscussionContext);
  return useCourseConfigQuery(courseId, { enabled: false });
};

/**
 * Passive reader of the current course's config, merged over `DEFAULT_CONFIG`.
 */
export const useCourseConfig = () => {
  const { data } = usePassiveCourseConfigQuery();
  return useMemo(() => ({ ...DEFAULT_CONFIG, ...data }), [data]);
};

export const useIsCourseConfigLoaded = () => usePassiveCourseConfigQuery().isSuccess;

export const useIsUserLearner = () => {
  const {
    hasModerationPrivileges, isGroupTa, isUserAdmin, isCourseAdmin, isCourseStaff,
  } = useCourseConfig();
  const { courseStatus } = useCourseMetadata();

  return (
    !hasModerationPrivileges
    && !isGroupTa
    && !isUserAdmin
    && !isCourseAdmin
    && !isCourseStaff
    && isCourseStatusValid(courseStatus)
  ) || false;
};

export const useShouldShowEmailConfirmation = () => {
  const { isEmailVerified, onlyVerifiedUsersCanPost } = useCourseConfig();
  return !isEmailVerified && onlyVerifiedUsersCanPost;
};

export const useContentCreationRateLimited = () => useCourseConfig().contentCreationRateLimited;

/**
 * Record that the server rate-limited content creation (a 429), as the config would report it.
 */
export const setContentCreationRateLimited = (queryClient, courseId) => {
  queryClient.setQueryData(
    courseConfigQuery(courseId).queryKey,
    (old) => old && { ...old, contentCreationRateLimited: true },
  );
};
