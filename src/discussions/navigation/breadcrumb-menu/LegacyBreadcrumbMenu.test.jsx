import React from 'react';

import { getAuthenticatedHttpClient, initializeMockApp } from '@openedx/frontend-base';
import {
  act, fireEvent, screen, waitFor,
} from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { Route, Routes } from 'react-router-dom';
import { Factory } from 'rosie';

import { getApiBaseUrl, Routes as ROUTES } from '@src/data/constants';
import { createTestQueryClient, seedQueryData } from '@src/tests/queryClient';
import { renderWithProviders } from '@src/tests/render';
import { courseConfigQuery, DEFAULT_CONFIG } from '@src/discussions/data/apiHooks';
import { courseTopicsQuery } from '@src/discussions/topics/data/apiHooks';
import { LegacyBreadcrumbMenu } from '@src/discussions/navigation/index';

import '@src/discussions/topics/data/__factories__';

const courseId = 'course-v1:edX+TestX+Test_Course';
const topicsApiUrl = `${getApiBaseUrl()}/api/discussion/v1/course_topics/${courseId}`;
let queryClient;
let axiosMock;

function renderComponent(path) {
  renderWithProviders(
    <Routes>
      {
        [
          ROUTES.POSTS.PATH,
          ROUTES.TOPICS.CATEGORY,
        ].map((route) => (
          <Route
            key={route}
            path={route}
            element={<LegacyBreadcrumbMenu />}
          />
        ))
      }
    </Routes>,
    { queryClient, route: path, discussionContext: { courseId } },
  );
}

describe('LegacyBreadcrumbMenu', () => {
  beforeEach(async () => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username: 'abc123',
        administrator: true,
        roles: [],
      },
    });

    queryClient = createTestQueryClient();
    seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, { ...DEFAULT_CONFIG, provider: 'legacy' });
    Factory.resetAll();
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    const data = {
      courseware_topics: Factory.buildList('category', 3),
      non_courseware_topics: Factory.buildList('topic', 3),
    };
    axiosMock
      .onGet(topicsApiUrl)
      .reply(200, data);
    await queryClient.fetchQuery(courseTopicsQuery(courseId));
  });

  it('shows the category dropdown with a category selected', async () => {
    renderComponent(`/${courseId}/category/category-1`);

    await waitFor(() => screen.findByText('category-1'));
    // The current category should be visible on the pagz
    const categoryDropdown = screen.queryByText('category-1');
    // Since a category is selected a subcategory dropdown should also be visible with "show all" selected by default
    const topicsDropdown = screen.queryByText('Show all');
    // A show all button should show up that lists topics in the current category
    expect(topicsDropdown).toBeInTheDocument();
    // Other categories should not be visible.
    expect(screen.queryByText('category-2')).not.toBeInTheDocument();

    // Click on the category dropdown.
    act(() => {
      fireEvent.click(categoryDropdown);
    });
    // Now other categories should be visible in the dropdown.
    expect(screen.queryByText('category-2')).toBeInTheDocument();
    // There are three categories but this has a length of 4 since the selected category name appears twice.
    expect(screen.queryAllByText('category-', { exact: false })).toHaveLength(4);

    // Now click on the topics dropdown
    act(() => {
      fireEvent.click(topicsDropdown);
    });
    // Topics in the category should be visible.
    expect(screen.queryAllByText('category-1-topic', { exact: false })).toHaveLength(4);
  });

  it('shows the category correct dropdown labels with a topic selected', async () => {
    renderComponent(`/${courseId}/topics/category-2-topic-1`);

    // Since a topic is selected, we have both a category and topic, so "show all shouldn't be visible"
    expect(screen.queryByText('Show all')).not.toBeInTheDocument();
    // The name of the category and topic should be visible.
    expect(screen.queryByText('category-2')).toBeInTheDocument();
    expect(screen.queryByText('category-2-topic 1')).toBeInTheDocument();
  });

  it('lists the non-courseware topics with one of them selected', async () => {
    const [selected, other] = Object.values(queryClient.getQueryData(courseTopicsQuery(courseId).queryKey).topics)
      .filter(topic => !topic.categoryId);
    renderComponent(`/${courseId}/topics/${selected.id}`);

    // A non-courseware topic has no category: one dropdown, titled with the topic.
    const dropdown = await screen.findByRole('button', { name: selected.name });
    expect(screen.queryByText('/')).not.toBeInTheDocument();

    act(() => {
      fireEvent.click(dropdown);
    });

    expect(screen.getByRole('link', { name: selected.name })).toHaveClass('active');
    const otherItem = screen.getByRole('link', { name: other.name });
    expect(otherItem).not.toHaveClass('active');
    expect(otherItem).toHaveAttribute('href', `/${courseId}/topics/${other.id}`);
    expect(screen.queryByText('category-1')).not.toBeInTheDocument();
  });
});
