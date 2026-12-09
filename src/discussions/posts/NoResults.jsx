import React from 'react';

import classNames from 'classnames';

import { useIntl } from '@openedx/frontend-base';

import { useLearnersContext } from '@src/discussions/learners/data/LearnersContext';
import messages from '@src/discussions/messages';
import { useInContextTopicFilter, useTopicsContext } from '@src/discussions/topics/data/TopicsContext';
import { usePostsContext } from './data/PostsContext';

const NoResults = () => {
  const intl = useIntl();
  const { isFiltered: postsFiltered, filters } = usePostsContext();
  const inContextTopicsFilter = useInContextTopicFilter();
  const { legacyFilter: topicsFilter } = useTopicsContext();
  const { usernameSearch: learnersFilter } = useLearnersContext();
  const isFiltered = postsFiltered || (topicsFilter !== '')
    || (learnersFilter !== null) || (inContextTopicsFilter !== '');

  let helpMessage = messages.removeFilters;

  if (!isFiltered) {
    return null;
  } if (filters.search || learnersFilter) {
    helpMessage = messages.removeKeywords;
  } if (topicsFilter || inContextTopicsFilter) {
    helpMessage = messages.removeKeywordsOnly;
  }

  const titleCssClasses = classNames(
    { 'font-weight-normal text-primary-500': topicsFilter || learnersFilter },
  );
  const textCssClasses = classNames(
    { 'font-weight-normal text-gray-700': topicsFilter || learnersFilter },
  );

  return (
    <div className="h-100 mt-5 align-self-center mx-auto w-50 d-flex flex-column justify-content-center text-center">
      <h4 className={titleCssClasses}>{intl.formatMessage(messages.noResultsFound)}</h4>
      <small className={textCssClasses}>{intl.formatMessage(helpMessage)}</small>
    </div>
  );
};

export default NoResults;
