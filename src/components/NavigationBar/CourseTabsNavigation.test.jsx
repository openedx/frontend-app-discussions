import { screen } from '@testing-library/react';
import { Factory } from 'rosie';

import { initializeMockApp } from '@edx/frontend-platform';

import { createTestQueryClient, seedQueryData } from '../../tests/queryClient';
import { renderWithProviders } from '../../tests/render';
import { getCourseHomeCourseMetadata } from './data/api';
import { courseMetadataQuery } from './data/apiHooks';
import CourseTabsNavigation from './CourseTabsNavigation';

import './data/__factories__';

jest.mock('./data/api', () => ({
  ...jest.requireActual('./data/api'),
  getCourseHomeCourseMetadata: jest.fn(),
}));

const courseId = 'course-v1:edX+DemoX+Demo_Course';

describe('CourseTabsNavigation', () => {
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

  it('shows the course tabs, with discussion active', () => {
    const queryClient = createTestQueryClient();
    const metadata = Factory.build('navigationBar', 1, { isEnrolled: true });
    seedQueryData(queryClient, courseMetadataQuery(courseId).queryKey, {
      courseAccess: { hasAccess: true },
      isEnrolled: true,
      tabs: metadata.tabs.map(({ tab_id: slug, title, url }) => ({ slug, title, url })),
    });

    renderWithProviders(<CourseTabsNavigation />, { queryClient, discussionContext: { courseId } });

    expect(screen.getAllByRole('link').map(link => link.textContent))
      .toEqual(expect.arrayContaining(['Course', 'Progress', 'Discussion', 'Instructor']));
    expect(screen.getAllByText('Discussion')[0].closest('a')).toHaveClass('active');
  });

  it('shows no tabs before the course metadata loads, and does not fetch it', () => {
    renderWithProviders(<CourseTabsNavigation />, { discussionContext: { courseId } });

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(getCourseHomeCourseMetadata).not.toHaveBeenCalled();
  });
});
