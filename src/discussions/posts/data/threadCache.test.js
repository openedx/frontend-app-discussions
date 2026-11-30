import { createTestQueryClient } from '../../../tests/queryClient';
import {
  findThreadInLists,
  findThreadListEntry,
  mergeAvatars,
  patchThread,
  removeThread,
  syncDetails,
  threadKeys,
} from './threadCache';

const courseId = 'course-v1:edX+DemoX+Demo_Course';

const thread = (id, attrs = {}) => ({
  id, title: `Title of ${id}`, voted: false, abuseFlaggedCount: 0, ...attrs,
});

const listData = (...pages) => ({
  pages: pages.map(threads => ({
    threads,
    pagination: { count: 10, numPages: 2 },
    textSearchRewrite: null,
  })),
  pageParams: pages.map((_, idx) => idx + 1),
});

const allListKey = threadKeys.list(courseId, { endpoint: 'threads' });
const topicListKey = threadKeys.list(courseId, { endpoint: 'threads', topicIds: ['topic-1'] });
const otherListKey = threadKeys.list(courseId, { endpoint: 'learner' });

const threadsIn = (client, key) => client.getQueryData(key).pages.map(page => page.threads);

let client;

describe('threadCache', () => {
  beforeEach(() => {
    client = createTestQueryClient();
  });

  describe('threadKeys', () => {
    it('nests every key under the app and resource', () => {
      expect(threadKeys.all).toEqual(['org.openedx.frontend.app.discussions', 'threads']);
      expect(threadKeys.lists(courseId)).toEqual([...threadKeys.all, 'list', courseId]);
      expect(threadKeys.list(courseId, { a: 1 })).toEqual([...threadKeys.all, 'list', courseId, { a: 1 }]);
      expect(threadKeys.details()).toEqual([...threadKeys.all, 'detail']);
      expect(threadKeys.detail('t1')).toEqual([...threadKeys.all, 'detail', 't1']);
      expect(threadKeys.avatars()).toEqual([...threadKeys.all, 'avatars']);
    });
  });

  describe('findThreadInLists', () => {
    it('finds a thread on any page of any list', () => {
      client.setQueryData(allListKey, listData([thread('t1')], [thread('t2')]));

      expect(findThreadInLists(client, 't2')).toEqual(thread('t2'));
    });

    it('returns undefined when no list has it', () => {
      client.setQueryData(allListKey, listData([thread('t1')]));

      expect(findThreadInLists(client, 't9')).toBeUndefined();
    });

    it('returns undefined with no lists', () => {
      expect(findThreadInLists(client, 't1')).toBeUndefined();
    });

    it('ignores the detail and avatars entries', () => {
      client.setQueryData(threadKeys.detail('t1'), thread('t1'));
      client.setQueryData(threadKeys.avatars(), { t1: {} });

      expect(findThreadInLists(client, 't1')).toBeUndefined();
    });

    it('prefers the most recently updated list', () => {
      jest.useFakeTimers();
      try {
        jest.setSystemTime(1000);
        client.setQueryData(allListKey, listData([thread('t1', { title: 'old' })]));
        jest.setSystemTime(2000);
        client.setQueryData(topicListKey, listData([thread('t1', { title: 'new' })]));

        expect(findThreadListEntry(client, 't1')).toEqual({
          thread: thread('t1', { title: 'new' }), updatedAt: 2000,
        });
      } finally {
        jest.useRealTimers();
      }
    });
  });

  describe('patchThread', () => {
    it('patches the detail entry and every list that holds the thread', () => {
      client.setQueryData(threadKeys.detail('t1'), thread('t1'));
      client.setQueryData(allListKey, listData([thread('t1'), thread('t2')], [thread('t3')]));
      client.setQueryData(topicListKey, listData([thread('t1')]));

      patchThread(client, 't1', { voted: true });

      expect(client.getQueryData(threadKeys.detail('t1')).voted).toBe(true);
      expect(threadsIn(client, allListKey)[0][0].voted).toBe(true);
      expect(threadsIn(client, allListKey)[0][1].voted).toBe(false);
      expect(threadsIn(client, topicListKey)[0][0].voted).toBe(true);
    });

    it('keeps the old abuseFlaggedCount, as only lists return it', () => {
      client.setQueryData(allListKey, listData([thread('t1', { abuseFlaggedCount: 2 })]));

      patchThread(client, 't1', { ...thread('t1'), abuseFlaggedCount: undefined, abuseFlagged: true });

      expect(threadsIn(client, allListKey)[0][0]).toMatchObject({ abuseFlaggedCount: 2, abuseFlagged: true });
    });

    it('turns a missing abuseFlaggedCount into false, as updateThreadSuccess did', () => {
      client.setQueryData(threadKeys.detail('t1'), { id: 't1' });

      patchThread(client, 't1', { voted: true });

      expect(client.getQueryData(threadKeys.detail('t1'))).toEqual({ id: 't1', voted: true, abuseFlaggedCount: false });
    });

    it('does not create a detail entry', () => {
      client.setQueryData(allListKey, listData([thread('t1')]));

      patchThread(client, 't1', { voted: true });

      expect(client.getQueryData(threadKeys.detail('t1'))).toBeUndefined();
    });

    it('leaves lists without the thread untouched', () => {
      client.setQueryData(allListKey, listData([thread('t1')]));
      client.setQueryData(otherListKey, listData([thread('t2')]));
      const before = client.getQueryData(otherListKey);

      patchThread(client, 't1', { voted: true });

      expect(client.getQueryData(otherListKey)).toBe(before);
    });

    it('keeps the pagination of the pages it patches', () => {
      client.setQueryData(allListKey, listData([thread('t1')]));

      patchThread(client, 't1', { voted: true });

      expect(client.getQueryData(allListKey).pages[0].pagination).toEqual({ count: 10, numPages: 2 });
      expect(client.getQueryData(allListKey).pageParams).toEqual([1]);
    });
  });

  describe('syncDetails', () => {
    it('replaces the detail entries that exist with the fresh threads', () => {
      client.setQueryData(threadKeys.detail('t1'), thread('t1', { title: 'stale' }));

      syncDetails(client, [thread('t1', { title: 'fresh' }), thread('t2')]);

      expect(client.getQueryData(threadKeys.detail('t1'))).toEqual(thread('t1', { title: 'fresh' }));
      expect(client.getQueryData(threadKeys.detail('t2'))).toBeUndefined();
    });
  });

  describe('removeThread', () => {
    it('removes the thread from every list page and drops its detail entry', () => {
      client.setQueryData(threadKeys.detail('t2'), thread('t2'));
      client.setQueryData(allListKey, listData([thread('t1'), thread('t2')], [thread('t3')]));
      client.setQueryData(topicListKey, listData([thread('t2')]));

      removeThread(client, 't2');

      expect(threadsIn(client, allListKey)).toEqual([[thread('t1')], [thread('t3')]]);
      expect(threadsIn(client, topicListKey)).toEqual([[]]);
      expect(client.getQueryCache().find({ queryKey: threadKeys.detail('t2'), exact: true })).toBeUndefined();
    });

    it('does not touch other threads or their details', () => {
      client.setQueryData(threadKeys.detail('t1'), thread('t1'));
      client.setQueryData(allListKey, listData([thread('t1')]));

      removeThread(client, 't2');

      expect(client.getQueryData(threadKeys.detail('t1'))).toEqual(thread('t1'));
      expect(threadsIn(client, allListKey)).toEqual([[thread('t1')]]);
    });
  });

  describe('mergeAvatars', () => {
    const image = (name) => ({ profile: { image: { imageUrlSmall: `${name}.png` } } });

    it('merges the users of every thread into the avatars entry', () => {
      mergeAvatars(client, [thread('t1', { users: { alice: image('alice') } })]);
      mergeAvatars(client, [
        thread('t2', { users: { bob: image('bob') } }),
        thread('t3', { users: { alice: image('alice2') } }),
        thread('t4'),
      ]);

      expect(client.getQueryData(threadKeys.avatars())).toEqual({
        alice: image('alice2'),
        bob: image('bob'),
      });
    });

    it('does nothing when no thread has users', () => {
      mergeAvatars(client, [thread('t1')]);

      expect(client.getQueryData(threadKeys.avatars())).toBeUndefined();
    });
  });
});
