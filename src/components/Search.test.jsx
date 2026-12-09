import { act, fireEvent, screen } from '@testing-library/react';

import { initializeMockApp } from '@openedx/frontend-base';

import { useLearnersContext } from '@src/discussions/learners/data/LearnersContext';
import { usePostsContext } from '@src/discussions/posts/data/PostsContext';
import { useTopicsContext } from '@src/discussions/topics/data/TopicsContext';
import { renderWithProviders } from '@src/tests/render';
import Search from './Search';

const courseId = 'course-v1:edX+DemoX+Demo_Course';

// Shows the search state of each list, so the test can see what Search set.
const SearchState = () => {
  const { filters: { search } } = usePostsContext();
  const { legacyFilter } = useTopicsContext();
  const { usernameSearch } = useLearnersContext();
  return (
    <>
      <span data-testid="post-search">{search}</span>
      <span data-testid="topic-search">{legacyFilter}</span>
      <span data-testid="learner-search">{usernameSearch}</span>
    </>
  );
};

const renderSearch = (page) => renderWithProviders(
  <>
    <Search />
    <SearchState />
  </>,
  { discussionContext: { courseId, page } },
);

const search = async (text) => {
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: text } });
  await act(async () => fireEvent.click(screen.getByTestId('search-icon')));
};

describe('Search', () => {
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

  it.each([
    ['posts', 'post-search'],
    ['my-posts', 'post-search'],
    ['topics', 'topic-search'],
    ['learners', 'learner-search'],
  ])('sets the search of the %s page', async (page, testId) => {
    renderSearch(page);

    await search('query');

    expect(screen.getByTestId(testId)).toHaveTextContent('query');
    expect(screen.getByRole('searchbox')).toHaveValue('query');
  });

  it('clears every search', async () => {
    renderSearch('posts');
    await search('query');

    await act(async () => fireEvent.reset(screen.getByRole('search')));

    expect(screen.getByTestId('post-search')).toBeEmptyDOMElement();
    expect(screen.getByTestId('topic-search')).toBeEmptyDOMElement();
    expect(screen.getByTestId('learner-search')).toBeEmptyDOMElement();
  });
});
