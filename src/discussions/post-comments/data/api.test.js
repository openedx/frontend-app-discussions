import MockAdapter from 'axios-mock-adapter';
import { Factory } from 'rosie';

import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import { initializeMockApp } from '@edx/frontend-platform/testing';

import {
  deleteComment, getCommentResponses, getCommentsApiUrl, getThreadComments, postComment, updateComment,
} from './api';

import './__factories__';

const threadId = 'test-thread';
const commentId = 'comment-1';
const content = 'Test comment';
const newComment = 'Edited comment';
const commentsApiUrl = getCommentsApiUrl();
let axiosMock = null;

const lastPostData = () => JSON.parse(axiosMock.history.post[axiosMock.history.post.length - 1].data);

describe('Post comments view api tests', () => {
  beforeEach(() => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username: 'abc123',
        administrator: true,
        roles: [],
      },
    });
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    Factory.resetAll();
  });

  afterEach(() => {
    axiosMock.reset();
  });

  it('successfully get thread comments', async () => {
    axiosMock.onGet(commentsApiUrl).reply(200, Factory.build('commentsResult'));
    const data = await getThreadComments(threadId, { threadType: 'discussion' });

    expect(data.results.map(comment => comment.id)).toEqual(['comment-1', 'comment-2', 'comment-3']);
    expect(axiosMock.history.get[0].params).toMatchObject({
      thread_id: threadId,
      requested_fields: 'profile_image',
      enable_in_context_sidebar: false,
      merge_question_type_responses: null,
    });
  });

  it('merges question type responses for questions', async () => {
    axiosMock.onGet(commentsApiUrl).reply(200, Factory.build('commentsResult'));
    await getThreadComments(threadId, { threadType: 'question', page: 2, reverseOrder: true });

    expect(axiosMock.history.get[0].params).toMatchObject({
      page: 2, reverse_order: true, merge_question_type_responses: true,
    });
  });

  it('failed to fetch thread comments', async () => {
    axiosMock.onGet(commentsApiUrl).reply(404);

    await expect(getThreadComments(threadId)).rejects.toMatchObject({ response: { status: 404 } });
  });

  it('denied to fetch thread comments', async () => {
    axiosMock.onGet(commentsApiUrl).reply(403, {});

    await expect(getThreadComments(threadId)).rejects.toMatchObject({ response: { status: 403 } });
  });

  test('successfully fetched comment responses', async () => {
    axiosMock.onGet(`${commentsApiUrl}${commentId}/`)
      .reply(200, Factory.build('commentsResult', null, { parentId: commentId }));
    const data = await getCommentResponses(commentId, { page: 1, reverseOrder: false });

    expect(data.results.map(comment => comment.id)).toEqual(['comment-1', 'comment-2', 'comment-3']);
    expect(data.results.every(comment => comment.parent_id === commentId)).toBe(true);
    expect(axiosMock.history.get[0].params).toMatchObject({
      page: 1, reverse_order: false, requested_fields: 'profile_image',
    });
  });

  it('failed to fetch comment responses', async () => {
    axiosMock.onGet(`${commentsApiUrl}${commentId}/`).reply(404);

    await expect(getCommentResponses(commentId)).rejects.toMatchObject({ response: { status: 404 } });
  });

  it('denied to fetch comment responses', async () => {
    axiosMock.onGet(`${commentsApiUrl}${commentId}/`).reply(403, {});

    await expect(getCommentResponses(commentId)).rejects.toMatchObject({ response: { status: 403 } });
  });

  test('successfully added comment', async () => {
    axiosMock.onPost(commentsApiUrl)
      .reply(200, Factory.build('comment', {
        thread_id: threadId,
        raw_body: content,
        rendered_body: content,
        parent_id: 'parent_id',
      }));
    const data = await postComment(content, threadId, 'parent_id', true, 'recaptcha-token');

    expect(data).toMatchObject({ thread_id: threadId, raw_body: content, parent_id: 'parent_id' });
    expect(lastPostData()).toEqual({
      thread_id: threadId,
      raw_body: content,
      parent_id: 'parent_id',
      enable_in_context_sidebar: true,
      captcha_token: 'recaptcha-token',
    });
  });

  it('failed to add comment', async () => {
    axiosMock.onPost(commentsApiUrl).reply(404);

    await expect(postComment(content, threadId, 'parent_id', false, 'recaptcha-token'))
      .rejects.toMatchObject({ response: { status: 404 } });
  });

  it('denied to add comment', async () => {
    axiosMock.onPost(commentsApiUrl).reply(403, {});

    await expect(postComment(content, threadId, 'parent_id', false, 'recaptcha-token'))
      .rejects.toMatchObject({ response: { status: 403 } });
  });

  test('comment updated successfully', async () => {
    axiosMock.onPatch(`${commentsApiUrl}${commentId}/`)
      .reply(200, Factory.build('comment', {
        id: commentId,
        raw_body: newComment,
        rendered_body: newComment,
      }));
    const data = await updateComment(commentId, { comment: newComment, editReasonCode: 'reason-1' });

    expect(data).toMatchObject({ id: commentId, raw_body: newComment });
    expect(JSON.parse(axiosMock.history.patch[0].data)).toEqual({
      raw_body: newComment, edit_reason_code: 'reason-1',
    });
  });

  it('sends the flag, vote and endorsement fields', async () => {
    axiosMock.onPatch(`${commentsApiUrl}${commentId}/`).reply(200, Factory.build('comment', { id: commentId }));
    await updateComment(commentId, { voted: true, flagged: true, endorsed: false });

    expect(JSON.parse(axiosMock.history.patch[0].data)).toEqual({
      voted: true, abuse_flagged: true, endorsed: false,
    });
  });

  it('failed to update comment', async () => {
    axiosMock.onPatch(`${commentsApiUrl}${commentId}/`).reply(404);

    await expect(updateComment(commentId, { comment: newComment }))
      .rejects.toMatchObject({ response: { status: 404 } });
  });

  it('denied to update comment', async () => {
    axiosMock.onPatch(`${commentsApiUrl}${commentId}/`).reply(403, {});

    await expect(updateComment(commentId, { comment: newComment }))
      .rejects.toMatchObject({ response: { status: 403 } });
  });

  test('comment removed successfully', async () => {
    axiosMock.onDelete(`${commentsApiUrl}${commentId}/`).reply(201);

    await expect(deleteComment(commentId)).resolves.toBeUndefined();
    expect(axiosMock.history.delete).toHaveLength(1);
  });

  it('failed to remove comment', async () => {
    axiosMock.onDelete(`${commentsApiUrl}${commentId}/`).reply(404);

    await expect(deleteComment(commentId)).rejects.toMatchObject({ response: { status: 404 } });
  });

  it('denied to remove comment', async () => {
    axiosMock.onDelete(`${commentsApiUrl}${commentId}/`).reply(403, {});

    await expect(deleteComment(commentId)).rejects.toMatchObject({ response: { status: 403 } });
  });

  it('successfully added comment with default parentId', async () => {
    axiosMock.onPost(commentsApiUrl).reply(200, Factory.build('comment', {
      thread_id: threadId,
      raw_body: content,
      rendered_body: content,
      parent_id: null, // Explicitly expect null in response
    }));
    const data = await postComment(content, threadId, null, false, '');

    expect(data.parent_id).toBeNull();
    expect(lastPostData()).toMatchObject({ parent_id: null, captcha_token: '' });
  });

  it('successfully added comment with explicit enableInContextSidebar false', async () => {
    axiosMock.onPost(commentsApiUrl).reply(200, Factory.build('comment', {
      thread_id: threadId,
      raw_body: content,
      rendered_body: content,
    }));
    await postComment(content, threadId, null, false, 'recaptcha-token');

    expect(lastPostData()).toMatchObject({ enable_in_context_sidebar: false, captcha_token: 'recaptcha-token' });
  });

  it('successfully added comment with empty recaptchaToken', async () => {
    axiosMock.onPost(commentsApiUrl).reply(200, Factory.build('comment', {
      thread_id: threadId,
      raw_body: content,
      rendered_body: content,
    }));
    await postComment(content, threadId, null, true, '');

    expect(lastPostData()).toMatchObject({ enable_in_context_sidebar: true, captcha_token: '' });
  });

  it('successfully added comment with undefined parentId', async () => {
    axiosMock.onPost(commentsApiUrl).reply(200, Factory.build('comment', {
      thread_id: threadId,
      raw_body: content,
      rendered_body: content,
      parent_id: null, // Expect null as the function should handle undefined as null
    }));
    const data = await postComment(content, threadId, undefined, false, '');

    expect(data.parent_id).toBeNull();
    expect(lastPostData()).not.toHaveProperty('parent_id');
  });

  it('successfully added comment with null recaptchaToken', async () => {
    axiosMock.onPost(commentsApiUrl).reply(200, Factory.build('comment', {
      thread_id: threadId,
      raw_body: content,
      rendered_body: content,
    }));
    await postComment(content, threadId, null, false, null);

    expect(lastPostData()).toMatchObject({ captcha_token: null });
  });
});
