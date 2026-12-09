import { useCallback, useContext, useMemo } from 'react';

import {
  getAppConfig, getSiteConfig, resolveRouteByRole,
} from '@openedx/frontend-base';
import {
  CheckCircle, CheckCircleOutline, Delete, Edit, InsertLink,
  Institution, Lock, LockOpen, Pin, Report, School,
  Verified, VerifiedOutline,
} from '@openedx/paragon/icons';
import { getIn } from 'formik';
import { uniqBy } from 'lodash';
import {
  generatePath, matchPath, useHref, useLocation, useMatch,
} from 'react-router-dom';

import { DENIED, LOADED } from '@src/components/NavigationBar/data/constants';
import { appId, discussionsRole, learningRole } from '@src/constants';
import {
  ContentActions, Routes, ThreadType,
} from '@src/data/constants';
import DiscussionContext from './common/context';
import PostCommentsContext from './post-comments/postCommentsContext';
import messages from './messages';

/*
 * The app's route patterns (`Routes`, `PostsPages`, `ALL_ROUTES`) are relative to where it is mounted, and start at
 * `/:courseId`.  Anything that matches them against the location, or builds an absolute path from them, puts the
 * mount path (`basePath` in `DiscussionContext`) in front.  `basePath` is empty when nothing mounts the app under a
 * parent route, as in most component tests.
 */

/**
 * Put the mount path in front of a route pattern or path.
 * @param {string} basePath The mount path, from `DiscussionContext`.
 * @param {string} path A pattern or path starting at `/:courseId`.
 * @returns {string}
 */
export const withBasePath = (basePath, path) => `${basePath ?? ''}${path}`;

/**
 * `matchPath` for one of the app's route patterns, under the mount path.
 * @param {string} basePath The mount path, from `DiscussionContext`.
 * @param {string} pattern A pattern starting at `/:courseId`.
 * @param {string} pathname The location's pathname.
 */
export const matchDiscussionsPath = (basePath, pattern, pathname) => (
  matchPath({ path: withBasePath(basePath, pattern) }, pathname)
);

/**
 * `useMatch` for one of the app's route patterns, under the mount path.
 * @param {string} pattern A pattern starting at `/:courseId`.
 */
export function useDiscussionsMatch(pattern) {
  const { basePath } = useContext(DiscussionContext);
  return useMatch(withBasePath(basePath, pattern));
}

/**
 * An absolute URL to a page of the main app (not the sidebar), wherever this is rendered: the route the site provides
 * for the discussions role, or this app's own mount path when nothing does.  Used for the links users copy or open in
 * the top window.
 * @param {string} path A path starting at `/<course id>`.
 * @returns {string}
 */
export function useMainAppUrl(path) {
  const { basePath } = useContext(DiscussionContext);
  const main = resolveRouteByRole(discussionsRole);
  const isExternal = Boolean(main && !main.isInternal);
  const internalBase = isExternal ? '' : (main?.url ?? basePath ?? '').replace(/\/+$/, '');
  // `useHref` adds the site's basename.  Always called, as hooks must be.
  const href = useHref(`${internalBase}${path}`);
  if (isExternal) {
    return `${main.url.replace(/\/+$/, '')}${path}`;
  }
  return new URL(href, window.location.origin).href;
}

/**
 * Get HTTP Error status from generic error.
 * @param error Generic caught error.
 * @returns {number|null}
 */
export const getHttpErrorStatus = error => error?.customAttributes?.httpErrorStatus ?? error?.response?.status;

/**
 * Return true if a field has been modified and is no longer valid
 * @param {string} field Name of field
 * @param {{}} errors formik error object
 * @param {{}} touched formik touched object
 * @returns {boolean}
 */
export function isFormikFieldInvalid(field, {
  errors,
  touched,
}) {
  return Boolean(getIn(touched, field) && getIn(errors, field));
}

/**
 * Hook to return the path for the current comments page
 * @returns {string}
 */
export function useCommentsPagePath() {
  const location = useLocation();
  const { basePath } = useContext(DiscussionContext);
  const { params: { page } } = matchDiscussionsPath(basePath, Routes.COMMENTS.PAGE, location.pathname);
  return Routes.COMMENTS.PAGES[page];
}

/**
 * Check if the provided comment or post supports the provided option.
 * @param {{editableFields:[string]}} content
 * @param {ContentActions} action
 * @returns {boolean}
 */
export function checkPermissions(content, action) {
  if (content.editableFields.includes(action)) {
    return true;
  }
  // For delete action we check `content.canDelete`
  if (action === ContentActions.DELETE) {
    return true;
  }
  return false;
}

/**
 * List of all possible actions for comments or posts.
 *
 * * `id` is a unique id for each action.
 * * `action` is the action being performed. One action can
 *    have multiple mutually-exclusive entries (such as close/open)..
 * * `icon` is the icon component to show for the action.
 * * `label` is the translatable label message that can be passed to intl.
 * * `conditions` is the an object where the key and value represent the key and value that should match
 *    in the content/post.
 *    e.g. for {pinned:false} the action will show up if the content/post has post.pinned==false
 */
export const ACTIONS_LIST = [
  {
    id: 'copy-link',
    action: ContentActions.COPY_LINK,
    icon: InsertLink,
    label: messages.copyLink,
  },
  {
    id: 'edit',
    action: ContentActions.EDIT_CONTENT,
    icon: Edit,
    label: messages.editAction,
  },
  {
    id: 'pin',
    action: ContentActions.PIN,
    icon: Pin,
    label: messages.pinAction,
    conditions: { pinned: false },
  },
  {
    id: 'unpin',
    action: ContentActions.PIN,
    icon: Pin,
    label: messages.unpinAction,
    conditions: { pinned: true },
  },
  {
    id: 'endorse',
    action: ContentActions.ENDORSE,
    icon: VerifiedOutline,
    label: messages.endorseAction,
    conditions: {
      endorsed: false,
      postType: ThreadType.DISCUSSION,
    },
  },
  {
    id: 'unendorse',
    action: ContentActions.ENDORSE,
    icon: Verified,
    label: messages.unendorseAction,
    conditions: {
      endorsed: true,
      postType: ThreadType.DISCUSSION,
    },
  },
  {
    id: 'answer',
    action: ContentActions.ENDORSE,
    icon: CheckCircleOutline,
    label: messages.markAnsweredAction,
    conditions: {
      endorsed: false,
      postType: ThreadType.QUESTION,
    },
  },
  {
    id: 'unanswer',
    action: ContentActions.ENDORSE,
    icon: CheckCircle,
    label: messages.unmarkAnsweredAction,
    conditions: {
      endorsed: true,
      postType: ThreadType.QUESTION,
    },
  },
  {
    id: 'close',
    action: ContentActions.CLOSE,
    icon: Lock,
    label: messages.closeAction,
    conditions: { closed: false },
  },
  {
    id: 'reopen',
    action: ContentActions.CLOSE,
    icon: LockOpen,
    label: messages.reopenAction,
    conditions: { closed: true },
  },
  {
    id: 'report',
    action: ContentActions.REPORT,
    icon: Report,
    label: messages.reportAction,
    conditions: { abuseFlagged: false },
  },
  {
    id: 'unreport',
    action: ContentActions.REPORT,
    icon: Report,
    label: messages.unreportAction,
    conditions: { abuseFlagged: true },
  },
  {
    id: 'delete',
    action: ContentActions.DELETE,
    icon: Delete,
    label: messages.deleteAction,
    conditions: { canDelete: true },
  },
];

/**
 * The actions the user may take on a thread or comment.
 * @param {object} contentObject The thread or comment.
 */
export function useActions(contentObject) {
  const { postType } = useContext(PostCommentsContext);

  const checkConditions = useCallback((item, conditions) => (
    conditions
      ? Object.keys(conditions)
          .map(key => item[key] === conditions[key])
          .every(condition => condition === true)
      : true
  ), []);

  const actions = useMemo(() => {
    const content = { ...contentObject, postType };
    return ACTIONS_LIST.filter(
      ({
        action,
        conditions = null,
      }) => checkPermissions(content, action) && checkConditions(content, conditions),
    );
  }, [contentObject, postType, checkConditions]);

  return actions;
}

export const formikCompatibleHandler = (formikHandler, name) => (value) => formikHandler({
  target: {
    name,
    value,
  },
});

/**
 * A wrapper for the generatePath function that generates a new path, under the mount path, that keeps the existing
 * query parameters intact
 * @param {string} basePath The mount path, from `DiscussionContext`.
 * @param path A pattern starting at `/:courseId`.
 * @param params
 * @return {function(*): *&{pathname: *}}
 */
export const discussionsPath = (basePath, path, params) => {
  const pathname = withBasePath(basePath, generatePath(path, params));
  return (location) => ({ ...location, pathname });
};

/**
 * The origin the sidebar's parent window is expected to have: that of the route the site provides for the learning
 * role when it is external, and this page's own otherwise (Learning in the same site, or nothing providing the role).
 * @returns {string}
 */
export const getLearningOrigin = () => {
  const learning = resolveRouteByRole(learningRole);
  if (learning && !learning.isInternal) {
    return new URL(learning.url, window.location.origin).origin;
  }
  return window.location.origin;
};

/**
 * Helper function to make a postMessage call
 * @param {string} type message type
 * @param {object} payload data to send in message
 */
export function postMessageToParent(type, payload = {}) {
  if (window.parent !== window) {
    const messageTargets = [
      getLearningOrigin(),
      getSiteConfig().lmsBaseUrl,
    ];
    messageTargets.forEach(target => {
      window.parent.postMessage(
        {
          type,
          payload,
        },
        target,
      );
    });
  }
}

/**
 * Whether to show profile images, per the app's ENABLE_PROFILE_IMAGE config.
 * Accepts the string 'true' as well, as operators set it today.
 * @returns {boolean}
 */
export const isProfileImageEnabled = () => {
  const value = getAppConfig(appId)?.ENABLE_PROFILE_IMAGE;
  return value === true || value === 'true';
};

export const isPostPreviewAvailable = (htmlNode) => {
  const containsImage = htmlNode.match(/(<img((?:\\.|.)*)>)/);
  const isLatex = htmlNode.match(/(\${1,2})((?:\\.|.)*)/)
    || htmlNode.match(/(\[mathjax](.+?))+/)
    || htmlNode.match(/(\[mathjaxinline](.+?))+/)
    || htmlNode.match(/(\\\[(.+?))+/)
    || htmlNode.match(/(\\\((.+?))+/);

  if (containsImage || isLatex || htmlNode === '') {
    return false;
  }
  return true;
};

/**
 * Helper function to filter posts
 * @param {array} posts arrays of posts
 * @param {string} filterBy name of post object attribute. un will use for reverse
 *  condition. like pinned attribute for pinned post and unpinned for non pinned posts.
 */
export const filterPosts = (posts, filterBy) => uniqBy(posts, 'id').filter(
  post => (filterBy.startsWith('un') ? !post[filterBy.slice(2)] : post[filterBy]),
);

export function handleKeyDown(event) {
  const { key } = event;
  if (key !== 'ArrowDown' && key !== 'ArrowUp') {
    return;
  }
  const option = event.target;

  let selectedOption;
  if (key === 'ArrowDown') {
    selectedOption = option.nextElementSibling;
  }
  if (key === 'ArrowUp') {
    selectedOption = option.previousElementSibling;
  }

  if (selectedOption) {
    selectedOption.focus();
  }
}

export function isLastElementOfList(list, element) {
  return list[list.length - 1] === element;
}

export function truncatePath(path) {
  return path.substring(0, path.lastIndexOf('/'));
}

export function getAuthorLabel(intl, authorLabel) {
  const authorLabelMappings = {
    Staff: {
      icon: Institution,
      authorLabelMessage: intl.formatMessage(messages.authorLabelStaff),
    },
    Moderator: {
      icon: School,
      authorLabelMessage: intl.formatMessage(messages.authorLabelModerator),
    },
    'Community TA': {
      icon: School,
      authorLabelMessage: intl.formatMessage(messages.authorLabelTA),
    },
  };

  return authorLabelMappings[authorLabel] || {};
}

export const isCourseStatusValid = (courseStatus) => [DENIED, LOADED].includes(courseStatus);

export const extractContent = (content) => {
  if (typeof content === 'object') {
    return content.target.getContent();
  }
  return content;
};
