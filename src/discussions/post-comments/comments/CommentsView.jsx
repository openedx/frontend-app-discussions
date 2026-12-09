import React, { useCallback, useContext, useState } from 'react';
import PropTypes from 'prop-types';

import { Button, Spinner } from '@openedx/paragon';

import { useIntl } from '@openedx/frontend-base';

import { ThreadType } from '@src/data/constants';
import withPostingRestrictions from '@src/discussions/common/withPostingRestrictions';
import { useContentCreationRateLimited, useShouldShowEmailConfirmation } from '@src/discussions/data/apiHooks';
import { useUserPostingEnabled } from '@src/discussions/data/hooks';
import { isLastElementOfList } from '@src/discussions/utils';
import { usePostComments } from '@src/discussions/post-comments/data/hooks';
import messages from '@src/discussions/post-comments/messages';
import PostCommentsContext from '@src/discussions/post-comments/postCommentsContext';
import { Comment, ResponseEditor } from './comment';

const CommentsView = ({ threadType, openRestrictionDialogue }) => {
  const intl = useIntl();
  const [addingResponse, setAddingResponse] = useState(false);
  const { isClosed } = useContext(PostCommentsContext);
  const isUserPrivilegedInPostingRestriction = useUserPostingEnabled();
  const shouldShowEmailConfirmation = useShouldShowEmailConfirmation();
  const contentCreationRateLimited = useContentCreationRateLimited();

  const {
    endorsedComments,
    unEndorsedComments,
    hasMorePages,
    isLoading,
    handleLoadMoreResponses,
  } = usePostComments(threadType);

  const handleAddResponse = useCallback(() => {
    if (shouldShowEmailConfirmation || contentCreationRateLimited) {
      openRestrictionDialogue();
    } else {
      setAddingResponse(true);
    }
  }, [shouldShowEmailConfirmation, openRestrictionDialogue, contentCreationRateLimited]);

  const handleCloseResponseEditor = useCallback(() => {
    setAddingResponse(false);
  }, []);

  const handleDefinition = useCallback((message, commentsLength) => (
    <div
      className="comment-line line-height-24 content-gutter my-14px text-gray-700 font-style"
      role="heading"
      aria-level="2"
    >
      {intl.formatMessage(message, { num: commentsLength })}
    </div>
  ), []);

  const handleComments = useCallback((postComments) => (
    <div className="content-gutter" role="list">
      {postComments.map((comment) => (
        <Comment
          comment={comment}
          key={comment.id}
          marginBottom={isLastElementOfList(postComments, comment)}
        />
      ))}
    </div>
  ), [hasMorePages, isLoading, handleLoadMoreResponses]);

  return (
    ((hasMorePages && isLoading) || !isLoading) && (
    <>
      {endorsedComments.length > 0 && (
      <>
        {handleDefinition(messages.endorsedResponseCount, endorsedComments.length)}
        {handleComments(endorsedComments)}
      </>
      )}
      {handleDefinition(messages.responseCount, unEndorsedComments.length)}
      {unEndorsedComments.length > 0 && handleComments(unEndorsedComments)}
      {hasMorePages && !isLoading && (!!unEndorsedComments.length || !!endorsedComments.length) && (
      <Button
        onClick={handleLoadMoreResponses}
        variant="link"
        block="true"
        className="px-4 mt-3 border-0 line-height-24 py-0 mb-2 font-style font-weight-500"
        data-testid="load-more-comments"
      >
        {intl.formatMessage(messages.loadMoreResponses)}
      </Button>
      )}
      {isLoading && (
      <div className="mb-2 mt-3 d-flex justify-content-center">
        <Spinner animation="border" variant="primary" className="spinner-dimensions" />
      </div>
      )}
      {(isUserPrivilegedInPostingRestriction && (!!unEndorsedComments.length || !!endorsedComments.length)
         && !isClosed) && (
         <div className="content-gutter">
           {!addingResponse && (
           <Button
             variant="plain"
             block="true"
             className="card mb-4 px-0 border-0 py-10px mt-2 font-style font-weight-500
                    line-height-24 text-primary-500 bg-white"
             onClick={handleAddResponse}
             data-testid="add-response"
           >
             {intl.formatMessage(messages.addResponse)}
           </Button>
           )}
           <ResponseEditor
             addWrappingDiv
             addingResponse={addingResponse}
             handleCloseEditor={handleCloseResponseEditor}
           />
         </div>
      )}
    </>
    )
  );
};

CommentsView.propTypes = {
  threadType: PropTypes.oneOf([
    ThreadType.DISCUSSION, ThreadType.QUESTION,
  ]).isRequired,
  openRestrictionDialogue: PropTypes.func.isRequired,
};

export default React.memo(withPostingRestrictions(CommentsView));
