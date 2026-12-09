import React, { useEffect } from 'react';
import PropTypes from 'prop-types';

import { screen } from '@testing-library/react';
import { Context as ResponsiveContext } from 'react-responsive';

import { initializeMockApp } from '@openedx/frontend-base';

import { PostsStatusFilter } from '@src/data/constants';
import { renderWithProviders } from '@src/tests/render';
import { useLearnersContext } from '@src/discussions/learners/data/LearnersContext';
import messages from '@src/discussions/messages';
import { useTopicsContext } from '@src/discussions/topics/data/TopicsContext';
import { PostsProvider } from './data/PostsContext';
import NoResults from './NoResults';

const courseId = 'course-v1:edX+DemoX+Demo_Course';

function renderComponent(postsState = undefined) {
  return renderWithProviders(
    <ResponsiveContext.Provider value={{ width: 1280 }}>
      <PostsProvider initialState={postsState}>
        <NoResults />
      </PostsProvider>
    </ResponsiveContext.Provider>,
    { route: `/${courseId}/`, discussionContext: { courseId } },
  );
}

// Set the topic and learner filters through their contexts, then render `NoResults`.
const WithFilters = ({ filters }) => {
  const { setUsernameSearch } = useLearnersContext();
  const { setLegacyFilter, setInContextFilter } = useTopicsContext();
  useEffect(() => {
    if (filters.usernameSearch) { setUsernameSearch(filters.usernameSearch); }
    if (filters.legacyFilter) { setLegacyFilter(filters.legacyFilter); }
    if (filters.inContextFilter) { setInContextFilter(filters.inContextFilter); }
  }, []);
  return <NoResults />;
};

WithFilters.propTypes = {
  filters: PropTypes.shape({
    usernameSearch: PropTypes.string,
    legacyFilter: PropTypes.string,
    inContextFilter: PropTypes.string,
  }).isRequired,
};

function renderWithFilters(filters) {
  return renderWithProviders(<WithFilters filters={filters} />, { discussionContext: { courseId } });
}

describe('NoResults', () => {
  beforeEach(async () => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username: 'abc123',
        administrator: true,
        roles: [],
      },
    });
  });

  test('component skips rendering if there are no filters', async () => {
    renderComponent();
    expect(
      screen.queryByText(messages.removeFilters.defaultMessage),
    ).not.toBeInTheDocument();
  });

  test('remove filters displays when filter is added', async () => {
    renderComponent({ filters: { status: PostsStatusFilter.UNANSWERED } });
    expect(
      screen.queryByText(messages.removeFilters.defaultMessage),
    ).toBeInTheDocument();
  });

  test('remove keywords displays when filter is added', async () => {
    renderComponent({ filters: { search: 'test' } });
    expect(
      screen.queryByText(messages.removeKeywords.defaultMessage),
    ).toBeInTheDocument();
  });

  test('remove keywords displays when a learner is searched', async () => {
    renderWithFilters({ usernameSearch: 'abc' });
    expect(
      screen.queryByText(messages.removeKeywords.defaultMessage),
    ).toBeInTheDocument();
  });

  test.each(['legacyFilter', 'inContextFilter'])('remove keywords only displays for a topic filter (%s)', async (filter) => {
    renderWithFilters({ [filter]: 'topic' });
    expect(
      screen.queryByText(messages.removeKeywordsOnly.defaultMessage),
    ).toBeInTheDocument();
  });
});
