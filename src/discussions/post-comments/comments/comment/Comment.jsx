import React, {
  useCallback, useContext, useMemo, useState,
} from 'react';
import PropTypes from 'prop-types';

import { Button, useToggle } from '@openedx/paragon';
import classNames from 'classnames';

import { useIntl } from '@openedx/frontend-base';

import HTMLLoader from '@src/components/HTMLLoader';
import { ContentActions, EndorsementStatus } from '@src/data/constants';
import { AlertBanner, Confirmation, EndorsedAlertBanner } from '@src/discussions/common';
import HoverCard from '@src/discussions/common/HoverCard';
import withPostingRestrictions from '@src/discussions/common/withPostingRestrictions';
import { useContentCreationRateLimited, useShouldShowEmailConfirmation } from '@src/discussions/data/apiHooks';
import { useUserPostingEnabled } from '@src/discussions/data/hooks';
import LikeButton from '@src/discussions/posts/post/LikeButton';
import { useActions } from '@src/discussions/utils';
import {
  useCommentResponses, useDeleteComment, useEditComment, useEndorseComment,
} from '@src/discussions/post-comments/data/apiHooks';
import messages from '@src/discussions/post-comments/messages';
import PostCommentsContext from '@src/discussions/post-comments/postCommentsContext';
import CommentEditor from './CommentEditor';
import CommentHeader from './CommentHeader';
import Reply from './Reply';

const Comment = ({
  comment,
  marginBottom,
  showFullThread = true,
  openRestrictionDialogue,
}) => {
  const {
    id, parentId, childCount, abuseFlagged, endorsed, threadId, endorsedAt, endorsedBy, endorsedByLabel, renderedBody,
    voted, following, voteCount, authorLabel, author, createdAt, lastEdit, rawBody, closed, closedBy, closeReason,
    editByLabel, closedByLabel, users: commentUsers,
  } = comment;
  const intl = useIntl();
  const hasChildren = childCount > 0;
  const isNested = Boolean(parentId);
  const { isClosed } = useContext(PostCommentsContext);
  const [isEditing, setEditing] = useState(false);
  const [isReplying, setReplying] = useState(false);
  const [isDeleting, showDeleteConfirmation, hideDeleteConfirmation] = useToggle(false);
  const [isReporting, showReportConfirmation, hideReportConfirmation] = useToggle(false);
  // This comment owns the query of its responses. A reply has no children, so it never fetches.
  const {
    comments: inlineReplies, hasNextPage: hasMorePages, fetchNextPage,
  } = useCommentResponses(id, { enabled: hasChildren && showFullThread });
  const { mutate: editComment } = useEditComment();
  const { mutate: endorseComment } = useEndorseComment();
  const { mutate: deleteComment } = useDeleteComment();
  const actions = useActions(comment);
  const isUserPrivilegedInPostingRestriction = useUserPostingEnabled();
  const shouldShowEmailConfirmation = useShouldShowEmailConfirmation();
  const contentCreationRateLimited = useContentCreationRateLimited();

  const endorseIcons = useMemo(() => (
    actions.find(({ action }) => action === EndorsementStatus.ENDORSED)
  ), [actions]);

  const handleEditContent = useCallback(() => {
    setEditing(true);
  }, []);

  const handleCommentEndorse = useCallback(() => {
    // Also refetches the thread, so its "answered" state updates.
    endorseComment({ commentId: id, endorsed: !endorsed, threadId });
  }, [id, endorsed, threadId]);

  const handleAbusedFlag = useCallback(() => {
    if (abuseFlagged) {
      editComment({ commentId: id, flagged: !abuseFlagged });
    } else {
      showReportConfirmation();
    }
  }, [abuseFlagged, id, showReportConfirmation]);

  const handleDeleteConfirmation = useCallback(() => {
    deleteComment({ commentId: id });
    hideDeleteConfirmation();
  }, [id, hideDeleteConfirmation]);

  const handleReportConfirmation = useCallback(() => {
    editComment({ commentId: id, flagged: !abuseFlagged });
    hideReportConfirmation();
  }, [abuseFlagged, id, hideReportConfirmation]);

  const handleCommentLike = useCallback(() => {
    editComment({ commentId: id, voted: !voted });
  }, [id, voted]);

  const actionHandlers = useMemo(() => ({
    [ContentActions.EDIT_CONTENT]: handleEditContent,
    [ContentActions.ENDORSE]: handleCommentEndorse,
    [ContentActions.DELETE]: showDeleteConfirmation,
    [ContentActions.REPORT]: handleAbusedFlag,
  }), [handleEditContent, handleCommentEndorse, showDeleteConfirmation, handleAbusedFlag]);

  const handleLoadMoreComments = useCallback(() => fetchNextPage(), [fetchNextPage]);

  const handleAddCommentButton = useCallback(() => {
    if (isUserPrivilegedInPostingRestriction) {
      setReplying(true);
    }
  }, [isUserPrivilegedInPostingRestriction]);

  const handleCloseEditor = useCallback(() => {
    setEditing(false);
  }, []);

  const handleAddCommentReply = useCallback(() => {
    setReplying(true);
  }, []);

  const handleCloseReplyEditor = useCallback(() => {
    setReplying(false);
  }, []);

  return (
    <div className={classNames({ 'mb-3': (showFullThread && !marginBottom) })}>
      {/* eslint-disable jsx-a11y/no-noninteractive-tabindex */}
      <div
        tabIndex="0"
        className="d-flex flex-column card on-focus border-0"
        data-testid={`comment-${id}`}
        role="listitem"
      >
        <Confirmation
          isOpen={isDeleting}
          title={intl.formatMessage(messages.deleteResponseTitle)}
          description={intl.formatMessage(messages.deleteResponseDescription)}
          onClose={hideDeleteConfirmation}
          confirmAction={handleDeleteConfirmation}
          closeButtonVariant="tertiary"
          confirmButtonText={intl.formatMessage(messages.deleteConfirmationDelete)}
        />
        {!abuseFlagged && (
          <Confirmation
            isOpen={isReporting}
            title={intl.formatMessage(messages.reportResponseTitle)}
            description={intl.formatMessage(messages.reportResponseDescription)}
            onClose={hideReportConfirmation}
            confirmAction={handleReportConfirmation}
            confirmButtonVariant="danger"
          />
        )}
        <EndorsedAlertBanner
          endorsed={endorsed}
          endorsedAt={endorsedAt}
          endorsedBy={endorsedBy}
          endorsedByLabel={endorsedByLabel}
        />
        <div className="d-flex flex-column post-card-comment px-4 pt-3.5 pb-10px" tabIndex="0">
          <HoverCard
            content={comment}
            actionHandlers={actionHandlers}
            handleResponseCommentButton={shouldShowEmailConfirmation || contentCreationRateLimited
              ? openRestrictionDialogue : handleAddCommentButton}
            addResponseCommentButtonMessage={intl.formatMessage(messages.addComment)}
            onLike={handleCommentLike}
            voted={voted}
            following={following}
            endorseIcons={endorseIcons}
          />
          <AlertBanner
            author={author}
            abuseFlagged={abuseFlagged}
            lastEdit={lastEdit}
            closed={closed}
            closedBy={closedBy}
            closeReason={closeReason}
            editByLabel={editByLabel}
            closedByLabel={closedByLabel}
          />
          <CommentHeader
            author={author}
            authorLabel={authorLabel}
            abuseFlagged={abuseFlagged}
            closed={closed}
            createdAt={createdAt}
            lastEdit={lastEdit}
            commentUsers={commentUsers}
          />
          {isEditing ? (
            <CommentEditor
              comment={{
                author,
                id,
                lastEdit,
                threadId,
                parentId,
                rawBody,
              }}
              onCloseEditor={handleCloseEditor}
              formClasses="pt-3"
            />
          ) : (
            <HTMLLoader
              cssClassName="comment-body html-loader text-break mt-14px font-style text-gray-700"
              componentId="comment"
              htmlNode={renderedBody}
              testId={id}
            />
          )}
          {voted && (
            <div className="ml-n1.5 mt-10px">
              <LikeButton
                count={voteCount}
                onClick={handleCommentLike}
                voted={voted}
              />
            </div>
          )}
          {inlineReplies.length > 0 && (
            <div className="d-flex flex-column mt-0.5" role="list">
              {inlineReplies.map(inlineReply => (
                <Reply
                  reply={inlineReply}
                  key={inlineReply.id}
                />
              ))}
            </div>
          )}
          {hasMorePages && (
            <Button
              onClick={handleLoadMoreComments}
              variant="link"
              block="true"
              className="line-height-24 font-style pt-10px border-0 font-weight-500 pb-0"
              data-testid="load-more-comments-responses"
            >
              {intl.formatMessage(messages.loadMoreComments)}
            </Button>
          )}
          {!isNested && showFullThread && (
            isReplying ? (
              <div className="mt-2.5">
                <CommentEditor
                  comment={{ threadId, parentId: id }}
                  edit={false}
                  onCloseEditor={handleCloseReplyEditor}
                />
              </div>
            ) : (
              !isClosed && isUserPrivilegedInPostingRestriction && (inlineReplies.length >= 5) && (
                <Button
                  className="d-flex flex-grow mt-2 font-style font-weight-500 text-primary-500 add-comment-btn rounded-0"
                  variant="plain"
                  style={{ height: '36px' }}
                  data-testid="add-comment-2"
                  onClick={shouldShowEmailConfirmation || contentCreationRateLimited
                    ? openRestrictionDialogue : handleAddCommentReply}
                >
                  {intl.formatMessage(messages.addComment)}
                </Button>
              )
            )
          )}
        </div>
      </div>
    </div>
  );
};

Comment.propTypes = {
  // The response, or a reply shown without its thread.
  comment: PropTypes.shape({
    id: PropTypes.string.isRequired,
    threadId: PropTypes.string.isRequired,
    parentId: PropTypes.string,
    childCount: PropTypes.number,
    abuseFlagged: PropTypes.bool,
    endorsed: PropTypes.bool,
    endorsedAt: PropTypes.string,
    endorsedBy: PropTypes.string,
    endorsedByLabel: PropTypes.string,
    renderedBody: PropTypes.string,
    rawBody: PropTypes.string,
    voted: PropTypes.bool,
    following: PropTypes.bool,
    voteCount: PropTypes.number,
    author: PropTypes.string,
    authorLabel: PropTypes.string,
    createdAt: PropTypes.string,
    lastEdit: PropTypes.shape({}),
    closed: PropTypes.bool,
    closedBy: PropTypes.string,
    closeReason: PropTypes.string,
    editByLabel: PropTypes.string,
    closedByLabel: PropTypes.string,
    users: PropTypes.shape({}),
    editableFields: PropTypes.arrayOf(PropTypes.string),
  }).isRequired,
  marginBottom: PropTypes.bool,
  showFullThread: PropTypes.bool,
  openRestrictionDialogue: PropTypes.func.isRequired,
};

Comment.defaultProps = {
  marginBottom: false,
  showFullThread: true,
};

export default React.memo(withPostingRestrictions(Comment));
