import React, { useCallback, useContext, useEffect } from 'react';

import { Icon, SearchField } from '@openedx/paragon';
import { Search as SearchIcon } from '@openedx/paragon/icons';

import { useIntl } from '@openedx/frontend-base';

import DiscussionContext from '@src/discussions/common/context';
import postsMessages from '@src/discussions/posts/post-actions-bar/messages';
import { useTopicsContext } from '@src/discussions/topics/data/TopicsContext';

const TopicSearchBar = () => {
  const intl = useIntl();
  const { page } = useContext(DiscussionContext);
  const { inContextFilter: topicSearch, setInContextFilter: setTopicFilter } = useTopicsContext();
  let searchValue = '';

  const onClear = useCallback(() => {
    setTopicFilter('');
  }, []);

  const onChange = useCallback((query) => {
    searchValue = query;
  }, []);

  const onSubmit = useCallback((query) => {
    if (query === '') {
      return;
    }
    setTopicFilter(query);
  }, []);

  useEffect(() => onClear(), [page]);

  return (
    <SearchField.Advanced
      onClear={onClear}
      onChange={onChange}
      onSubmit={onSubmit}
      value={topicSearch}
    >
      <SearchField.Label />
      <SearchField.Input
        style={{ paddingRight: '1rem' }}
        placeholder={intl.formatMessage(postsMessages.search, { page: 'topics' })}
      />
      <span className="mt-auto mb-auto mr-2.5 pointer-cursor-hover">
        <Icon
          src={SearchIcon}
          onClick={() => onSubmit(searchValue)}
          data-testid="search-icon"
        />
      </span>
    </SearchField.Advanced>
  );
};

export default TopicSearchBar;
