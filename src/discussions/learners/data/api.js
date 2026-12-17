import snakeCase from 'lodash/snakeCase';

import { getAuthenticatedHttpClient, getSiteConfig, snakeCaseObject } from '@openedx/frontend-base';

export const getCoursesApiUrl = () => `${getSiteConfig().lmsBaseUrl}/api/discussion/v1/courses/`;
export const getUserProfileApiUrl = () => `${getSiteConfig().lmsBaseUrl}/api/user/v1/accounts`;
export const learnerPostsApiUrl = (courseId) => `${getCoursesApiUrl()}${courseId}/learner/`;
export const deletedContentApiUrl = (courseId) => `${getSiteConfig().lmsBaseUrl}/api/discussion/v1/deleted_content/${courseId}`;
export const restoreContentApiUrl = () => `${getSiteConfig().lmsBaseUrl}/api/discussion/v1/restore_content`;
export const learnersApiUrl = (courseId) => `${getCoursesApiUrl()}${courseId}/activity_stats/`;

/**
 * Fetches all the learners in the given course.
 * @param {string} courseId
 * @param {object} params {page, order_by}
 * @returns {Promise<{}>}
 */
export async function getLearners(courseId, params) {
  const { data } = await getAuthenticatedHttpClient().get(learnersApiUrl(courseId), { params });
  return data;
}

/**
 * Get user profile
 * @param {string} usernames
 */
export async function getUserProfiles(usernames) {
  const url = `${getUserProfileApiUrl()}?username=${usernames.join()}`;
  const { data } = await getAuthenticatedHttpClient().get(url);
  return data;
}

/**
 * Get the posts by a specific user in a course's discussions
 *
 * @param {string} courseId Course ID of the course
 * @param {string} author
 * @param {number} page
 * @param {number} pageSize
 * @param {string} textSearch A search string to match.
 * @param {ThreadOrdering} orderBy The results wil be sorted on this basis.
 * @param {boolean} following If true, only threads followed by the current user will be returned.
 * @param {boolean} flagged If true, only threads that have been reported will be returned.
 * @param {string} threadType Can be 'discussion' or 'question'.
 * @param {ThreadViewStatus} view Set to "unread" on "unanswered" to filter to only those statuses.
 * @param {boolean} countFlagged If true, abuseFlaggedCount will be available.
 * @param {number} cohort
 * @returns API Response object in the format
 *  {
 *    results: [array of posts],
 *    pagination: {count, num_pages, next, previous}
 *  }
 */
export async function getUserPosts(courseId, {
  page,
  pageSize,
  textSearch,
  orderBy,
  status,
  author,
  threadType,
  countFlagged,
  cohort,
} = {}) {
  const params = snakeCaseObject({
    page,
    pageSize,
    textSearch,
    threadType,
    orderBy: orderBy && snakeCase(orderBy),
    status,
    requestedFields: 'profile_image',
    username: author,
    countFlagged,
    groupId: cohort,
  });

  const { data } = await getAuthenticatedHttpClient()
    .get(learnerPostsApiUrl(courseId), { params });
  return data;
}

/**
 * Get a page of the threads, responses and comments by a user that are deleted.
 *
 * @param {string} courseId
 * @param {string} username
 * @param {number} page
 * @returns {Promise<{results: object[], pagination: object}>}
 */
export async function getDeletedContent(courseId, username, page) {
  const { data } = await getAuthenticatedHttpClient()
    .get(deletedContentApiUrl(courseId), { params: { username, page } });
  return data;
}

/**
 * Restore a deleted thread, response or comment.
 *
 * @param {string} courseId
 * @param {string} contentType "thread", "response" or "comment"
 * @param {string} contentId
 */
export async function restoreContent(courseId, contentType, contentId) {
  await getAuthenticatedHttpClient().post(restoreContentApiUrl(), {
    course_id: courseId,
    content_type: contentType,
    content_id: contentId,
  });
}
