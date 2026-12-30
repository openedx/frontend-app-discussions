import React, { useContext, useMemo } from 'react';
import PropTypes from 'prop-types';

import { Button, Spinner } from '@openedx/paragon';

import { useIntl } from '@openedx/frontend-base';

import { ThreadOrdering } from '@src/data/constants';
import DiscussionContext from '@src/discussions/common/context';
import messages from '@src/discussions/messages';
import {
  sortPinnedFirst, useCurrentThreadList, useThread, withDirectLinkThread,
} from './data/apiHooks';
import { usePostsContext } from './data/PostsContext';
import NoResults from './NoResults';
import { PostLink } from './post';

/**
 * The thread list of the current route. The fetching owner of `useCurrentThreadList()`.
 */
const PostsList = ({ parentIsLoading }) => {
  const intl = useIntl();
  const { postId } = useContext(DiscussionContext);
  const { isFiltered, filters, sortedBy } = usePostsContext();
  // A direct-linked post only tops the default list: any search, filter, cohort or sort drops it.
  const isDefaultList = !isFiltered && !filters.cohort && sortedBy === ThreadOrdering.BY_LAST_ACTIVITY;
  const {
    threads, isPending, isSuccess, isFetchingNextPage, hasNextPage, fetchNextPage,
  } = useCurrentThreadList();
  // The open post, read passively: put on top when it came from a direct link.
  const { data: openThread } = useThread(postId, { enabled: false });
  // `isPending`, not `isLoading`: this is the owner, so a list that cannot be requested yet
  // (config or the category's topics still loading) is a list that is on its way.
  const isListLoading = isPending || isFetchingNextPage;

  const sortedPosts = useMemo(
    () => sortPinnedFirst(withDirectLinkThread(threads, openThread, !isDefaultList)),
    [threads, openThread, isDefaultList],
  );

  const postInstances = useMemo(() => (
    sortedPosts.map((post, idx) => (
      <PostLink
        post={post}
        idx={idx}
        key={post.id}
        showDivider={(sortedPosts.length - 1) !== idx}
      />
    ))
  ), [sortedPosts]);

  return (
    <>
      {!parentIsLoading && postInstances.length > 0 && (
        <ul className="list-unstyled mb-0">
          {postInstances}
        </ul>
      )}
      {sortedPosts.length === 0 && isSuccess && <NoResults />}
      {isListLoading || parentIsLoading ? (
        <div className="d-flex justify-content-center p-4 mx-auto my-auto">
          <Spinner animation="border" variant="primary" size="lg" />
        </div>
      ) : (
        hasNextPage && isSuccess && (
          <Button onClick={() => fetchNextPage()} variant="primary" size="md">
            {intl.formatMessage(messages.loadMorePosts)}
          </Button>
        )
      )}
    </>
  );
};

PostsList.propTypes = {
  parentIsLoading: PropTypes.bool,
};

PostsList.defaultProps = {
  parentIsLoading: undefined,
};

export default React.memo(PostsList);
