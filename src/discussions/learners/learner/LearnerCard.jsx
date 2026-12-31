import React, { useContext } from 'react';
import PropTypes from 'prop-types';

import capitalize from 'lodash/capitalize';

import { Routes } from '@src/data/constants';
import DiscussionContext from '@src/discussions/common/context';
import { discussionsPath } from '@src/discussions/utils';
import { Link } from '@src/routing';
import LearnerAvatar from './LearnerAvatar';
import LearnerFooter from './LearnerFooter';
import learnerShape from './proptypes';

const LearnerCard = ({ learner, avatarUrl }) => {
  const {
    username, threads, inactiveFlags, activeFlags, responses, replies,
  } = learner;
  const { basePath, learnerUsername, courseId } = useContext(DiscussionContext);
  const linkUrl = discussionsPath(basePath, Routes.LEARNERS.POSTS, {
    learnerUsername: learner.username,
    courseId,
  })();

  return (
    <li>
      <Link
        className="discussion-post d-block p-0 text-decoration-none text-gray-900 border-bottom border-light-400"
        to={linkUrl}
      >
        <div
          className="d-flex flex-row flex-fill mw-100 py-3 px-4 border-primary-500"
          style={username === learnerUsername ? {
            borderRightWidth: '4px',
            borderRightStyle: 'solid',
          } : null}
        >
          <LearnerAvatar username={username} avatarUrl={avatarUrl} />
          <div className="d-flex flex-column flex-fill" style={{ minWidth: 0 }}>
            <div className="d-flex flex-column justify-content-start mw-100 flex-fill">
              <div className="d-flex align-items-center flex-fill">
                <div
                  className="text-truncate font-weight-500 text-primary-500 font-style"
                >
                  {capitalize(username)}
                </div>
              </div>
              {threads !== null && (
                <LearnerFooter
                  inactiveFlags={inactiveFlags}
                  activeFlags={activeFlags}
                  threads={threads}
                  responses={responses}
                  replies={replies}
                  username={username}
                />
              )}
            </div>
          </div>
        </div>
      </Link>
    </li>
  );
};

LearnerCard.propTypes = {
  learner: learnerShape.isRequired,
  avatarUrl: PropTypes.string,
};

LearnerCard.defaultProps = {
  avatarUrl: undefined,
};

export default React.memo(LearnerCard);
