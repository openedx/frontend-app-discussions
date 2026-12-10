import { camelCaseObject, getAuthenticatedHttpClient, getSiteConfig } from '@openedx/frontend-base';
import type { SidebarAvailabilityContext } from '@openedx/frontend-app-learning';
import { queryOptions, useQuery } from '@tanstack/react-query';

import { appId } from '@src/constants';

/*
 * What the sidebar needs to know before any of the app loads: whether a unit has a discussion topic enabled in
 * context. This module is in the app's static imports (through `app.ts`), so it imports nothing from
 * `src/discussions/`, and asks the two endpoints itself.
 */

// Names only the fields the sidebar reads: the endpoint returns many more.
export interface UnitTopic {
  id: string;
  usageKey: string | null;
  enabledInContext: boolean;
}

export const getCourseDiscussionConfig = async (courseId: string): Promise<{ provider?: string }> => {
  const { data } = await getAuthenticatedHttpClient()
    .get(`${getSiteConfig().lmsBaseUrl}/api/discussion/v1/courses/${courseId}`);
  return data;
};

export const getCourseTopics = async (courseId: string): Promise<UnitTopic[]> => {
  const { data } = await getAuthenticatedHttpClient()
    .get(`${getSiteConfig().lmsBaseUrl}/api/discussion/v2/course_topics/${courseId}`);
  return camelCaseObject(data);
};

const getHttpStatus = (error: unknown) => (error as { response?: { status?: number } })?.response?.status;

// The course's unit topics. Only the `openedx` provider has them: the legacy provider uses the discussion XBlock.
export const unitTopicsQuery = (courseId: string) => queryOptions({
  queryKey: [appId, 'sidebar', 'unitTopics', courseId] as const,
  queryFn: async () => {
    const config = await getCourseDiscussionConfig(courseId);
    if (config.provider !== 'openedx') {
      return [];
    }
    const topics = await getCourseTopics(courseId);
    return topics.filter(topic => topic.usageKey);
  },
  // A 4xx is an answer: no sidebar.
  retry: (failureCount, error) => {
    const status = getHttpStatus(error);
    return !(status && status >= 400 && status < 500) && failureCount < 3;
  },
  refetchOnWindowFocus: false,
});

const isEnabledInContext = (topics: UnitTopic[], unitId: string | null) => (
  !!topics.find(topic => topic.usageKey === unitId)?.enabledInContext
);

/**
 * The discussions widget's availability check: whether the unit's discussion topic is enabled in context. Learning
 * calls it while its sidebar provider renders, for as long as the courseware page is up, and loads the topics through
 * it once the course metadata shows a discussion tab. The trigger and the panel do not ask again: Learning renders
 * them only while this says yes, so a site that replaces it decides alone where the sidebar shows.
 */
export const useDiscussionsSidebarAvailable = ({ courseId, unitId, course }: SidebarAvailabilityContext): boolean => {
  const hasDiscussionTab = !!course.tabs?.some(tab => tab.tabId === 'discussion');
  const { data: enabled = false } = useQuery({
    ...unitTopicsQuery(courseId),
    enabled: hasDiscussionTab,
    select: (topics) => isEnabledInContext(topics, unitId),
  });
  return enabled;
};
