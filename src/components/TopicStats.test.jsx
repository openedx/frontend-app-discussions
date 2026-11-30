import { screen } from '@testing-library/react';

import { initializeMockApp } from '@edx/frontend-platform';

import { courseConfigQuery, DEFAULT_CONFIG } from '../discussions/data/apiHooks';
import { createTestQueryClient, seedQueryData } from '../tests/queryClient';
import { renderWithProviders } from '../tests/render';
import TopicStats from './TopicStats';

const courseId = 'course-v1:edX+DemoX+Demo_Course';

const renderTopicStats = (config) => {
  const queryClient = createTestQueryClient();
  seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, { ...DEFAULT_CONFIG, ...config });
  return renderWithProviders(
    <TopicStats threadCounts={{ discussion: 3, question: 2 }} activeFlags={4} inactiveFlags={1} />,
    { queryClient, discussionContext: { courseId } },
  );
};

describe('TopicStats', () => {
  beforeEach(() => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username: 'abc123',
        administrator: true,
        roles: [],
      },
    });
  });

  it('shows the thread counts', () => {
    renderTopicStats();

    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
  });

  it.each([
    [{}, false],
    [{ hasModerationPrivileges: true }, true],
    [{ isGroupTa: true }, true],
  ])('with config %o, shows the reported stats: %s', (config, shown) => {
    renderTopicStats(config);

    expect(Boolean(screen.queryByText('/1', { exact: false }))).toBe(shown);
  });
});
