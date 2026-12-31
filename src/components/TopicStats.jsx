/* eslint react/prop-types: 0 */
import React from 'react';
import PropTypes from 'prop-types';

import { Icon, OverlayTrigger, Tooltip } from '@openedx/paragon';
import { HelpOutline, PostOutline, Report } from '@openedx/paragon/icons';

import { useIntl } from '@openedx/frontend-base';

import { useCourseConfig } from '@src/discussions/data/apiHooks';
import messages from '@src/discussions/in-context-topics/messages';

const TopicStats = ({
  threadCounts,
  activeFlags,
  inactiveFlags,
}) => {
  const intl = useIntl();
  const {
    hasModerationPrivileges: userHasModerationPrivileges,
    isGroupTa: userIsGroupTa,
  } = useCourseConfig();
  const canSeeReportedStats = (activeFlags || inactiveFlags) && (userHasModerationPrivileges || userIsGroupTa);
  const discussionCount = threadCounts?.discussion || 0;
  const questionCount = threadCounts?.question || 0;
  // The icons and the tooltips are not available to screen readers, so each stat gets a text of
  // its own, and the bare numbers are hidden from them.
  const reportedText = intl.formatList([
    ...(activeFlags ? [intl.formatMessage(messages.reported, { reported: activeFlags })] : []),
    ...(inactiveFlags ? [intl.formatMessage(messages.previouslyReported, { previouslyReported: inactiveFlags })] : []),
  ]);

  return (
    <div className="d-flex align-items-center mt-2.5" style={{ marginBottom: '2px' }}>
      <OverlayTrigger
        id="discussion-topic-stats"
        placement="right"
        overlay={(
          <Tooltip className="discussions-portal" id="discussion-topic-stats">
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
          <span className="sr-only">{intl.formatMessage(messages.discussionsCount, { count: discussionCount })}</span>
          <span aria-hidden="true">{discussionCount}</span>
        </div>
      </OverlayTrigger>
      <OverlayTrigger
        id="question-topic-stats"
        placement="right"
        overlay={(
          <Tooltip className="discussions-portal" id="question-topic-stats">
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
          <span className="sr-only">{intl.formatMessage(messages.questionsCount, { count: questionCount })}</span>
          <span aria-hidden="true">{questionCount}</span>
        </div>
      </OverlayTrigger>
      {Boolean(canSeeReportedStats) && (
        <OverlayTrigger
          id="reported-topic-stats"
          placement="right"
          overlay={(
            <Tooltip className="discussions-portal" id="reported-topic-stats">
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
            <span className="sr-only">{reportedText}</span>
            <span aria-hidden="true">{activeFlags}{Boolean(inactiveFlags) && `/${inactiveFlags}`}</span>
          </div>
        </OverlayTrigger>
      )}
    </div>
  );
};

TopicStats.propTypes = {
  threadCounts: PropTypes.shape({
    discussions: PropTypes.number,
    questions: PropTypes.number,
  }),
  activeFlags: PropTypes.number,
  inactiveFlags: PropTypes.number,
};

TopicStats.defaultProps = {
  threadCounts: {
    discussions: 0,
    questions: 0,
  },
  activeFlags: null,
  inactiveFlags: null,
};

export default React.memo(TopicStats);
