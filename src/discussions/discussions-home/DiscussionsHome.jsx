import React, {
  lazy, Suspense, useContext, useMemo, useRef,
} from 'react';
import PropTypes from 'prop-types';

import classNames from 'classnames';

import { Spinner } from '@src/components';
import { useCourseMetadata } from '@src/components/NavigationBar/data/apiHooks';
import { ALL_ROUTES, DiscussionProvider, Routes as ROUTES } from '@src/data/constants';
import DiscussionContext from '@src/discussions/common/context';
import ContentUnavailable from '@src/discussions/content-unavailable/ContentUnavailable';
import { useCourseConfig, useIsUserLearner } from '@src/discussions/data/apiHooks';
import { useDiscussionsData, useIsOnTablet, useSidebarVisible } from '@src/discussions/data/hooks';
import { EmptyLearners, EmptyTopics } from '@src/discussions/empty-posts';
import EmptyPosts from '@src/discussions/empty-posts/EmptyPosts';
import { EmptyTopic as InContextEmptyTopics } from '@src/discussions/in-context-topics/components';
import messages from '@src/discussions/messages';
import { usePostsContext } from '@src/discussions/posts/data/PostsContext';
import { isCourseStatusValid, matchDiscussionsPath } from '@src/discussions/utils';
import {
  Route, Routes, useBasePath, useLocation,
} from '@src/routing';

const PostActionsBar = lazy(() => import('@src/discussions/posts/post-actions-bar/PostActionsBar'));
const LegacyBreadcrumbMenu = lazy(() => import('@src/discussions/navigation/breadcrumb-menu/LegacyBreadcrumbMenu'));
const NavigationBar = lazy(() => import('@src/discussions/navigation/navigation-bar/NavigationBar'));
const DiscussionsProductTour = lazy(() => import('@src/discussions/tours/DiscussionsProductTour'));
const DiscussionsRestrictionBanner = lazy(() => import('./DiscussionsRestrictionBanner'));
const DiscussionContent = lazy(() => import('./DiscussionContent'));
const DiscussionSidebar = lazy(() => import('./DiscussionSidebar'));
const DiscussionsConfirmEmailBanner = lazy(() => import('./DiscussionsConfirmEmailBanner'));

/**
 * The home screen, below `DiscussionContext.Provider`: the owner of the reference data queries.
 */
const DiscussionsHomeContent = () => {
  const postActionBarRef = useRef(null);
  const {
    courseId, postId, learnerUsername, enableInContextSidebar,
  } = useContext(DiscussionContext);
  const { postEditorVisible } = usePostsContext();
  const { provider, enableInContext } = useCourseConfig();
  const { courseStatus, isEnrolled } = useCourseMetadata();
  const isUserLearner = useIsUserLearner();
  const isOnTabletorDesktop = useIsOnTablet();
  let displaySidebar = useSidebarVisible();

  useDiscussionsData(courseId, enableInContextSidebar);
  /*  Display the content area if we are currently viewing/editing a post or creating one.
  If the window is larger than a particular size, show the sidebar for navigating between posts/topics.
  However, when the app is narrow (a small screen, or Learning's panel), only show the sidebar if the content area
  isn't displayed. */
  const displayContentArea = (postId || postEditorVisible || (learnerUsername && postId));
  if (displayContentArea) { displaySidebar = isOnTabletorDesktop; }

  // In the sidebar, the app is part of Learning's page, which has its own main landmark.
  const Main = enableInContextSidebar ? 'div' : 'main';
  const mainProps = enableInContextSidebar ? {} : { id: 'main', tabIndex: '-1' };

  return (
    <>
      {!enableInContextSidebar && <DiscussionsConfirmEmailBanner />}
      <Main className="container-fluid d-flex flex-column p-0 w-100 font-size discussions-main" {...mainProps}>
        {(isEnrolled || !isUserLearner) && (
          <div
            className={classNames('header-action-bar bg-white position-sticky', {
              'shadow-none border-light-300 border-bottom': enableInContextSidebar,
            })}
            ref={postActionBarRef}
          >
            <div className={classNames('d-flex flex-row justify-content-between navbar fixed-top', {
              'pl-4 pr-2 py-0': enableInContextSidebar,
            })}
            >
              {!enableInContextSidebar && (<NavigationBar />)}
              <PostActionsBar />
            </div>
            <DiscussionsRestrictionBanner />
          </div>
        )}
        {provider === DiscussionProvider.LEGACY && (
          <Suspense fallback={(<Spinner />)}>
            <Routes>
              {[
                ROUTES.TOPICS.CATEGORY,
                ROUTES.TOPICS.CATEGORY_POST,
                ROUTES.TOPICS.CATEGORY_POST_EDIT,
                ROUTES.TOPICS.TOPIC,
                ROUTES.TOPICS.TOPIC_POST,
                ROUTES.TOPICS.TOPIC_POST_EDIT,
              ].map((route) => (
                <Route
                  key={route}
                  path={route}
                  element={<LegacyBreadcrumbMenu />}
                />
              ))}
            </Routes>
          </Suspense>
        )}
        {isCourseStatusValid(courseStatus) && (
          !isEnrolled && isUserLearner ? (
            <Suspense fallback={(<Spinner />)}>
              <Routes>
                {ALL_ROUTES.map((route) => (
                  <Route
                    key={route}
                    path={route}
                    element={(<ContentUnavailable subTitleMessage={messages.contentUnavailableSubTitle} />)}
                  />
                ))}
              </Routes>
            </Suspense>
          ) : (
            <div className="d-flex flex-row position-relative content-row">
              <Suspense fallback={(<Spinner />)}>
                <DiscussionSidebar displaySidebar={displaySidebar} postActionBarRef={postActionBarRef} />
              </Suspense>
              {displayContentArea && (
                <Suspense fallback={(<Spinner />)}>
                  <DiscussionContent />
                </Suspense>
              )}
              {!displayContentArea && (
                <Routes>
                  <>
                    {ROUTES.TOPICS.PATH.map(route => (
                      <Route
                        key={route}
                        path={`${route}/*`}
                        element={(enableInContext || enableInContextSidebar)
                          ? <InContextEmptyTopics /> : <EmptyTopics />}
                      />
                    ))}
                    <Route
                      path={ROUTES.POSTS.MY_POSTS}
                      element={<EmptyPosts subTitleMessage={messages.emptyMyPosts} />}
                    />
                    {[`${ROUTES.POSTS.PATH}/*`, ROUTES.POSTS.ALL_POSTS, ROUTES.LEARNERS.POSTS].map((route) => (
                      <Route
                        key={route}
                        path={route}
                        element={<EmptyPosts subTitleMessage={messages.emptyAllPosts} />}
                      />
                    ))}
                    <Route path={ROUTES.LEARNERS.PATH} element={<EmptyLearners />} />
                  </>
                </Routes>
              )}
            </div>
          )
        )}
        {!enableInContextSidebar && isEnrolled && (<DiscussionsProductTour />)}
      </Main>
    </>
  );
};

/**
 * Works out the `DiscussionContext` value from the route and provides it to the home screen.
 *
 * `basePath` is where the app is mounted (see `useBasePath()`): `/discussions` in the shell, empty without a parent
 * route and in Learning's sidebar.  The app's own patterns start at `/:courseId`, after it.
 * @param {{ enableInContextSidebar?: boolean, onClose?: (() => void) | null }} props
 */
const DiscussionsHome = ({ enableInContextSidebar = false, onClose = null }) => {
  const location = useLocation();
  const basePath = useBasePath();
  const page = matchDiscussionsPath(basePath, ROUTES.COMMENTS.PAGE, location.pathname)?.params.page || null;
  const params = ALL_ROUTES
    .map((route) => matchDiscussionsPath(basePath, route, location.pathname))
    .find(Boolean)?.params ?? {};
  const {
    courseId, postId, topicId, category, learnerUsername,
  } = params;

  const discussionContextValue = useMemo(() => ({
    basePath,
    page,
    courseId,
    postId,
    topicId,
    enableInContextSidebar,
    category,
    learnerUsername,
    onClose,
  }), [basePath, page, courseId, postId, topicId, enableInContextSidebar, category, learnerUsername, onClose]);

  return (
    <Suspense fallback={(<Spinner />)}>
      <DiscussionContext.Provider value={discussionContextValue}>
        <DiscussionsHomeContent />
      </DiscussionContext.Provider>
    </Suspense>
  );
};

DiscussionsHome.propTypes = {
  // The sidebar mode, for Learning's sidebar: no navigation bar, banner or tour, and a close button.
  enableInContextSidebar: PropTypes.bool,
  // What the sidebar's close button does.
  onClose: PropTypes.func,
};

export default React.memo(DiscussionsHome);
