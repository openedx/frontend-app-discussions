import MockAdapter from 'axios-mock-adapter';

import { getConfig } from '@edx/frontend-platform';
import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import { initializeMockApp } from '@edx/frontend-platform/testing';

import { getHttpErrorStatus } from '../../utils';
import { getCoursesApiUrl, sendEmailForAccountActivation, uploadFile } from './api';

const courseId = 'course-v1:edX+TestX+Test_Course';
const coursesApiUrl = getCoursesApiUrl();

let axiosMock = null;

describe('Threads/Posts api tests', () => {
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

  test('successfully completes upload requests', async () => {
    axiosMock.onPost(`${coursesApiUrl}${courseId}/upload`)
      .reply(200, { location: 'http://test/file.jpg' });
    const response = await uploadFile(new Blob(['sample data']), 'sample_file.jpg', courseId, 'root');
    expect(response.location).toEqual('http://test/file.jpg');
  });

  test('successfully send email for account activation', async () => {
    axiosMock.onPost(`${getConfig().LMS_BASE_URL}/api/send_account_activation_email`)
      .reply(200, { success: true });

    await expect(sendEmailForAccountActivation()).resolves.toEqual({ success: true });
  });

  test.each([
    { status: 500, description: 'server error' },
    { status: 403, description: 'unauthorized' },
  ])('fails to send email for account activation ($description)', async ({ status }) => {
    axiosMock.onPost(`${getConfig().LMS_BASE_URL}/api/send_account_activation_email`)
      .reply(status);

    const error = await sendEmailForAccountActivation().catch(e => e);

    expect(getHttpErrorStatus(error)).toEqual(status);
  });
});
