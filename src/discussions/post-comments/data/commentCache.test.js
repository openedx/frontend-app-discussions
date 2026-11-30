import { createTestQueryClient } from '../../../tests/queryClient';
import {
  appendComment, commentKeys, patchComment, removeComment,
} from './commentCache';

const comment = (id, attrs = {}) => ({
  id, threadId: 'thread-1', parentId: null, renderedBody: `Body of ${id}`, voted: false, ...attrs,
});
const reply = (id, parentId, attrs = {}) => comment(id, { parentId, ...attrs });

const listData = (...pages) => ({
  pages: pages.map((comments, idx) => ({
    comments,
    pagination: { next: idx < pages.length - 1 ? 'next-url' : null, numPages: pages.length },
  })),
  pageParams: pages.map((_, idx) => idx + 1),
});

const threadParams = { reverseOrder: true, threadType: 'discussion', enableInContextSidebar: false };
const threadKey = commentKeys.thread('thread-1', threadParams);
const oldestFirstThreadKey = commentKeys.thread('thread-1', { ...threadParams, reverseOrder: false });
const otherThreadKey = commentKeys.thread('thread-2', threadParams);
const responsesKey = commentKeys.responses('c1', { reverseOrder: true });
const oldestFirstResponsesKey = commentKeys.responses('c1', { reverseOrder: false });

const idsIn = (client, key) => client.getQueryData(key).pages.map(page => page.comments.map(item => item.id));

let client;

describe('commentCache', () => {
  beforeEach(() => {
    client = createTestQueryClient();
  });

  describe('commentKeys', () => {
    it('nests every key under the app and resource', () => {
      expect(commentKeys.all).toEqual(['org.openedx.frontend.app.discussions', 'comments']);
      expect(commentKeys.threads()).toEqual([...commentKeys.all, 'thread']);
      expect(commentKeys.threadLists('t1')).toEqual([...commentKeys.all, 'thread', 't1']);
      expect(commentKeys.thread('t1', { ...threadParams, extra: 1 }))
        .toEqual([...commentKeys.all, 'thread', 't1', threadParams]);
      expect(commentKeys.allResponses()).toEqual([...commentKeys.all, 'responses']);
      expect(commentKeys.responsesLists('c1')).toEqual([...commentKeys.all, 'responses', 'c1']);
      expect(commentKeys.responses('c1', { reverseOrder: false, extra: 1 }))
        .toEqual([...commentKeys.all, 'responses', 'c1', { reverseOrder: false }]);
    });
  });

  describe('patchComment', () => {
    it('merges the patch into every copy, in both kinds of list, on any page', () => {
      client.setQueryData(threadKey, listData([comment('c1')], [comment('c2')]));
      client.setQueryData(oldestFirstThreadKey, listData([comment('c2'), comment('c1')]));
      client.setQueryData(responsesKey, listData([reply('r1', 'c1')], [reply('c2', 'c1')]));

      patchComment(client, 'c2', { voted: true, renderedBody: 'New' });

      expect(client.getQueryData(threadKey).pages[1].comments[0])
        .toEqual(comment('c2', { voted: true, renderedBody: 'New' }));
      expect(client.getQueryData(oldestFirstThreadKey).pages[0].comments[0])
        .toEqual(comment('c2', { voted: true, renderedBody: 'New' }));
      expect(client.getQueryData(responsesKey).pages[1].comments[0])
        .toEqual(reply('c2', 'c1', { voted: true, renderedBody: 'New' }));
      expect(client.getQueryData(threadKey).pages[0].comments[0]).toEqual(comment('c1'));
    });

    it('patches a reply in its responses list', () => {
      client.setQueryData(responsesKey, listData([reply('r1', 'c1'), reply('r2', 'c1')]));

      patchComment(client, 'r2', { endorsed: true });

      expect(client.getQueryData(responsesKey).pages[0].comments)
        .toEqual([reply('r1', 'c1'), reply('r2', 'c1', { endorsed: true })]);
    });

    it('leaves lists without the comment untouched', () => {
      const other = listData([comment('c9', { threadId: 'thread-2' })]);
      client.setQueryData(threadKey, listData([comment('c1')]));
      client.setQueryData(otherThreadKey, other);

      patchComment(client, 'c1', { voted: true });

      expect(client.getQueryData(otherThreadKey)).toBe(other);
    });

    it('does nothing when no list has the comment', () => {
      expect(() => patchComment(client, 'missing', { voted: true })).not.toThrow();
    });
  });

  describe('removeComment', () => {
    it('removes a response from every list of its thread', () => {
      client.setQueryData(threadKey, listData([comment('c1'), comment('c2')], [comment('c3')]));
      client.setQueryData(oldestFirstThreadKey, listData([comment('c3'), comment('c2'), comment('c1')]));

      removeComment(client, 'c2');

      expect(idsIn(client, threadKey)).toEqual([['c1'], ['c3']]);
      expect(idsIn(client, oldestFirstThreadKey)).toEqual([['c3', 'c1']]);
    });

    it('removes a reply from its parent responses lists, keeping the parent', () => {
      client.setQueryData(threadKey, listData([comment('c1')]));
      client.setQueryData(responsesKey, listData([reply('r1', 'c1'), reply('r2', 'c1')]));
      client.setQueryData(oldestFirstResponsesKey, listData([reply('r2', 'c1'), reply('r1', 'c1')]));

      removeComment(client, 'r1');

      expect(idsIn(client, responsesKey)).toEqual([['r2']]);
      expect(idsIn(client, oldestFirstResponsesKey)).toEqual([['r2']]);
      expect(idsIn(client, threadKey)).toEqual([['c1']]);
    });

    it('leaves the page structure and other lists alone', () => {
      const other = listData([comment('c9')]);
      client.setQueryData(threadKey, listData([comment('c1')], [comment('c2')]));
      client.setQueryData(otherThreadKey, other);

      removeComment(client, 'c1');

      expect(idsIn(client, threadKey)).toEqual([[], ['c2']]);
      expect(client.getQueryData(threadKey).pageParams).toEqual([1, 2]);
      expect(client.getQueryData(otherThreadKey)).toBe(other);
    });
  });

  describe('appendComment', () => {
    it('adds a response to the end of the last page of every list of its thread', () => {
      client.setQueryData(threadKey, listData([comment('c1')], [comment('c2')]));
      client.setQueryData(oldestFirstThreadKey, listData([comment('c2'), comment('c1')]));
      client.setQueryData(otherThreadKey, listData([comment('c9', { threadId: 'thread-2' })]));

      appendComment(client, comment('new'), { reverseOrder: true });

      expect(idsIn(client, threadKey)).toEqual([['c1'], ['c2', 'new']]);
      expect(idsIn(client, oldestFirstThreadKey)).toEqual([['c2', 'c1', 'new']]);
      expect(idsIn(client, otherThreadKey)).toEqual([['c9']]);
    });

    it('does not create a thread list for a response', () => {
      appendComment(client, comment('new'), { reverseOrder: true });

      expect(client.getQueryCache().findAll({ queryKey: commentKeys.all })).toHaveLength(0);
    });

    it('adds a reply to its parent responses lists, not to the thread', () => {
      client.setQueryData(threadKey, listData([comment('c1')]));
      client.setQueryData(responsesKey, listData([reply('r1', 'c1')]));
      client.setQueryData(oldestFirstResponsesKey, listData([reply('r1', 'c1')]));

      appendComment(client, reply('r2', 'c1'), { reverseOrder: true });

      expect(idsIn(client, responsesKey)).toEqual([['r1', 'r2']]);
      expect(idsIn(client, oldestFirstResponsesKey)).toEqual([['r1', 'r2']]);
      expect(idsIn(client, threadKey)).toEqual([['c1']]);
    });

    it('creates the responses lists of a comment that had no replies, for both sort orders', () => {
      client.setQueryData(threadKey, listData([comment('c1', { childCount: 0 })]));
      const expected = {
        pages: [{ comments: [reply('r1', 'c1')], pagination: { next: null, numPages: 1 } }],
        pageParams: [1],
      };

      appendComment(client, reply('r1', 'c1'), { reverseOrder: false });

      expect(client.getQueryData(oldestFirstResponsesKey)).toEqual(expected);
      expect(client.getQueryData(responsesKey)).toEqual(expected);
    });

    it('creates both lists when the responses queries exist but hold no data', () => {
      // A disabled `useCommentResponses` leaves an entry with no data in the cache.
      client.getQueryCache().build(client, { queryKey: responsesKey });

      appendComment(client, reply('r1', 'c1'), { reverseOrder: true });

      expect(idsIn(client, responsesKey)).toEqual([['r1']]);
      expect(idsIn(client, oldestFirstResponsesKey)).toEqual([['r1']]);
    });

    it('creates the list for the current order when only the other order is cached', () => {
      client.setQueryData(oldestFirstResponsesKey, listData([reply('r1', 'c1')]));

      appendComment(client, reply('r2', 'c1'), { reverseOrder: true });

      expect(idsIn(client, oldestFirstResponsesKey)).toEqual([['r1', 'r2']]);
      expect(idsIn(client, responsesKey)).toEqual([['r2']]);
    });

    it('does not add a comment twice', () => {
      client.setQueryData(threadKey, listData([comment('c1')]));

      appendComment(client, comment('c1'), { reverseOrder: true });

      expect(idsIn(client, threadKey)).toEqual([['c1']]);
    });
  });
});
