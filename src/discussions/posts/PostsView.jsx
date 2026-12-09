import React, { useCallback } from 'react';

import SearchInfo from '@src/components/SearchInfo';
import { handleKeyDown } from '@src/discussions/utils';
import { useCurrentThreadList } from './data/apiHooks';
import { usePostsContext } from './data/PostsContext';
import PostFilterBar from './post-filter-bar/PostFilterBar';
import PostsList from './PostsList';

const PostsView = () => {
  const { filters: { search: searchString }, setSearchQuery } = usePostsContext();
  // `PostsList` owns the list: read it passively.
  const { isSuccess, totalThreads: resultsFound, textSearchRewrite } = useCurrentThreadList({ enabled: false });

  const handleOnClear = useCallback(() => {
    setSearchQuery('');
  }, [setSearchQuery]);

  return (
    <div className="discussion-posts d-flex flex-column h-100">
      {searchString && (
        <SearchInfo
          count={resultsFound}
          text={searchString}
          isLoading={!isSuccess}
          onClear={handleOnClear}
          textSearchRewrite={textSearchRewrite}
        />
      )}
      <PostFilterBar />
      <div className="border-bottom border-light-400" />
      <div className="list-group list-group-flush flex-fill" role="list" onKeyDown={e => handleKeyDown(e)}>
        <PostsList />
      </div>
    </div>
  );
};

export default PostsView;
