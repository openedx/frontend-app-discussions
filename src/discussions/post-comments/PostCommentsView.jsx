import React, {
  Suspense, useCallback, useContext, useEffect, useMemo, useState,
} from 'react';

import { Button, Icon, IconButton } from '@openedx/paragon';
import { ArrowBack } from '@openedx/paragon/icons';

import { useIntl } from '@openedx/frontend-base';

import Spinner from '@src/components/Spinner';
import { PostsPages } from '@src/data/constants';
import DiscussionContext from '@src/discussions/common/context';
import { useIsOnTablet } from '@src/discussions/data/hooks';
import { EmptyPage } from '@src/discussions/empty-posts';
import { Post } from '@src/discussions/posts';
import { discussionsPath } from '@src/discussions/utils';
import { useLocation, useNavigate } from '@src/routing';
import { ResponseEditor } from './comments/comment';
import { useHasComments, usePost } from './data/hooks';
import messages from './messages';
import PostCommentsContext from './postCommentsContext';

const CommentsSort = React.lazy(() => import('./comments/CommentsSort'));
const CommentsView = React.lazy(() => import('./comments/CommentsView'));

const PostCommentsView = () => {
  const intl = useIntl();
  const navigate = useNavigate();
  const location = useLocation();
  const isOnTabletorDesktop = useIsOnTablet();
  const [addingResponse, setAddingResponse] = useState(false);
  const {
    basePath, courseId, learnerUsername, category, topicId, page, enableInContextSidebar, postId,
  } = useContext(DiscussionContext);
  // This component owns the thread query: `Post` and the rest read it passively.
  const { thread: { closed, id: threadId, type }, isLoading } = usePost(postId);
  const hasComments = useHasComments(postId, type);
  const redirectUrl = discussionsPath(basePath, PostsPages[page], {
    courseId, learnerUsername, category, topicId,
  })(location);

  useEffect(() => () => {
    setAddingResponse(false);
  }, [postId]);

  const handleAddResponseButton = useCallback(() => {
    setAddingResponse(true);
  }, []);

  const handleCloseEditor = useCallback(() => {
    setAddingResponse(false);
  }, []);

  const postCommentsContextValue = useMemo(() => ({
    isClosed: closed,
    postType: type,
    postId,
  }));

  if (!threadId) {
    if (!isLoading) {
      return (
        <EmptyPage title={intl.formatMessage(messages.noThreadFound)} />
      );
    }
    return (
      <div style={{
        position: 'absolute',
        top: '50%',
      }}
      >
        <Spinner animation="border" variant="primary" data-testid="loading-indicator" />
      </div>
    );
  }

  return (
    <PostCommentsContext.Provider value={postCommentsContextValue}>
      {!isOnTabletorDesktop && (
        enableInContextSidebar ? (
          <>
            <div className="px-4 py-1.5 bg-white">
              <Button
                variant="plain"
                className="px-0 line-height-24 py-0 my-1.5 border-0 font-weight-normal font-style text-primary-500"
                iconBefore={ArrowBack}
                onClick={() => navigate({ ...redirectUrl })}
                size="sm"
              >
                {intl.formatMessage(messages.backAlt)}
              </Button>
            </div>
            <div className="border-bottom border-light-400" />
          </>
        ) : (
          <IconButton
            src={ArrowBack}
            iconAs={Icon}
            style={{ padding: '18px' }}
            size="inline"
            className="ml-4 mt-4"
            onClick={() => navigate({ ...redirectUrl })}
            alt={intl.formatMessage(messages.backAlt)}
          />
        )
      )}
      <div
        className="discussion-comments d-flex flex-column card border-0 post-card-margin post-card-padding on-focus content-gutter content-gutter-top mb-0"
      >
        <Post handleAddResponseButton={handleAddResponseButton} />
        {!closed && (
          <ResponseEditor
            handleCloseEditor={handleCloseEditor}
            addingResponse={addingResponse}
          />
        )}
      </div>
      <Suspense fallback={(<Spinner />)}>
        {hasComments && <CommentsSort />}
        <CommentsView threadType={type} />
      </Suspense>
    </PostCommentsContext.Provider>
  );
};

export default PostCommentsView;
