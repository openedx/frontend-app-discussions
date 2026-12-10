import type { ReactNode } from 'react';

import type { SidebarAvailabilityContext } from '@openedx/frontend-app-learning';
import { getAuthenticatedHttpClient, getSiteConfig } from '@openedx/frontend-base';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';

import { createTestQueryClient } from '@src/tests/queryClient';
import { unitTopicsQuery, useDiscussionsSidebarAvailable } from './data';

const courseId = 'course-v1:edX+DemoX+Demo_Course';
const configUrl = () => `${getSiteConfig().lmsBaseUrl}/api/discussion/v1/courses/${courseId}`;
const topicsUrl = () => `${getSiteConfig().lmsBaseUrl}/api/discussion/v2/course_topics/${courseId}`;

const withDiscussionTab = { tabs: [{ tabId: 'discussion', title: 'Discussion', url: '' }] };
const withoutDiscussionTab = { tabs: [{ tabId: 'courseware', title: 'Course', url: '' }] };

let axiosMock: MockAdapter;
let queryClient: QueryClient;

// Gives a request the time to go out.
const nextTick = () => new Promise<void>((resolve) => {
  setTimeout(resolve, 0);
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

const renderAvailable = (unitId: string, course: SidebarAvailabilityContext['course'] = withDiscussionTab) => (
  renderHook(() => useDiscussionsSidebarAvailable({ courseId, unitId, course }), { wrapper })
);

beforeEach(() => {
  queryClient = createTestQueryClient();
  axiosMock = new MockAdapter(getAuthenticatedHttpClient());
  axiosMock.onGet(configUrl()).reply(200, { provider: 'openedx' });
  axiosMock.onGet(topicsUrl()).reply(200, [
    { id: 'topic-1', usage_key: 'unit-1', enabled_in_context: true },
    { id: 'topic-2', usage_key: 'unit-2', enabled_in_context: false },
    { id: 'course-wide', usage_key: null, enabled_in_context: true },
  ]);
});

afterEach(() => {
  axiosMock.restore();
});

describe('useDiscussionsSidebarAvailable', () => {
  it('is available on a unit whose topic is enabled in context', async () => {
    const { result } = renderAvailable('unit-1');
    expect(result.current).toBe(false);
    await waitFor(() => expect(result.current).toBe(true));
  });

  it.each([
    ['whose topic is not enabled in context', 'unit-2'],
    ['with no topic', 'unit-3'],
  ])('is not available on a unit %s', async (_name, unitId) => {
    const { result } = renderAvailable(unitId);
    await waitFor(() => expect(queryClient.getQueryState(unitTopicsQuery(courseId).queryKey)?.status).toBe('success'));
    expect(result.current).toBe(false);
  });

  it('keeps only the topics of units', async () => {
    renderAvailable('unit-1');
    await waitFor(() => expect(queryClient.getQueryData(unitTopicsQuery(courseId).queryKey)).toHaveLength(2));
  });

  it('asks for no topics for a course on the legacy provider', async () => {
    axiosMock.onGet(configUrl()).reply(200, { provider: 'legacy' });
    const { result } = renderAvailable('unit-1');
    await waitFor(() => expect(queryClient.getQueryData(unitTopicsQuery(courseId).queryKey)).toEqual([]));
    expect(result.current).toBe(false);
    expect(axiosMock.history.get.map(({ url }) => url)).toEqual([configUrl()]);
  });

  it.each([
    ['without a discussion tab', withoutDiscussionTab],
    ['whose metadata has not arrived', {}],
  ])('asks for nothing for a course %s', async (_name, course) => {
    const { result } = renderAvailable('unit-1', course);
    await nextTick();
    expect(result.current).toBe(false);
    expect(axiosMock.history.get).toEqual([]);
  });

  it('does not retry an answer it was refused', async () => {
    axiosMock.onGet(configUrl()).reply(403);
    renderAvailable('unit-1');
    await waitFor(() => expect(queryClient.getQueryState(unitTopicsQuery(courseId).queryKey)?.status).toBe('error'));
    expect(axiosMock.history.get).toHaveLength(1);
  });

  it('retries a failure', async () => {
    axiosMock.onGet(configUrl()).reply(500);
    renderAvailable('unit-1');
    await waitFor(() => expect(queryClient.getQueryState(unitTopicsQuery(courseId).queryKey)?.status).toBe('error'));
    expect(axiosMock.history.get).toHaveLength(4);
  });
});
