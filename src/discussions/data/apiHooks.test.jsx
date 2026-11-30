import { act, renderHook, waitFor } from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { Factory } from 'rosie';

import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import { initializeMockApp } from '@edx/frontend-platform/testing';

import { courseMetadataQuery } from '../../components/NavigationBar/data/apiHooks';
import { createTestQueryClient, seedQueryData } from '../../tests/queryClient';
import { createWrapper } from '../../tests/render';
import { getDiscussionsConfigUrl, getDiscussionsSettingsUrl } from './api';
import {
  courseConfigQuery,
  DEFAULT_CONFIG,
  setContentCreationRateLimited,
  useContentCreationRateLimited,
  useCourseConfig,
  useCourseConfigQuery,
  useIsCourseConfigLoaded,
  useIsUserLearner,
  useShouldShowEmailConfirmation,
} from './apiHooks';

import './__factories__';

const courseId = 'course-v1:edX+TestX+Test_Course';
let axiosMock;
let queryClient;

const renderPassive = (hook) => renderHook(hook, {
  wrapper: createWrapper({ queryClient, discussionContext: { courseId } }),
});

const seedConfig = (config) => seedQueryData(
  queryClient,
  courseConfigQuery(courseId).queryKey,
  { ...DEFAULT_CONFIG, ...config },
);

const seedCourseAccess = (hasAccess = true) => seedQueryData(
  queryClient,
  courseMetadataQuery(courseId).queryKey,
  { courseAccess: { hasAccess }, isEnrolled: true, tabs: [] },
);

describe('config apiHooks', () => {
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
    Factory.resetAll();
    queryClient = createTestQueryClient();
  });

  afterEach(() => {
    axiosMock.reset();
  });

  describe('courseConfigQuery', () => {
    it('fetches the config, camelCased, with enableInContext', async () => {
      axiosMock.onGet(getDiscussionsConfigUrl(courseId))
        .reply(200, Factory.build('config', { provider: 'openedx', is_email_verified: true }));

      const config = await queryClient.fetchQuery(courseConfigQuery(courseId));

      expect(config).toEqual({
        allowAnonymous: false,
        allowAnonymousToPeers: false,
        hasModerationPrivileges: false,
        userRoles: ['Student'],
        provider: 'openedx',
        isEmailVerified: true,
        enableInContext: true,
      });
      expect(axiosMock.history.get).toHaveLength(1);
    });

    it('disables in-context for the legacy provider', async () => {
      axiosMock.onGet(getDiscussionsConfigUrl(courseId))
        .reply(200, Factory.build('config', { provider: 'legacy' }));

      const config = await queryClient.fetchQuery(courseConfigQuery(courseId));

      expect(config.enableInContext).toBe(false);
    });

    it('adds the division settings for moderators', async () => {
      axiosMock.onGet(getDiscussionsConfigUrl(courseId))
        .reply(200, Factory.build('config', { has_moderation_privileges: true }));
      axiosMock.onGet(getDiscussionsSettingsUrl(courseId))
        .reply(200, Factory.build('settings', { division_scheme: 'cohort' }));

      const config = await queryClient.fetchQuery(courseConfigQuery(courseId));

      expect(config.settings).toEqual({
        divisionScheme: 'cohort',
        alwaysDivideInlineDiscussions: false,
        dividedInlineDiscussions: [],
        dividedCourseWideDiscussions: [],
      });
    });

    it('fails once on a 403, without retrying', async () => {
      axiosMock.onGet(getDiscussionsConfigUrl(courseId)).reply(403);

      await expect(queryClient.fetchQuery(courseConfigQuery(courseId))).rejects.toThrow();
      expect(axiosMock.history.get).toHaveLength(1);
    });
  });

  describe('useCourseConfigQuery', () => {
    it('fetches when enabled', async () => {
      axiosMock.onGet(getDiscussionsConfigUrl(courseId)).reply(200, Factory.build('config'));

      const { result } = renderPassive(() => useCourseConfigQuery(courseId));

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data.userRoles).toEqual(['Student']);
    });

    it('does not fetch when disabled', () => {
      const { result } = renderPassive(() => useCourseConfigQuery(courseId, { enabled: false }));

      expect(result.current.isLoading).toBe(false);
      expect(axiosMock.history.get).toHaveLength(0);
    });
  });

  describe('useCourseConfig', () => {
    it('returns the defaults before the config loads, without fetching', () => {
      const { result } = renderPassive(() => useCourseConfig());

      expect(result.current).toEqual(DEFAULT_CONFIG);
      expect(axiosMock.history.get).toHaveLength(0);
    });

    it('returns the cached config merged over the defaults', () => {
      seedConfig({ hasModerationPrivileges: true, provider: 'openedx' });

      const { result } = renderPassive(() => useCourseConfig());

      expect(result.current).toEqual({
        ...DEFAULT_CONFIG,
        hasModerationPrivileges: true,
        provider: 'openedx',
      });
    });

    it('keeps the same object while the data does not change', () => {
      seedConfig({ isGroupTa: true });

      const { result, rerender } = renderPassive(() => useCourseConfig());
      const first = result.current;
      rerender();

      expect(result.current).toBe(first);
    });
  });

  describe('useIsCourseConfigLoaded', () => {
    it('is false until the config is cached', () => {
      const { result } = renderPassive(() => useIsCourseConfigLoaded());

      expect(result.current).toBe(false);
    });

    it('is true once the config is cached', () => {
      seedConfig({});

      const { result } = renderPassive(() => useIsCourseConfigLoaded());

      expect(result.current).toBe(true);
    });
  });

  describe('useIsUserLearner', () => {
    it('is false while the course metadata has not loaded', () => {
      seedConfig({});

      const { result } = renderPassive(() => useIsUserLearner());

      expect(result.current).toBe(false);
    });

    it('is true for a plain user once the course access is known', () => {
      seedConfig({});
      seedCourseAccess(true);

      const { result } = renderPassive(() => useIsUserLearner());

      expect(result.current).toBe(true);
    });

    it('is true for a plain user who is denied access', () => {
      seedConfig({});
      seedCourseAccess(false);

      const { result } = renderPassive(() => useIsUserLearner());

      expect(result.current).toBe(true);
    });

    it.each([
      'hasModerationPrivileges',
      'isGroupTa',
      'isUserAdmin',
      'isCourseAdmin',
      'isCourseStaff',
    ])('is false when %s', (privilege) => {
      seedConfig({ [privilege]: true });
      seedCourseAccess(true);

      const { result } = renderPassive(() => useIsUserLearner());

      expect(result.current).toBe(false);
    });
  });

  describe('useShouldShowEmailConfirmation', () => {
    it.each([
      [false, true, true],
      [true, true, false],
      [false, false, false],
    ])('isEmailVerified %s, onlyVerifiedUsersCanPost %s: %s', (isEmailVerified, onlyVerifiedUsersCanPost, expected) => {
      seedConfig({ isEmailVerified, onlyVerifiedUsersCanPost });

      const { result } = renderPassive(() => useShouldShowEmailConfirmation());

      expect(result.current).toBe(expected);
    });

    it('is falsy before the config loads', () => {
      const { result } = renderPassive(() => useShouldShowEmailConfirmation());

      expect(result.current).toBeFalsy();
    });
  });

  describe('content creation rate limit', () => {
    it('is false by default', () => {
      seedConfig({});

      const { result } = renderPassive(() => useContentCreationRateLimited());

      expect(result.current).toBe(false);
    });

    it('reads the flag the server sends', () => {
      seedConfig({ contentCreationRateLimited: true });

      const { result } = renderPassive(() => useContentCreationRateLimited());

      expect(result.current).toBe(true);
    });

    it('is set by setContentCreationRateLimited', async () => {
      seedConfig({});
      const { result } = renderPassive(() => useContentCreationRateLimited());

      act(() => setContentCreationRateLimited(queryClient, courseId));

      await waitFor(() => expect(result.current).toBe(true));
      expect(queryClient.getQueryData(courseConfigQuery(courseId).queryKey).contentCreationRateLimited).toBe(true);
    });

    it('does not create a config entry when there is none', () => {
      setContentCreationRateLimited(queryClient, courseId);

      expect(queryClient.getQueryData(courseConfigQuery(courseId).queryKey)).toBeUndefined();
    });
  });
});
