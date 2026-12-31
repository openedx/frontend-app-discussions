import React, { useCallback } from 'react';
import PropTypes from 'prop-types';

import {
  Icon, IconButton, OverlayTrigger, Tooltip,
} from '@openedx/paragon';
import {
  Locked, People, StarFilled, StarOutline,
} from '@openedx/paragon/icons';

import { useIntl } from '@openedx/frontend-base';

import { useUpdateThread } from '@src/discussions/posts/data/apiHooks';
import LikeButton from './LikeButton';
import messages from './messages';

const PostFooter = ({
  closed,
  following,
  groupId,
  groupName,
  id,
  userHasModerationPrivileges,
  voted,
  voteCount,
}) => {
  const { mutate: updateThread } = useUpdateThread();
  const intl = useIntl();

  const handlePostLike = useCallback(() => {
    updateThread({ threadId: id, voted: !voted });
  }, [id, voted]);

  return (
    <div className="d-flex align-items-center ml-n1.5 mt-10px" style={{ height: '32px' }} data-testid="post-footer">
      {voteCount !== 0 && (
        <LikeButton
          count={voteCount}
          onClick={handlePostLike}
          voted={voted}
        />
      )}
      {following && (
        <OverlayTrigger
          overlay={(
            <Tooltip className="discussions-portal" id={`follow-${id}-tooltip`}>
              {intl.formatMessage(following ? messages.unFollow : messages.follow)}
            </Tooltip>
          )}
        >
          <IconButton
            src={following ? StarFilled : StarOutline}
            onClick={(e) => {
              e.preventDefault();
              updateThread({ threadId: id, following: !following });
              return true;
            }}
            iconAs={Icon}
            iconClassNames="follow-icon-dimensions"
            className="post-footer-icon-dimensions"
            alt={intl.formatMessage(following ? messages.unFollow : messages.follow)}
          />
        </OverlayTrigger>
      )}
      <div className="d-flex flex-fill justify-content-end align-items-center">
        {groupId && userHasModerationPrivileges && (
          <OverlayTrigger
            overlay={(
              <Tooltip className="discussions-portal" id={`visibility-${id}-tooltip`}>{groupName}</Tooltip>
            )}
          >
            <span data-testid="cohort-icon">
              <Icon
                src={People}
                style={{
                  width: '22px',
                  height: '20px',
                }}
                className="text-gray-500"
              />
            </span>
          </OverlayTrigger>
        )}
        {closed && (
          <OverlayTrigger
            overlay={(
              <Tooltip className="discussions-portal" id={`closed-${id}-tooltip`}>
                {intl.formatMessage(messages.postClosed)}
              </Tooltip>
            )}
          >
            <Icon
              src={Locked}
              style={{
                width: '1rem',
                height: '1rem',
                marginLeft: '19.5px',
              }}
            />
          </OverlayTrigger>
        )}
      </div>
    </div>
  );
};

PostFooter.propTypes = {
  voteCount: PropTypes.number.isRequired,
  voted: PropTypes.bool.isRequired,
  following: PropTypes.bool.isRequired,
  id: PropTypes.string.isRequired,
  groupId: PropTypes.string,
  groupName: PropTypes.string,
  closed: PropTypes.bool.isRequired,
  userHasModerationPrivileges: PropTypes.bool.isRequired,
};

PostFooter.defaultProps = {
  groupId: null,
  groupName: null,
};

export default React.memo(PostFooter);
