import { useContext } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { renderHook, screen } from '@testing-library/react';
import { useLocation } from 'react-router-dom';

import { initializeMockApp } from '@edx/frontend-platform';

import { APP_ID } from '../data/queryClient';
import DiscussionContext from '../discussions/common/context';
import { createTestQueryClient, seedQueryData } from './queryClient';
import { createWrapper, renderWithProviders } from './render';

const Probe = () => {
  const { courseId } = useContext(DiscussionContext);
  const { pathname } = useLocation();
  const { data } = useQuery({ queryKey: [APP_ID, 'probe'], queryFn: () => 'fetched' });
  return <div>{`${courseId} ${pathname} ${data}`}</div>;
};

describe('renderWithProviders', () => {
  beforeEach(() => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3, username: 'abc123', administrator: true, roles: [],
      },
    });
  });

  it('renders inside the router, the discussion context and the query client', async () => {
    const queryClient = createTestQueryClient();
    seedQueryData(queryClient, [APP_ID, 'probe'], 'seeded');

    const result = renderWithProviders(<Probe />, {
      queryClient,
      route: '/course-v1:edX+DemoX+Demo_Course/posts',
      discussionContext: { courseId: 'course-v1:edX+DemoX+Demo_Course' },
    });

    expect(await screen.findByText(
      'course-v1:edX+DemoX+Demo_Course /course-v1:edX+DemoX+Demo_Course/posts seeded',
    )).toBeInTheDocument();
    expect(result.queryClient).toBe(queryClient);
  });

  it('creates a query client when none is given', () => {
    const { queryClient } = renderWithProviders(<div>hello</div>);
    expect(queryClient).toBeDefined();
    expect(screen.getByText('hello')).toBeInTheDocument();
  });

  it('builds a wrapper for renderHook', () => {
    const queryClient = createTestQueryClient();
    const { result } = renderHook(() => useQueryClient(), {
      wrapper: createWrapper({ queryClient }),
    });
    expect(result.current).toBe(queryClient);
  });
});
