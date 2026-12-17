import { useContext, useMemo } from 'react';

import {
  Button, Icon, IconButton, Spinner,
} from '@openedx/paragon';
import { ArrowBack } from '@openedx/paragon/icons';
import capitalize from 'lodash/capitalize';

import { useIntl } from '@openedx/frontend-base';

import { PostsStatusFilter, Routes } from '@src/data/constants';
import DiscussionContext from '@src/discussions/common/context';
import { sortPinnedFirst, useCurrentThreadList } from '@src/discussions/posts/data/apiHooks';
import NoResults from '@src/discussions/posts/NoResults';
import { PostLink } from '@src/discussions/posts/post';
import { discussionsPath } from '@src/discussions/utils';
import { useLocation, useNavigate } from '@src/routing';
import { useLearnersContext } from './data/LearnersContext';
import DeletedContentList from './DeletedContentList';
import LearnerPostFilterBar from './learner-post-filter-bar/LearnerPostFilterBar';
import messages from './messages';

/**
 * A learner's posts. The fetching owner of `useCurrentThreadList()` on the learners route.
 */
const LearnerPostsList = () => {
  const intl = useIntl();
  const {
    threads, isPending, isSuccess, isFetchingNextPage, hasNextPage, fetchNextPage,
  } = useCurrentThreadList();
  // `isPending`, not `isLoading`: this is the owner, so a list that cannot be requested yet
  // (config still loading) is a list that is on its way.
  const isListLoading = isPending || isFetchingNextPage;
  const sortedPosts = useMemo(() => sortPinnedFirst(threads), [threads]);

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
    <div className="list-group list-group-flush">
      {postInstances}
      {!isListLoading && sortedPosts.length === 0 && <NoResults />}
      {isListLoading ? (
        <div className="d-flex justify-content-center p-4">
          <Spinner animation="border" variant="primary" size="lg" />
        </div>
      ) : (
        hasNextPage && isSuccess && (
          <Button onClick={() => fetchNextPage()} variant="primary" size="md" data-testid="load-more-posts">
            {intl.formatMessage(messages.loadMore)}
          </Button>
        )
      )}
    </div>
  );
};

const LearnerPostsView = () => {
  const intl = useIntl();
  const location = useLocation();
  const navigate = useNavigate();
  const { basePath, courseId, learnerUsername: username } = useContext(DiscussionContext);
  const { postFilter } = useLearnersContext();

  return (
    <div className="discussion-posts d-flex flex-column">
      <div className="d-flex align-items-center justify-content-between px-2.5">
        <IconButton
          src={ArrowBack}
          iconAs={Icon}
          style={{ padding: '18px' }}
          size="inline"
          onClick={() => navigate({ ...discussionsPath(basePath, Routes.LEARNERS.PATH, { courseId })(location) })}
          alt={intl.formatMessage(messages.back)}
        />
        <div className="text-primary-500 font-style font-weight-bold py-2.5">
          {intl.formatMessage(messages.activityForLearner, { username: capitalize(username) })}
        </div>
        <div style={{ padding: '18px' }} />
      </div>
      <div className="bg-light-400 border border-light-300" />
      <LearnerPostFilterBar />
      <div className="border-bottom border-light-400" />
      {postFilter.status === PostsStatusFilter.DELETED ? <DeletedContentList /> : <LearnerPostsList />}
    </div>
  );
};

export default LearnerPostsView;
