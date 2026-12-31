import {
  fireEvent, screen, waitFor, within,
} from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { act } from 'react-dom/test-utils';
import {
  generatePath, Route, Routes,
} from 'react-router-dom';
import { Factory } from 'rosie';

import { camelCaseObject, getAuthenticatedHttpClient, initializeMockApp } from '@openedx/frontend-base';

import { courseBlocksQuery } from '@src/data/apiHooks';
import { getApiBaseUrl, Routes as ROUTES, ThreadType } from '@src/data/constants';
import { createTestQueryClient, seedQueryData } from '@src/tests/queryClient';
import { renderWithProviders } from '@src/tests/render';
import { getCohortsApiUrl } from '@src/discussions/cohorts/data/api';
import { courseConfigQuery, DEFAULT_CONFIG } from '@src/discussions/data/apiHooks';
import { getCoursesApiUrl } from '@src/discussions/learners/data/api';
import { courseTopicsQuery } from '@src/discussions/topics/data/apiHooks';
import { getThreadsApiUrl } from './data/api';
import { threadKeys } from './data/apiHooks';
import { PostsProvider } from './data/PostsContext';
import { PostsView } from './index';

import './data/__factories__';
import '@src/discussions/cohorts/data/__factories__';
import '@src/discussions/topics/data/__factories__';

const courseId = 'course-v1:edX+TestX+Test_Course';
const coursesApiUrl = getCoursesApiUrl();
const threadsApiUrl = getThreadsApiUrl();
const topicsApiUrl = `${getApiBaseUrl()}/api/discussion/v1/course_topics/${courseId}`;
let queryClient;
let axiosMock;
const username = 'abc123';

async function renderComponent({
  postId, topicId, category, myPosts, enableInContextSidebar = false, postsState,
} = { myPosts: false }) {
  let path = generatePath(ROUTES.POSTS.ALL_POSTS, { courseId });
  let page = 'posts';
  if (postId) {
    path = generatePath(ROUTES.POSTS.ALL_POSTS, { courseId, postId });
    page = 'posts';
  } else if (topicId) {
    path = generatePath(ROUTES.POSTS.PATH, { courseId, topicId });
    page = 'topics';
  } else if (category) {
    path = generatePath(ROUTES.TOPICS.CATEGORY, { courseId, category });
    page = 'category';
  } else if (myPosts) {
    path = generatePath(ROUTES.POSTS.MY_POSTS, { courseId });
    page = 'my-posts';
  }
  await renderWithProviders(
    <PostsProvider initialState={postsState}>
      <Routes>
        {
          [
            ROUTES.POSTS.PATH,
            ROUTES.POSTS.MY_POSTS,
            ROUTES.POSTS.ALL_POSTS,
            ROUTES.TOPICS.CATEGORY,
          ].map((route) => (
            <Route key={route} path={route} element={<PostsView />} />
          ))
        }
      </Routes>
    </PostsProvider>,
    {
      queryClient,
      route: path,
      discussionContext: {
        courseId,
        postId,
        topicId,
        category,
        page,
        enableInContextSidebar,
      },
    },
  );
}

describe('PostsView', () => {
  const threadCount = 6;
  beforeEach(async () => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username,
        administrator: true,
        roles: [],
      },
    });
    Factory.resetAll();
    queryClient = createTestQueryClient();
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    axiosMock.onGet(getCohortsApiUrl(courseId)).reply(200, Factory.buildList('cohort', 1));
    axiosMock.onGet(threadsApiUrl)
      .reply((args) => {
        const threadAttrs = { previewBody: 'thread preview body' };
        if (args.params.author) {
          threadAttrs.author = args.params.author;
        }
        const result = Factory.build('threadsResult', {}, {
          topicId: undefined,
          count: threadCount,
          threadAttrs,
          pageSize: 6,
        });
        // Like the server, only return the threads of the requested topics.
        if (args.params.topic_id) {
          const topicIds = args.params.topic_id.split(',');
          result.results = result.results.filter(thread => topicIds.includes(thread.topic_id));
        }
        return [200, result];
      });
    axiosMock
      .onGet(topicsApiUrl)
      .reply(200, {
        courseware_topics: Factory.buildList('category', 2),
        non_courseware_topics: Factory.buildList('topic', 3, {}, { topicPrefix: 'ncw' }),
      });
  });

  function setupData({ config = {}, blocks = {} } = {}) {
    seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, {
      ...DEFAULT_CONFIG,
      hasModerationPrivileges: true,
      ...config,
    });
    seedQueryData(queryClient, courseBlocksQuery(courseId, username).queryKey, {
      blocks: { 'test-usage-key': { topics: ['some-topic-2', 'some-topic-0'] }, ...blocks },
      topics: {},
      chapters: [],
    });
  }

  describe('Basic', () => {
    test('displays a list of all posts', async () => {
      setupData();
      await act(async () => {
        await renderComponent();
      });
      expect(await screen.findAllByText(/this is thread-\d+/i)).toHaveLength(threadCount);
    });

    test('renders the posts as a list, with the load more button outside it', async () => {
      setupData();
      axiosMock.onGet(threadsApiUrl).reply(200, Factory.build('threadsResult', {}, {
        topicId: undefined,
        count: threadCount,
        threadAttrs: { previewBody: 'thread preview body' },
        pageSize: 3,
      }));
      await act(async () => {
        await renderComponent();
      });
      const loadMore = await screen.findByRole('button', { name: /load more/i });
      const list = screen.getByRole('list');

      expect(within(list).getAllByRole('listitem')).toHaveLength(3);
      expect(list).not.toContainElement(loadMore);
      expect(screen.queryAllByRole('option')).toHaveLength(0);
    });

    test('moves the focus between posts with the arrow keys', async () => {
      setupData();
      await act(async () => {
        await renderComponent();
      });
      await screen.findAllByText(/this is thread-\d+/i);
      const posts = Array.from(document.querySelectorAll('li > a.discussion-post'));

      act(() => posts[0].focus());
      fireEvent.keyDown(posts[0], { key: 'ArrowDown' });
      expect(posts[1]).toHaveFocus();
      fireEvent.keyDown(posts[1], { key: 'ArrowUp' });
      expect(posts[0]).toHaveFocus();
    });

    test('displays a list of user posts', async () => {
      setupData();
      axiosMock.onGet(`${coursesApiUrl}${courseId}/learner/`, { username, count_flagged: true })
        .reply(() => {
          const threadAttrs = { previewBody: 'thread preview body', author: username };
          return [200, Factory.build('threadsResult', {}, {
            topicId: undefined,
            count: threadCount,
            threadAttrs,
            pageSize: 6,
          })];
        });

      await act(async () => {
        await renderComponent({ myPosts: true });
      });

      expect(await screen.findAllByText('abc123')).toHaveLength(threadCount);
    });

    test('displays a list of posts in a topic', async () => {
      setupData();
      await act(async () => {
        await renderComponent({ topicId: 'test-topic-1' });
      });
      expect(await screen.findAllByText(/this is thread-\d+ in topic test-topic-1/i))
        .toHaveLength(Math.ceil(threadCount / 3));
    });

    test.each([true, false])(
      'displays a list of posts in a category with grouping at subsection = %s',
      async (grouping) => {
        setupData({
          blocks: {
            'test-usage-key': {
              type: 'vertical',
              topics: ['test-topic-2', 'test-topic-0'],
              parent: 'test-seq-key',
            },
            'test-seq-key': { type: 'sequential', topics: ['test-topic-0', 'test-topic-1', 'test-topic-2'] },
          },
          config: { groupAtSubsection: grouping, hasModerationPrivileges: true, provider: 'openedx' },
        });
        await act(async () => {
          await renderComponent({ category: 'test-usage-key', enableInContextSidebar: true, p: true });
        });
        const topicThreadCount = Math.ceil(threadCount / 3);
        expect(await screen.findAllByText(/this is thread-\d+ in topic test-topic-2/i))
          .toHaveLength(topicThreadCount);
        expect(screen.queryAllByText(/this is thread-\d+ in topic test-topic-0/i))
          .toHaveLength(topicThreadCount);
        // When grouping is enabled, topic 1 will be shown, but not otherwise.
        expect(screen.queryAllByText(/this is thread-\d+ in topic test-topic-1/i))
          .toHaveLength(grouping ? topicThreadCount : 0);
      },
    );

    test('shows the search results and clears the search', async () => {
      setupData();
      await act(async () => {
        await renderComponent({ postsState: { filters: { search: 'thread' } } });
      });

      expect(await screen.findByText('Showing 6 results for "thread"')).toBeInTheDocument();
      expect(axiosMock.history.get[axiosMock.history.get.length - 1].params).toMatchObject({ text_search: 'thread' });

      await act(async () => {
        fireEvent.click(screen.getByText('Clear results'));
      });

      expect(screen.queryByText(/Showing 6 results/i)).not.toBeInTheDocument();
      expect(axiosMock.history.get[axiosMock.history.get.length - 1].params.text_search).toBeUndefined();
    });

    test('shows "Searching..." while a search fails', async () => {
      setupData();
      axiosMock.reset();
      axiosMock.onGet(threadsApiUrl).reply(500);
      await act(async () => {
        await renderComponent({ postsState: { filters: { search: 'thread' } } });
      });

      await waitFor(() => expect(axiosMock.history.get.length).toBeGreaterThanOrEqual(4));
      expect(screen.getByText('Searching...')).toBeInTheDocument();
    });

    test.each([
      { postsState: undefined, shown: true },
      { postsState: { filters: { search: 'thread' } }, shown: false },
      { postsState: { filters: { cohort: '1' } }, shown: false },
      { postsState: { sortedBy: 'voteCount' }, shown: false },
    ])('puts a direct-linked post below the pinned ones, unless filtered or sorted ($postsState)', async ({ postsState, shown }) => {
      setupData();
      queryClient.setQueryData(threadKeys.detail('direct-thread'), camelCaseObject(Factory.build('thread', {
        id: 'direct-thread', title: 'Direct thread', pinned: false,
      })));
      Factory.reset('thread');
      await act(async () => {
        await renderComponent({ postId: 'direct-thread', postsState });
      });
      await screen.findAllByText(/this is thread-\d+/i);

      const titles = screen.getAllByText(/this is thread-\d+|direct thread/i).map(node => node.textContent);
      if (shown) {
        // Threads 1 and 2 are pinned.
        expect(titles.slice(0, 2)).toEqual([
          'This is Thread-1 in topic test-topic-1', 'This is Thread-2 in topic test-topic-2',
        ]);
        expect(titles.indexOf('Direct thread')).toEqual(2);
        expect(titles).toHaveLength(threadCount + 1);
      } else {
        expect(titles).not.toContain('Direct thread');
      }
    });

    test('shows no results for a filtered empty list', async () => {
      setupData();
      axiosMock.reset();
      axiosMock.onGet(threadsApiUrl).reply(200, Factory.build('threadsResult', {}, { count: 0 }));
      await act(async () => {
        await renderComponent({ postsState: { filters: { search: 'nothing' } } });
      });

      expect(await screen.findByText('No results found')).toBeInTheDocument();
    });

    test('loads more posts', async () => {
      setupData();
      axiosMock.reset();
      axiosMock.onGet(threadsApiUrl).reply((args) => [200, Factory.build('threadsResult', {}, {
        topicId: undefined,
        count: 4,
        page: args.params.page,
        pageSize: 2,
      })]);
      await act(async () => {
        await renderComponent();
      });
      expect(await screen.findAllByText(/this is thread-\d+/i)).toHaveLength(2);

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /load more posts/i }));
      });

      await waitFor(() => expect(screen.getAllByText(/this is thread-\d+/i)).toHaveLength(4));
      expect(axiosMock.history.get[axiosMock.history.get.length - 1].params).toMatchObject({ page: 2 });
      expect(screen.queryByRole('button', { name: /load more posts/i })).not.toBeInTheDocument();
    });
  });

  describe('Filtering', () => {
    let dropDownButton;

    function lastQueryParams() {
      const { params } = axiosMock.history.get[axiosMock.history.get.length - 1];
      return params;
    }

    beforeEach(async () => {
      setupData();
      await queryClient.fetchQuery(courseTopicsQuery(courseId));

      await act(async () => {
        await renderComponent();
      });
      dropDownButton = screen.getByRole('button', {
        name: /all posts sorted by recent activity/i,
      });
      await act(async () => {
        fireEvent.click(dropDownButton);
      });
      await screen.findByLabelText('cohort 1');
    });

    test('test that the filter bar works', async () => {
      // 3 type filters: all, discussion, question
      // 5 status filters: any, unread, following, reported, unanswered
      // 3 sort: activity, comments, likes
      // 2 cohort: all groups, 1 api mock response cohort
      expect(screen.queryAllByRole('radio')).toHaveLength(14);
    });

    test('test that the cohorts filter works', async () => {
      await act(async () => {
        fireEvent.click(screen.getByLabelText('cohort 1'));
      });

      dropDownButton = screen.getByRole('button', {
        name: /All posts in Cohort 1 sorted by recent activity/i,
      });

      expect(dropDownButton).toBeInTheDocument();
    });

    describe.each([
      {
        label: 'Discussions',
        queryParam: { thread_type: ThreadType.DISCUSSION },
      },
      {
        label: 'Questions',
        queryParam: { thread_type: ThreadType.QUESTION },
      },
      {
        label: 'Unread',
        queryParam: { view: 'unread' },
      },
      {
        label: 'Unanswered',
        queryParam: { view: 'unanswered' },
      },
      {
        label: 'Following',
        queryParam: { following: true },
      },
      {
        label: 'Reported',
        queryParam: { flagged: true },
      },
      {
        label: 'Most activity',
        queryParam: { order_by: 'comment_count' },
      },
      {
        label: 'Most likes',
        queryParam: { order_by: 'vote_count' },
      },
      {
        label: 'All groups',
        queryParam: { group_id: undefined },
      },
      {
        label: 'cohort 1',
        queryParam: { group_id: 'cohort-1' },
      },
    ])(
      'one at a time',
      ({
        label,
        queryParam,
      }) => {
        test(`select "${label}"`, async () => {
          await act(async () => {
            fireEvent.click(screen.getByLabelText(label));
          });
          // Assert that changing the filters results in the correct query
          expect(lastQueryParams()).toMatchObject(queryParam);
        });
      },
    );

    describe.each([
      {
        firstClick: 'Discussions',
        secondClick: 'Unanswered',
        selected: ['Questions', 'Unanswered'],
      },
      {
        firstClick: 'Unanswered',
        secondClick: 'Discussions',
        selected: ['Discussions', 'Any'],
      },
    ])(
      'incompatible combinations',
      ({
        firstClick,
        secondClick,
        selected,
      }) => {
        test(`select "${firstClick}" then "${secondClick}"`, async () => {
          await act(async () => {
            fireEvent.click(screen.getByLabelText(firstClick));
          });
          await act(async () => {
            fireEvent.click(dropDownButton);
          });
          await act(async () => {
            fireEvent.click(screen.getByLabelText(secondClick));
          });
          await act(async () => {
            fireEvent.click(dropDownButton);
          });
          expect(screen.getAllByTestId('selected')[0]).toHaveTextContent(selected[0]);
          expect(screen.getAllByTestId('selected')[1]).toHaveTextContent(selected[1]);
        });
      },
    );
  });
});
