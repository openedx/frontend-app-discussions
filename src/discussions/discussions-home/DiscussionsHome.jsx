import React, {
  lazy, Suspense, useContext, useMemo, useRef,
} from 'react';
import PropTypes from 'prop-types';

import classNames from 'classnames';
import {
  Route, Routes, useLocation, useResolvedPath,
} from 'react-router-dom';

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
  However, for smaller screens or embeds, only show the sidebar if the content area isn't displayed. */
  const displayContentArea = (postId || postEditorVisible || (learnerUsername && postId));
  if (displayContentArea) { displaySidebar = isOnTabletorDesktop; }

  return (
    <>
      {!enableInContextSidebar && <DiscussionsConfirmEmailBanner />}
      <main className="container-fluid d-flex flex-column p-0 w-100 font-size" id="main" tabIndex="-1">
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
            <div className="d-flex flex-row position-relative">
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
      </main>
    </>
  );
};

/**
 * Works out the `DiscussionContext` value from the route and provides it to the home screen.
 *
 * `basePath` is where the app is mounted: the path of the route that renders this, without a trailing slash
 * (`/discussions` or `/discussions/sidebar` in the shell, empty without a parent route).  The app's own patterns start
 * at `/:courseId`, after it.
 */
const DiscussionsHome = ({ enableInContextSidebar = false }) => {
  const location = useLocation();
  const basePath = useResolvedPath('.').pathname.replace(/\/+$/, '');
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
  }), [basePath, page, courseId, postId, topicId, enableInContextSidebar, category, learnerUsername]);

  return (
    <Suspense fallback={(<Spinner />)}>
      <DiscussionContext.Provider value={discussionContextValue}>
        <DiscussionsHomeContent />
      </DiscussionContext.Provider>
    </Suspense>
  );
};

DiscussionsHome.propTypes = {
  // The sidebar mode Learning embeds: no navigation bar, banner or tour, and a close button.
  enableInContextSidebar: PropTypes.bool,
};

export default React.memo(DiscussionsHome);
