import React, { useCallback, useContext } from 'react';
import PropTypes from 'prop-types';

import { Icon, OverlayTrigger, Tooltip } from '@openedx/paragon';
import { HelpOutline, PostOutline, Report } from '@openedx/paragon/icons';
import classNames from 'classnames';

import { useIntl } from '@openedx/frontend-base';

import { Routes } from '@src/data/constants';
import DiscussionContext from '@src/discussions/common/context';
import { useCourseConfig } from '@src/discussions/data/apiHooks';
import { discussionsPath } from '@src/discussions/utils';
import { getTopic, useCourseTopics } from '@src/discussions/topics/data/apiHooks';
import messages from '@src/discussions/topics/messages';
import { Link, useLocation, useParams } from '@src/routing';

const Topic = ({ topicId, showDivider, index }) => {
  const intl = useIntl();
  const { basePath } = useContext(DiscussionContext);
  const { courseId } = useParams();
  const location = useLocation();
  const topic = getTopic(useCourseTopics(), topicId);
  const {
    id, inactiveFlags, activeFlags, name, threadCounts,
  } = topic;
  const {
    hasModerationPrivileges: userHasModerationPrivileges,
    isGroupTa: userIsGroupTa,
  } = useCourseConfig();
  const canSeeReportedStats = (activeFlags || inactiveFlags) && (userHasModerationPrivileges || userIsGroupTa);
  const { pathname } = discussionsPath(basePath, Routes.TOPICS.TOPIC, { courseId, topicId })();

  const isSelected = useCallback((selectedId) => (
    location.pathname.includes(selectedId)
  ), [location.pathname]);

  return (
    <li>
      <Link
        className={
          classNames('discussion-topic d-block p-0 text-decoration-none text-primary-500', {
            'border-bottom border-light-400': showDivider,
          })
        }
        data-topic-id={id}
        to={pathname}
        onClick={() => isSelected(id)}
        aria-current={isSelected(id) ? 'page' : undefined}
        tabIndex={(isSelected(id) || index === 0) ? 0 : -1}
      >
        <div className="d-flex flex-row pt-2.5 pb-2 px-4">
          <div className="d-flex flex-column flex-fill" style={{ minWidth: 0 }}>
            <div className="d-flex flex-column justify-content-start mw-100 flex-fill">
              <div className="topic-name text-truncate">
                {name || intl.formatMessage(messages.unnamedTopicSubCategories)}
              </div>
            </div>
            <div className="d-flex align-items-center mt-2.5" style={{ marginBottom: '2px' }}>
              <OverlayTrigger
                placement="right"
                id={`tooltip-${id}-discussions`}
                overlay={(
                  <Tooltip className="discussions-portal" id={`tooltip-${id}-discussions`}>
                    <div className="d-flex flex-column align-items-start">
                      {intl.formatMessage(messages.discussions, {
                        count: threadCounts?.discussion || 0,
                      })}
                    </div>
                  </Tooltip>
                  )}
              >
                <div className="d-flex align-items-center mr-3.5">
                  <Icon src={PostOutline} className="icon-size mr-2" />
                  {threadCounts?.discussion || 0}
                </div>
              </OverlayTrigger>
              <OverlayTrigger
                placement="right"
                id={`tooltip-${id}-questions`}
                overlay={(
                  <Tooltip className="discussions-portal" id={`tooltip-${id}-questions`}>
                    <div className="d-flex flex-column align-items-start">
                      {intl.formatMessage(messages.questions, {
                        count: threadCounts?.question || 0,
                      })}
                    </div>
                  </Tooltip>
                )}
              >
                <div className="d-flex align-items-center mr-3.5">
                  <Icon src={HelpOutline} className="icon-size mr-2" />
                  {threadCounts?.question || 0}
                </div>
              </OverlayTrigger>
              {Boolean(canSeeReportedStats) && (
                <OverlayTrigger
                  id={`tooltip-${id}-flags`}
                  placement="right"
                  overlay={(
                    <Tooltip className="discussions-portal" id={`tooltip-${id}-flags`}>
                      <div className="d-flex flex-column align-items-start">
                        {Boolean(activeFlags) && (
                          <span>
                            {intl.formatMessage(messages.reported, { reported: activeFlags })}
                          </span>
                        )}
                        {Boolean(inactiveFlags) && (
                          <span>
                            {intl.formatMessage(messages.previouslyReported, { previouslyReported: inactiveFlags })}
                          </span>
                        )}
                      </div>
                    </Tooltip>
                  )}
                >
                  <div className="d-flex align-items-center">
                    <Icon src={Report} className="icon-size mr-2 text-danger" />
                    {activeFlags}{Boolean(inactiveFlags) && `/${inactiveFlags}`}
                  </div>
                </OverlayTrigger>
              )}
            </div>
          </div>
        </div>
        {!showDivider && <div className="divider pt-1 bg-light-500 border-top border-light-700" />}
      </Link>
    </li>
  );
};

export const topicShape = PropTypes.shape({
  name: PropTypes.string,
  id: PropTypes.string,
  questions: PropTypes.number,
  discussions: PropTypes.number,
  flags: PropTypes.number,
});

Topic.propTypes = {
  topicId: PropTypes.string.isRequired,
  showDivider: PropTypes.bool,
  index: PropTypes.number,
};

Topic.defaultProps = {
  showDivider: true,
  index: -1,
};

export default React.memo(Topic);
