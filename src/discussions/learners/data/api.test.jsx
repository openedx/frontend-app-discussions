import MockAdapter from 'axios-mock-adapter';
import { Factory } from 'rosie';

import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import { initializeMockApp } from '@edx/frontend-platform/testing';

import {
  getLearners, getUserPosts, getUserProfileApiUrl, getUserProfiles, learnerPostsApiUrl, learnersApiUrl,
} from './api';

import './__factories__';

const courseId = 'course-v1:edX+DemoX+Demo_Course';
const courseId2 = 'course-v1:edX+TestX+Test_Course2';
const username = 'abc123';
let axiosMock;

describe('Learner api test cases', () => {
  beforeEach(async () => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username,
        administrator: true,
        roles: [],
      },
    });
    Factory.resetAll();
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
  });

  afterEach(() => {
    axiosMock.reset();
  });

  function mockLearners(statusCode = 200) {
    axiosMock.onGet(learnersApiUrl(courseId))
      .reply(() => [statusCode, Factory.build('learnersResult', {}, {
        count: 3,
        pageSize: 6,
        page: 1,
      })]);
    axiosMock.onGet(`${getUserProfileApiUrl()}?username=learner-1,learner-2,learner-3`)
      .reply(() => [statusCode, Factory.build('learnersProfile', {}, {
        usernames: ['learner-1', 'learner-2', 'learner-3'],
      }).profiles]);
  }

  function mockUserPosts(statusCode = 200) {
    axiosMock.onGet(learnerPostsApiUrl(courseId))
      .reply(() => [statusCode, Factory.build('learnerPosts', {}, {
        abuseFlaggedCount: 1,
      })]);
  }

  it('Successfully gets the learners list and their profiles', async () => {
    mockLearners();

    const learners = await getLearners(courseId, { order_by: 'activity', page: 1 });
    const profiles = await getUserProfiles(learners.results.map(learner => learner.username));

    expect(learners.results).toHaveLength(3);
    expect(axiosMock.history.get[0].params).toEqual({ order_by: 'activity', page: 1 });
    expect(profiles).toHaveLength(3);
  });

  it('Successfully gets a learner\'s posts', async () => {
    mockUserPosts();

    const posts = await getUserPosts(courseId, { author: username, countFlagged: true });

    expect(posts.results).toHaveLength(2);
    expect(axiosMock.history.get[0].params).toMatchObject({
      username,
      count_flagged: true,
      requested_fields: 'profile_image',
    });
  });

  it.each([
    { status: 'unread', search: 'Title', cohort: 'post' },
    { status: 'unanswered', search: 'Title', cohort: 'post' },
    { status: 'flagged', search: 'Title', cohort: 'post' },
    { status: 'unresponded', search: 'Title', cohort: 'post' },
  ])(
    'Successfully fetch user posts based on %s filters',
    async ({ status, search, cohort }) => {
      mockUserPosts();

      const posts = await getUserPosts(courseId, {
        author: username, status, textSearch: search, cohort, orderBy: 'lastActivityAt',
      });

      expect(posts.results).toHaveLength(2);
      expect(axiosMock.history.get[0].params).toMatchObject({
        username,
        status,
        text_search: search,
        group_id: cohort,
        order_by: 'last_activity_at',
      });
    },
  );

  it('Failed to fetch learners', async () => {
    mockLearners();

    await expect(getLearners(courseId2, {})).rejects.toMatchObject({ response: { status: 404 } });
  });

  it('Denied to fetch learners', async () => {
    mockLearners(403);

    await expect(getLearners(courseId, {})).rejects.toMatchObject({ response: { status: 403 } });
  });

  it('Failed to fetch learnerPosts', async () => {
    mockUserPosts();

    await expect(getUserPosts(courseId2, { author: username })).rejects.toMatchObject({ response: { status: 404 } });
  });

  it('Denied to fetch learnerPosts', async () => {
    mockUserPosts(403);

    await expect(getUserPosts(courseId, { author: username })).rejects.toMatchObject({ response: { status: 403 } });
  });
});
