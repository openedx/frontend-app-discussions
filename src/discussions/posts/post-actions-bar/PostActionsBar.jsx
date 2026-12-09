import React, { useCallback, useContext } from 'react';
import PropTypes from 'prop-types';

import {
  Button, Icon, IconButton,
} from '@openedx/paragon';
import { Close } from '@openedx/paragon/icons';
import classNames from 'classnames';

import { useIntl } from '@openedx/frontend-base';

import Search from '@src/components/Search';
import DiscussionContext from '@src/discussions/common/context';
import withPostingRestrictions from '@src/discussions/common/withPostingRestrictions';
import {
  useContentCreationRateLimited,
  useCourseConfig,
  useIsCourseConfigLoaded,
  useShouldShowEmailConfirmation,
} from '@src/discussions/data/apiHooks';
import { useUserPostingEnabled } from '@src/discussions/data/hooks';
import { TopicSearchBar as IncontextSearch } from '@src/discussions/in-context-topics/topic-search';
import { postMessageToParent } from '@src/discussions/utils';
import { usePostsContext } from '@src/discussions/posts/data/PostsContext';
import messages from './messages';

import './actionBar.scss';

const PostActionsBar = ({ openRestrictionDialogue }) => {
  const intl = useIntl();
  const { showPostEditor } = usePostsContext();
  const isConfigLoaded = useIsCourseConfigLoaded();
  const { enableInContext } = useCourseConfig();
  const shouldShowEmailConfirmation = useShouldShowEmailConfirmation();
  const contentCreationRateLimited = useContentCreationRateLimited();
  const isUserPrivilegedInPostingRestriction = useUserPostingEnabled();
  const { enableInContextSidebar, page } = useContext(DiscussionContext);

  const handleCloseInContext = useCallback(() => {
    postMessageToParent('learning.events.sidebar.close');
  }, []);

  const handleAddPost = useCallback(() => {
    if (shouldShowEmailConfirmation || contentCreationRateLimited) {
      openRestrictionDialogue();
    } else {
      showPostEditor();
    }
  }, [shouldShowEmailConfirmation, openRestrictionDialogue, contentCreationRateLimited]);

  return (
    <div className={classNames('d-flex justify-content-end flex-grow-1', { 'py-1': !enableInContextSidebar })}>
      {!enableInContextSidebar && (
        (enableInContext && ['topics', 'category'].includes(page))
          ? <IncontextSearch />
          : <Search />
      )}
      {enableInContextSidebar && (
        <h4 className="d-flex flex-grow-1 font-weight-bold font-style my-0 py-10px align-self-center">
          {intl.formatMessage(messages.title)}
        </h4>
      )}
      {isConfigLoaded && isUserPrivilegedInPostingRestriction && (
        <>
          {!enableInContextSidebar && <div className="border-right border-light-400 mx-3" />}
          <Button
            variant={enableInContextSidebar ? 'plain' : 'brand'}
            className={classNames(
              'my-0 font-style line-height-24',
              { 'px-3 py-10px border-0': enableInContextSidebar },
            )}
            onClick={handleAddPost}
            size={enableInContextSidebar ? 'md' : 'sm'}
          >
            {intl.formatMessage(messages.addAPost)}
          </Button>
        </>
      )}
      {enableInContextSidebar && (
        <>
          <div className="border-right border-light-300 mr-2 my-10px" />
          <div className="d-flex align-items-center justify-content-center">
            <IconButton
              src={Close}
              size="sm"
              iconAs={Icon}
              onClick={handleCloseInContext}
              alt={intl.formatMessage(messages.close)}
            />
          </div>
        </>
      )}
    </div>
  );
};

PostActionsBar.propTypes = {
  openRestrictionDialogue: PropTypes.func.isRequired,
};

export default React.memo(withPostingRestrictions(PostActionsBar));
