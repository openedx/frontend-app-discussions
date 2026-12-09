import { resolveRouteByRole } from '@openedx/frontend-base';
import { renderHook } from '@testing-library/react';

import { discussionsRole } from '@src/constants';
import { createTestQueryClient } from '@src/tests/queryClient';
import { createWrapper } from '@src/tests/render';
import { useMainAppUrl, useMainAppUrlBuilder } from './useMainAppUrl';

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

describe('useMainAppUrl', () => {
  const path = '/course-v1:edX+DemoX+Demo_Course/posts/thread-1';
  const renderUrl = (basePath) => renderHook(() => useMainAppUrl(path), {
    wrapper: createWrapper({ queryClient: createTestQueryClient(), route: '/', discussionContext: { basePath } }),
  }).result.current;

  it('uses the route the site provides for the discussions role, also from the sidebar', () => {
    provideRole(discussionsRole, { url: '/discussions', isInternal: true });
    expect(renderUrl('')).toBe(`${window.location.origin}/discussions${path}`);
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

describe('useMainAppUrlBuilder', () => {
  const path = '/course-v1:edX+DemoX+Demo_Course/posts/thread-1';

  it('gives a stable function that builds the same URLs', () => {
    provideRole(discussionsRole, { url: '/discussions', isInternal: true });
    const { result, rerender } = renderHook(() => useMainAppUrlBuilder(), {
      wrapper: createWrapper({ queryClient: createTestQueryClient(), route: '/', discussionContext: { basePath: '' } }),
    });
    const first = result.current;
    expect(first(path)).toBe(`${window.location.origin}/discussions${path}`);

    rerender();
    expect(result.current).toBe(first);
  });
});
