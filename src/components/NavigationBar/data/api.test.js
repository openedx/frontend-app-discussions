import MockAdapter from 'axios-mock-adapter';
import { Factory } from 'rosie';

import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import { initializeMockApp } from '@edx/frontend-platform/testing';

import { getCourseHomeCourseMetadata, getCourseMetadataApiUrl } from './api';

import './__factories__';

const courseId = 'course-v1:edX+TestX+Test_Course';
let axiosMock = null;

// The course status each response leads to is tested with the query, in `apiHooks.test.jsx`.
describe('Navigation bar api tests', () => {
  beforeEach(() => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username: 'abc123',
        administrator: true,
        roles: [],
      },
    });
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
  });

  afterEach(() => {
    axiosMock.reset();
  });

  it('Successfully get navigation tabs', async () => {
    axiosMock.onGet(`${getCourseMetadataApiUrl(courseId)}`).reply(200, (Factory.build('navigationBar', 1, { isEnrolled: true })));

    const metadata = await getCourseHomeCourseMetadata(courseId);

    expect(metadata.tabs).toHaveLength(4);
    expect(metadata.tabs.map(tab => tab.slug)).toEqual(['outline', 'progress', 'discussion', 'instructor']);
    expect(metadata.courseAccess.hasAccess).toBe(true);
    expect(metadata.isEnrolled).toBe(true);
    expect(metadata.isMasquerading).toBe(false);
  });

  it('Failed to get navigation tabs', async () => {
    axiosMock.onGet(`${getCourseMetadataApiUrl(courseId)}`).reply(404);

    await expect(getCourseHomeCourseMetadata(courseId)).rejects.toThrow();
  });

  it('Denied to get navigation tabs', async () => {
    axiosMock.onGet(`${getCourseMetadataApiUrl(courseId)}`).reply(403, {});

    await expect(getCourseHomeCourseMetadata(courseId)).rejects.toMatchObject({ response: { status: 403 } });
  });

  it('Reports no access on course', async () => {
    axiosMock.onGet(`${getCourseMetadataApiUrl(courseId)}`).reply(
      200,
      (Factory.build('navigationBar', 1, { hasCourseAccess: false, isEnrolled: true })),
    );

    const metadata = await getCourseHomeCourseMetadata(courseId);

    expect(metadata.courseAccess.hasAccess).toBe(false);
  });
});
