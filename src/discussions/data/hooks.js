import {
  useCallback,
  useContext, useEffect, useMemo, useRef, useState,
} from 'react';

import { getAuthenticatedUser, SiteContext, useIntl } from '@openedx/frontend-base';
import { breakpoints, useWindowSize } from '@openedx/paragon';

import { useCourseMetadata, useCourseMetadataQuery } from '@src/components/NavigationBar/data/apiHooks';
import { LOADED } from '@src/components/NavigationBar/data/constants';
import { useCourseBlocksQuery, useTopicsUnderCategory } from '@src/data/apiHooks';
import { ContentActions, Routes } from '@src/data/constants';
import DiscussionContext from '@src/discussions/common/context';
import RootWidthContext from '@src/discussions/common/RootWidthContext';
import { useCourseTopicsV3Query } from '@src/discussions/in-context-topics/data/apiHooks';
import PostCommentsContext from '@src/discussions/post-comments/postCommentsContext';
import { useCurrentThreadList } from '@src/discussions/posts/data/apiHooks';
import { usePostsContext } from '@src/discussions/posts/data/PostsContext';
import { useCourseTopics, useCourseTopicsQuery } from '@src/discussions/topics/data/apiHooks';
import tourCheckpoints from '@src/discussions/tours/constants';
import { useDiscussionTours, useDismissTour } from '@src/discussions/tours/data/apiHooks';
import { useToursContext } from '@src/discussions/tours/data/ToursContext';
import messages from '@src/discussions/tours/messages';
import { checkPermissions, matchDiscussionsPath, useDiscussionsMatch } from '@src/discussions/utils';
import { useLocation } from '@src/routing';
import { useCourseConfig, useCourseConfigQuery, useIsUserLearner } from './apiHooks';

export function useTotalTopicThreadCount() {
  const { topics } = useCourseTopics();
  const count = useMemo(
    () => (
      Object.keys(topics)?.reduce((total, topicId) => {
        const topic = topics[topicId];
        return total + topic.threadCounts.discussion + topic.threadCounts.question;
      }, 0)),
    [topics],
  );

  return count;
}

export const useSidebarVisible = () => {
  const location = useLocation();
  const { basePath } = useContext(DiscussionContext);
  const { enableInContext } = useCourseConfig();
  const isViewingTopics = useDiscussionsMatch(Routes.TOPICS.ALL);
  const isViewingLearners = useDiscussionsMatch(`${Routes.LEARNERS.PATH}/*`);
  const { isFiltered } = usePostsContext();
  const { isSuccess, totalThreads } = useCurrentThreadList({ enabled: false });
  const isThreadsEmpty = Boolean(isSuccess && !totalThreads);
  const matchInContextTopicView = Routes.TOPICS.PATH.find(
    (route) => matchDiscussionsPath(basePath, `${route}/*`, location.pathname),
  );
  const isInContextTopicsView = Boolean(matchInContextTopicView && enableInContext);
  const hideSidebar = Boolean(isThreadsEmpty && !isFiltered && !(isViewingTopics || isViewingLearners));

  if (isInContextTopicsView) {
    return true;
  }

  return !hideSidebar;
};

/**
 * The single fetching owner of the course's reference data: config, course metadata, blocks
 * and topics (v1 or v3). Call it from inside `DiscussionContext.Provider`, once per page.
 * @param {string} courseId
 * @param {boolean} enableInContextSidebar
 */
export function useDiscussionsData(courseId, enableInContextSidebar) {
  const { authenticatedUser } = useContext(SiteContext);

  // Config first, then course metadata: `isUserLearner` needs both, and computing it from the
  // default config would flash "content unavailable" for unenrolled staff.
  // Everything here refetches each time the app mounts, cached or not: the cache outlives a visit to the app, and any
  // of it may have changed since (an email confirmed in another app, an enrollment, new posts in a topic).
  const { isSuccess: isConfigLoaded, isError: isConfigFailed, data: config } = useCourseConfigQuery(courseId, {
    refetchOnMount: 'always',
  });
  useCourseMetadataQuery(courseId, { enabled: isConfigLoaded || isConfigFailed, refetchOnMount: 'always' });

  const { isEnrolled, courseStatus } = useCourseMetadata();
  const isUserLearner = useIsUserLearner();
  useCourseBlocksQuery(courseId, authenticatedUser?.username, {
    enabled: courseStatus === LOADED && (!isUserLearner || isEnrolled),
    refetchOnMount: 'always',
  });

  const provider = config?.provider;
  const isInContext = Boolean(config?.enableInContext || enableInContextSidebar);
  useCourseTopicsQuery(courseId, { enabled: Boolean(provider) && !isInContext, refetchOnMount: 'always' });
  useCourseTopicsV3Query(courseId, { enabled: Boolean(provider) && isInContext, refetchOnMount: 'always' });
}

// The width the app lays itself out for: its root's, where something measures it (Learning's sidebar), and the
// window's otherwise.
function useAppWidth() {
  const windowSize = useWindowSize();
  const rootWidth = useContext(RootWidthContext);
  return rootWidth ?? windowSize.width;
}

export function useIsOnDesktop() {
  return useAppWidth() >= breakpoints.medium.maxWidth;
}

export function useIsOnTablet() {
  return useAppWidth() >= breakpoints.small.maxWidth;
}

export function useIsOnXLDesktop() {
  return useAppWidth() >= breakpoints.extraLarge.maxWidth;
}

/**
 * The height of an element, kept up to date as it resizes.
 * @param refContainer reference to the component whose size is to be measured
 */
export function useContainerSize(refContainer) {
  const location = useLocation();
  const [height, setHeight] = useState();

  const resizeObserver = useRef(new ResizeObserver(() => {
    /* istanbul ignore if: ResizeObserver isn't available in the testing env */
    window.requestAnimationFrame(() => {
      if (refContainer?.current) {
        setHeight(refContainer?.current?.clientHeight);
      }
    });
  }));

  useEffect(() => {
    const container = refContainer?.current;
    const observer = resizeObserver?.current;
    if (container && observer) {
      observer.observe(container);
      setHeight(container.clientHeight);
    }

    return () => {
      if (container && observer) {
        observer.unobserve(container);
      }
    };
  }, [refContainer, resizeObserver, location]);

  return height;
}

export const useAlertBannerVisible = (
  {
    author, abuseFlagged, lastEdit, closed,
  } = {},
) => {
  const {
    hasModerationPrivileges: userHasModerationPrivileges,
    isGroupTa: userIsGroupTa,
  } = useCourseConfig();
  const userIsContentAuthor = getAuthenticatedUser().username === author;
  const canSeeLastEditOrClosedAlert = (userHasModerationPrivileges || userIsContentAuthor || userIsGroupTa);
  const canSeeReportedBanner = abuseFlagged;

  return (
    (canSeeLastEditOrClosedAlert && (lastEdit?.reason || closed)) || (canSeeReportedBanner)
  );
};

/**
 * React hook that gets the current topic ID from the current topic or category.
 * The topicId in the DiscussionContext only return the direct topicId from the URL.
 * If the URL has the current block ID it cannot get the topicID from that. This hook
 * gets the topic ID from the URL if available, or from the current category otherwise.
 * It only returns an ID if a single ID is available, if navigating a subsection it
 * returns null.
 * @returns {null|string} A topic ID if a single one available in the current context.
 */
export const useCurrentDiscussionTopic = () => {
  const { topicId, category } = useContext(DiscussionContext);
  const topics = useTopicsUnderCategory(category);
  if (topicId) {
    return topicId;
  }
  if (topics?.length === 1) {
    return topics[0];
  }
  return null;
};

export const useUserPostingEnabled = () => {
  const {
    isPostingEnabled,
    hasModerationPrivileges: userHasModerationPrivileges,
    isGroupTa: isUserGroupTA,
  } = useCourseConfig();
  const isPrivileged = userHasModerationPrivileges || isUserGroupTA;

  return (isPostingEnabled || isPrivileged);
};

export const useTourConfiguration = () => {
  const intl = useIntl();
  const { mutate: dismissTour } = useDismissTour();
  const { enableInContextSidebar } = useContext(DiscussionContext);
  const tours = useDiscussionTours();
  const { enabledByName } = useToursContext();

  const handleOnDismiss = useCallback((id) => (
    dismissTour(id)
  ), [dismissTour]);

  const handleOnEnd = useCallback((id) => (
    dismissTour(id)
  ), [dismissTour]);

  const toursConfig = useMemo(() => (
    tours?.map((tour) => Object.keys(tourCheckpoints(intl)).includes(tour.tourName) && (
      {
        tourId: tour.tourName,
        advanceButtonText: intl.formatMessage(messages.advanceButtonText),
        dismissButtonText: intl.formatMessage(messages.dismissButtonText),
        endButtonText: intl.formatMessage(messages.endButtonText),
        enabled: tour && Boolean(
          (enabledByName[tour.tourName] ?? true) && tour.showTour && !enableInContextSidebar,
        ),
        onDismiss: () => handleOnDismiss(tour.id),
        onEnd: () => handleOnEnd(tour.id),
        checkpoints: tourCheckpoints(intl)[tour.tourName],
      }
    ))
  ), [tours, enabledByName, enableInContextSidebar, intl, handleOnDismiss, handleOnEnd]);

  return toursConfig;
};

export const useDebounce = (value, delay) => {
  // State and setters for debounced value
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(
    () => {
      // Update debounced value after delay
      const handler = setTimeout(() => {
        setDebouncedValue(value);
      }, delay);
      // Cancel the timeout if value changes (also on delay change or unmount)
      // This is how we prevent debounced value from updating if value is changed ...
      // .. within the delay period. Timeout gets cleared and restarted.
      return () => {
        clearTimeout(handler);
      };
    },
    [value, delay], // Only re-call effect if value or delay changes
  );
  return debouncedValue;
};

/**
 * Whether the user may like this thread or comment.
 * @param {object} content The thread or comment.
 */
export const useHasLikePermission = (content) => {
  const { postType } = useContext(PostCommentsContext);

  return checkPermissions({ ...content, postType }, ContentActions.VOTE);
};
