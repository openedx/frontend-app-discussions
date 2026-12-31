import React, { useContext } from 'react';
import PropTypes from 'prop-types';

import {
  Button, Icon, IconButton, OverlayTrigger, Tooltip,
} from '@openedx/paragon';
import {
  StarFilled, StarOutline, ThumbUpFilled, ThumbUpOutline,
} from '@openedx/paragon/icons';
import classNames from 'classnames';

import { useIntl } from '@openedx/frontend-base';

import { ThreadType } from '@src/data/constants';
import { useHasLikePermission, useUserPostingEnabled } from '@src/discussions/data/hooks';
import PostCommentsContext from '@src/discussions/post-comments/postCommentsContext';
import messages from '@src/discussions/posts/post/messages';
import ActionsDropdown from './ActionsDropdown';
import DiscussionContext from './context';

const HoverCard = ({
  content,
  actionHandlers,
  handleResponseCommentButton,
  addResponseCommentButtonMessage,
  onLike,
  onFollow,
  voted,
  following,
  endorseIcons,
}) => {
  const intl = useIntl();
  const { enableInContextSidebar } = useContext(DiscussionContext);
  const { isClosed } = useContext(PostCommentsContext);
  const isUserPrivilegedInPostingRestriction = useUserPostingEnabled();
  const userHasLikePermission = useHasLikePermission(content);

  return (
    <div
      className="flex-fill justify-content-end align-items-center hover-card bg-white mr-n4 position-absolute"
      data-testid={`hover-card-${content.id}`}
      id={`hover-card-${content.id}`}
    >
      {isUserPrivilegedInPostingRestriction && (
        <div className="d-flex">
          <Button
            variant="tertiary"
            className={classNames(
              'px-2.5 py-2 border-0 font-style text-gray-700',
              { 'w-100': enableInContextSidebar },
            )}
            onClick={() => handleResponseCommentButton()}
            disabled={isClosed}
            style={{ lineHeight: '20px' }}
          >
            {addResponseCommentButtonMessage}
          </Button>
        </div>
      )}
      {endorseIcons && (
        <div className="hover-button">
          <OverlayTrigger
            overlay={(
              <Tooltip className="discussions-portal" id="endorsed-icon-tooltip">
                {intl.formatMessage(endorseIcons.label)}
              </Tooltip>
            )}
            trigger={['hover', 'focus']}
          >
            <IconButton
              src={endorseIcons.icon}
              iconAs={Icon}
              onClick={() => {
                const actionFunction = actionHandlers[endorseIcons.action];
                actionFunction();
              }}
              className="text-primary"
              size="sm"
              alt={intl.formatMessage(endorseIcons.label)}
            />
          </OverlayTrigger>
        </div>
      )}
      <div className="hover-button">
        <OverlayTrigger
          overlay={(
            <Tooltip className="discussions-portal">
              {intl.formatMessage(voted ? messages.removeLike : messages.like)}
            </Tooltip>
        )}
        >
          <IconButton
            src={voted ? ThumbUpFilled : ThumbUpOutline}
            iconAs={Icon}
            size="sm"
            alt={intl.formatMessage(voted ? messages.removeLike : messages.like)}
            disabled={!userHasLikePermission}
            iconClassNames="like-icon-dimensions"
            onClick={(e) => {
              e.preventDefault();
              onLike();
            }}
          />
        </OverlayTrigger>
      </div>
      {following !== undefined && (
        <div className="hover-button">
          <OverlayTrigger
            overlay={(
              <Tooltip className="discussions-portal">
                {intl.formatMessage(following ? messages.unFollow : messages.follow)}
              </Tooltip>
          )}
          >
            <IconButton
              src={following ? StarFilled : StarOutline}
              iconAs={Icon}
              size="sm"
              alt={intl.formatMessage(following ? messages.unFollow : messages.follow)}
              iconClassNames="follow-icon-dimensions"
              onClick={(e) => {
                e.preventDefault();
                onFollow();
              }}
            />
          </OverlayTrigger>
        </div>
      )}
      <div className="hover-button ml-auto">
        <ActionsDropdown
          content={content}
          actionHandlers={actionHandlers}
          dropDownIconSize
        />
      </div>
    </div>
  );
};

HoverCard.propTypes = {
  // The thread or comment the card is for.
  content: PropTypes.shape({
    id: PropTypes.string.isRequired,
    editableFields: PropTypes.arrayOf(PropTypes.string).isRequired,
  }).isRequired,
  actionHandlers: PropTypes.objectOf(PropTypes.func).isRequired,
  handleResponseCommentButton: PropTypes.func.isRequired,
  addResponseCommentButtonMessage: PropTypes.string.isRequired,
  onLike: PropTypes.func.isRequired,
  voted: PropTypes.bool.isRequired,
  endorseIcons: PropTypes.objectOf(PropTypes.shape(
    {
      id: PropTypes.string,
      action: PropTypes.string,
      icon: PropTypes.element,
      label: {
        id: PropTypes.string,
        defaultMessage: PropTypes.string,
        description: PropTypes.string,
      },
      conditions: {
        endorsed: PropTypes.bool,
        postType: ThreadType,
      },
    },
  )),
  onFollow: PropTypes.func,
  following: PropTypes.bool,
};

HoverCard.defaultProps = {
  onFollow: () => null,
  endorseIcons: null,
  following: undefined,
};

export default React.memo(HoverCard);
