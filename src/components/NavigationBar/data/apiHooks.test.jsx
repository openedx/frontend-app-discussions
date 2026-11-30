import { renderHook, waitFor } from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { Factory } from 'rosie';

import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import { initializeMockApp } from '@edx/frontend-platform/testing';

import { createTestQueryClient } from '../../../tests/queryClient';
import { createWrapper } from '../../../tests/render';
import { getCourseMetadataApiUrl } from './api';
import { courseMetadataQuery, useCourseMetadata, useCourseMetadataQuery } from './apiHooks';
import {
  DENIED, FAILED, LOADED, LOADING,
} from './constants';

import './__factories__';

const courseId = 'course-v1:edX+TestX+Test_Course';
let axiosMock;
let queryClient;

const defaults = {
  isEnrolled: false,
  org: null,
  courseNumber: null,
  courseTitle: null,
  tabs: [],
};

// Mounts the passive reader next to an owner, as DiscussionsHome will.
const renderWithOwner = () => renderHook(() => {
  useCourseMetadataQuery(courseId);
  return useCourseMetadata();
}, {
  wrapper: createWrapper({ queryClient, discussionContext: { courseId } }),
});

describe('course metadata apiHooks', () => {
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
    queryClient = createTestQueryClient();
  });

  afterEach(() => {
    axiosMock.reset();
  });

  it('keys the query under the app id', () => {
    expect(courseMetadataQuery(courseId).queryKey)
      .toEqual(['org.openedx.frontend.app.discussions', 'courseMetadata', courseId]);
  });

  it('is loading, with the defaults, before the response', () => {
    const { result } = renderHook(() => useCourseMetadata(), {
      wrapper: createWrapper({ queryClient, discussionContext: { courseId } }),
    });

    expect(result.current).toEqual({ ...defaults, courseStatus: LOADING });
    expect(axiosMock.history.get).toHaveLength(0);
  });

  it('returns the course metadata once loaded', async () => {
    axiosMock.onGet(getCourseMetadataApiUrl(courseId))
      .reply(200, Factory.build('navigationBar', 1, { isEnrolled: true }));

    const { result } = renderWithOwner();

    await waitFor(() => expect(result.current.courseStatus).toEqual(LOADED));
    expect(result.current).toEqual({
      courseStatus: LOADED,
      isEnrolled: true,
      org: 'edX',
      courseNumber: 'DemoX',
      courseTitle: 'Demonstration Course',
      tabs: expect.any(Array),
    });
    expect(result.current.tabs).toHaveLength(4);
    expect(result.current.tabs[0]).toEqual(expect.objectContaining({ slug: 'outline', title: 'Course' }));
  });

  it('is denied when the user has no access to the course', async () => {
    axiosMock.onGet(getCourseMetadataApiUrl(courseId))
      .reply(200, Factory.build('navigationBar', 1, { hasCourseAccess: false, isEnrolled: true }));

    const { result } = renderWithOwner();

    await waitFor(() => expect(result.current.courseStatus).toEqual(DENIED));
    expect(result.current).toEqual({ ...defaults, courseStatus: DENIED });
  });

  it('is denied on a 403, requested once', async () => {
    axiosMock.onGet(getCourseMetadataApiUrl(courseId)).reply(403, {});

    const { result } = renderWithOwner();

    await waitFor(() => expect(result.current.courseStatus).toEqual(DENIED));
    expect(result.current).toEqual({ ...defaults, courseStatus: DENIED });
    expect(axiosMock.history.get).toHaveLength(1);
  });

  it('fails on a 404', async () => {
    axiosMock.onGet(getCourseMetadataApiUrl(courseId)).reply(404);

    const { result } = renderWithOwner();

    await waitFor(() => expect(result.current.courseStatus).toEqual(FAILED));
    expect(result.current).toEqual({ ...defaults, courseStatus: FAILED });
  });

  it('fails on a 500, after retrying', async () => {
    axiosMock.onGet(getCourseMetadataApiUrl(courseId)).reply(500);

    const { result } = renderWithOwner();

    await waitFor(() => expect(result.current.courseStatus).toEqual(FAILED));
    expect(axiosMock.history.get).toHaveLength(4);
  });
});
