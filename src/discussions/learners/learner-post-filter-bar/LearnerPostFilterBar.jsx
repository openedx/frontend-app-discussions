import React from 'react';

import { sendTrackEvent } from '@openedx/frontend-base';

import FilterBar from '@src/components/FilterBar';
import { PostsStatusFilter, ThreadType } from '@src/data/constants';
import { useCourseConfig } from '@src/discussions/data/apiHooks';
import { useLearnersContext } from '@src/discussions/learners/data/LearnersContext';

const LearnerPostFilterBar = () => {
  const {
    hasModerationPrivileges: userHasModerationPrivileges,
    isGroupTa: userIsGroupTa,
    canRestoreDeletedContent,
  } = useCourseConfig();
  const { postFilter, setPostFilter } = useLearnersContext();
  const isShowingDeleted = postFilter.status === PostsStatusFilter.DELETED;

  const filtersToShow = [
    {
      name: 'postType',
      filters: ['type-all', 'type-discussions', 'type-questions'],
    },
    {
      name: 'status',
      filters: ['status-any', 'status-unread', 'status-unanswered', 'status-unresponded'],
    },
    {
      name: 'orderBy',
      filters: ['sort-activity', 'sort-comments', 'sort-votes'],
    },
  ];

  if (userHasModerationPrivileges || userIsGroupTa) {
    filtersToShow[1].filters.splice(2, 0, 'status-reported');
  }
  if (canRestoreDeletedContent) {
    filtersToShow[1].filters.push('status-deleted');
  }

  const handleFilterChange = (event) => {
    const { name, value } = event.currentTarget;
    const filterContentEventProperties = {
      statusFilter: postFilter.status,
      threadTypeFilter: postFilter.postType,
      sortFilter: postFilter.orderBy,
      cohortFilter: postFilter.cohort,
      triggeredBy: name,
    };
    if (name === 'postType') {
      if (postFilter.postType !== value) {
        setPostFilter({
          ...postFilter,
          postType: value,
        });
        filterContentEventProperties.threadTypeFilter = value;
      }
    } else if (name === 'status') {
      if (postFilter.status !== value) {
        const postType = (value === PostsStatusFilter.UNANSWERED && ThreadType.QUESTION)
        || (value === PostsStatusFilter.UNRESPONDED && ThreadType.DISCUSSION)
        || (value === PostsStatusFilter.DELETED && ThreadType.ALL)
        || postFilter.postType;

        setPostFilter({
          ...postFilter,
          postType,
          status: value,
        });

        filterContentEventProperties.statusFilter = value;
      }
    } else if (name === 'orderBy') {
      if (postFilter.orderBy !== value) {
        setPostFilter({
          ...postFilter,
          orderBy: value,
        });
        filterContentEventProperties.sortFilter = value;
      }
    } else if (name === 'cohort') {
      if (postFilter.cohort !== value) {
        setPostFilter({
          ...postFilter,
          cohort: value,
        });
        filterContentEventProperties.cohortFilter = value;
      }
    }
    sendTrackEvent('edx.forum.filter.content', filterContentEventProperties);
  };

  // The cohorts are fetched by `FilterBar` (`useCourseCohorts`), for moderators only.

  return (
    <FilterBar
      // Deleted content can't be filtered further, and is always sorted by when it was deleted.
      filters={isShowingDeleted ? [filtersToShow[1]] : filtersToShow}
      selectedFilters={isShowingDeleted ? { ...postFilter, orderBy: 'deletedAt', cohort: '' } : postFilter}
      onFilterChange={handleFilterChange}
      showCohortsFilter={!isShowingDeleted && (userHasModerationPrivileges || userIsGroupTa)}
    />
  );
};

export default LearnerPostFilterBar;
