import { getSiteConfig, mergeAppConfig, resolveRouteByRole } from '@openedx/frontend-base';
import { renderHook } from '@testing-library/react';

import { appId, discussionsRole, learningRole } from '../constants';
import { createTestQueryClient } from '../tests/queryClient';
import { createWrapper } from '../tests/render';
import { isProfileImageEnabled, postMessageToParent, useMainAppUrl } from './utils';

jest.mock('@openedx/frontend-base', () => {
  const actual = jest.requireActual('@openedx/frontend-base');
  return {
    ...actual,
    resolveRouteByRole: jest.fn(actual.resolveRouteByRole),
  };
});

const { resolveRouteByRole: actualResolveRouteByRole } = jest.requireActual('@openedx/frontend-base');

// What the site provides for `role`: `route` (or `null`), and the real resolution for any other role.
const provideRole = (role, route) => {
  resolveRouteByRole.mockImplementation((requested, params) => (
    requested === role ? route : actualResolveRouteByRole(requested, params)
  ));
};

afterEach(() => {
  resolveRouteByRole.mockImplementation(actualResolveRouteByRole);
});

describe('isProfileImageEnabled', () => {
  afterEach(() => {
    mergeAppConfig(appId, { ENABLE_PROFILE_IMAGE: false });
  });

  it('is off by default', () => {
    expect(isProfileImageEnabled()).toBe(false);
  });

  it.each([
    [true, true],
    ['true', true],
    [false, false],
    ['false', false],
    ['', false],
  ])('given %p, returns %p', (value, expected) => {
    mergeAppConfig(appId, { ENABLE_PROFILE_IMAGE: value });
    expect(isProfileImageEnabled()).toBe(expected);
  });
});

describe('postMessageToParent', () => {
  const originalParent = window.parent;
  const message = { type: 'some.event', payload: { a: 1 } };
  let postMessage;

  beforeEach(() => {
    postMessage = jest.fn();
    Object.defineProperty(window, 'parent', { value: { postMessage }, configurable: true });
  });

  afterEach(() => {
    Object.defineProperty(window, 'parent', { value: originalParent, configurable: true });
  });

  it.each([
    ['nothing provides the learning role', null],
    ['Learning is in the same site', { url: '/learning', isInternal: true }],
  ])('posts to this origin and to the LMS when %s', (_name, route) => {
    provideRole(learningRole, route);
    postMessageToParent('some.event', { a: 1 });
    expect(postMessage).toHaveBeenCalledTimes(2);
    expect(postMessage).toHaveBeenCalledWith(message, window.location.origin);
    expect(postMessage).toHaveBeenCalledWith(message, getSiteConfig().lmsBaseUrl);
  });

  it('posts to the origin of an external learning route, and to the LMS', () => {
    provideRole(learningRole, { url: 'https://learning.example.com/learning/', isInternal: false });
    postMessageToParent('some.event', { a: 1 });
    expect(postMessage).toHaveBeenCalledTimes(2);
    expect(postMessage).toHaveBeenCalledWith(message, 'https://learning.example.com');
    expect(postMessage).toHaveBeenCalledWith(message, getSiteConfig().lmsBaseUrl);
    expect(postMessage).not.toHaveBeenCalledWith(message, window.location.origin);
  });

  it('does nothing when not framed', () => {
    Object.defineProperty(window, 'parent', { value: window, configurable: true });
    postMessageToParent('some.event');
    expect(postMessage).not.toHaveBeenCalled();
  });
});

describe('useMainAppUrl', () => {
  const path = '/course-v1:edX+DemoX+Demo_Course/posts/thread-1';
  const renderUrl = (basePath) => renderHook(() => useMainAppUrl(path), {
    wrapper: createWrapper({ queryClient: createTestQueryClient(), route: '/', discussionContext: { basePath } }),
  }).result.current;

  it('uses the route the site provides for the discussions role, also from the sidebar', () => {
    provideRole(discussionsRole, { url: '/discussions', isInternal: true });
    expect(renderUrl('/discussions/sidebar')).toBe(`${window.location.origin}/discussions${path}`);
  });

  it('uses an external discussions route as configured', () => {
    provideRole(discussionsRole, { url: 'https://discussions.example.com/app/', isInternal: false });
    expect(renderUrl('/discussions')).toBe(`https://discussions.example.com/app${path}`);
  });

  it('falls back to the mount path when nothing provides the role', () => {
    provideRole(discussionsRole, null);
    expect(renderUrl('/somewhere')).toBe(`${window.location.origin}/somewhere${path}`);
    expect(renderUrl('')).toBe(`${window.location.origin}${path}`);
  });
});
