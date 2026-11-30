import React from 'react';
import PropTypes from 'prop-types';

import { Avatar } from '@openedx/paragon';

const LearnerAvatar = ({ username, avatarUrl }) => (
  <div className="mr-3 mt-1">
    <Avatar
      size="sm"
      alt={username}
      src={avatarUrl}
      style={{
        height: '2rem',
        width: '2rem',
      }}
    />
  </div>
);

LearnerAvatar.propTypes = {
  username: PropTypes.string.isRequired,
  avatarUrl: PropTypes.string,
};

LearnerAvatar.defaultProps = {
  avatarUrl: undefined,
};

export default React.memo(LearnerAvatar);
