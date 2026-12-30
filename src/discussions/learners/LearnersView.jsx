import { useCallback, useMemo } from 'react';

import { Button, Spinner } from '@openedx/paragon';

import { useIntl } from '@openedx/frontend-base';

import SearchInfo from '@src/components/SearchInfo';
import { useIsCourseConfigLoaded } from '@src/discussions/data/apiHooks';
import NoResults from '@src/discussions/posts/NoResults';
import { useLearners } from './data/apiHooks';
import { useLearnersContext } from './data/LearnersContext';
import { LearnerCard, LearnerFilterBar } from './learner';
import messages from './messages';

/**
 * The learners list. The fetching owner of `useLearners()`, enabled once config is loaded.
 */
const LearnersView = () => {
  const intl = useIntl();
  const { usernameSearch, setUsernameSearch } = useLearnersContext();
  const isCourseConfigLoaded = useIsCourseConfigLoaded();
  const {
    learners, learnerProfiles, isPending, isSuccess, isFetchingNextPage, hasNextPage, fetchNextPage,
  } = useLearners({ enabled: isCourseConfigLoaded });
  // `isPending`, not `isLoading`: this is the owner, so a list that cannot be requested yet
  // (config still loading) is a list that is on its way.
  const isListLoading = isPending || isFetchingNextPage;

  const handleOnClear = useCallback(() => {
    setUsernameSearch('');
  }, []);

  const renderLearnersList = useMemo(() => {
    if (isCourseConfigLoaded) {
      return learners.map((learner) => (
        <LearnerCard
          learner={learner}
          avatarUrl={learnerProfiles[learner.username]?.profileImage?.imageUrlSmall}
          key={learner.username}
        />
      ));
    }
    return null;
  }, [isCourseConfigLoaded, learners, learnerProfiles]);

  return (
    <div className="d-flex flex-column border-right border-light-400">
      {!usernameSearch && <LearnerFilterBar /> }
      <div className="border-bottom border-light-400" />
      {usernameSearch && (
        <SearchInfo
          text={usernameSearch}
          count={learners.length}
          isLoading={!isSuccess}
          onClear={handleOnClear}
        />
      )}
      <div className="list-group list-group-flush learner">
        {learners.length > 0 && (
          <ul className="list-unstyled mb-0">
            {renderLearnersList}
          </ul>
        )}
        {isListLoading ? (
          <div className="d-flex justify-content-center p-4">
            <Spinner animation="border" variant="primary" size="lg" />
          </div>
        ) : (
          hasNextPage && isSuccess && (
            <Button onClick={() => fetchNextPage()} variant="primary" size="md" data-testid="load-more-learners">
              {intl.formatMessage(messages.loadMore)}
            </Button>
          )
        )}
        { usernameSearch !== '' && learners.length === 0 && isSuccess && <NoResults />}
      </div>
    </div>
  );
};

export default LearnersView;
