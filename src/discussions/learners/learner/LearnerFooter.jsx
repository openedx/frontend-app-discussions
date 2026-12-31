import React from 'react';
import PropTypes from 'prop-types';

import { Icon, OverlayTrigger, Tooltip } from '@openedx/paragon';
import {
  Edit, QuestionAnswerOutline, Report, ReportGmailerrorred,
} from '@openedx/paragon/icons';

import { useIntl } from '@openedx/frontend-base';

import { useCourseConfig } from '@src/discussions/data/apiHooks';
import messages from '@src/discussions/learners/messages';

const LearnerFooter = ({
  inactiveFlags, activeFlags, threads, responses, replies, username,
}) => {
  const intl = useIntl();
  const {
    hasModerationPrivileges: userHasModerationPrivileges,
    isGroupTa: userIsGroupTa,
  } = useCourseConfig();
  const canSeeLearnerReportedStats = (activeFlags || inactiveFlags) && (userHasModerationPrivileges || userIsGroupTa);
  const activityCount = threads + responses + replies;
  // The icons and the tooltips are not available to screen readers, so each stat gets a text of
  // its own, and the bare numbers are hidden from them.
  const reportedText = intl.formatList([
    ...(activeFlags ? [intl.formatMessage(messages.reported, { reported: activeFlags })] : []),
    ...(inactiveFlags ? [intl.formatMessage(messages.previouslyReported, { previouslyReported: inactiveFlags })] : []),
  ]);

  return (
    <div className="d-flex align-items-center pt-1 mt-2.5" style={{ marginBottom: '2px' }}>
      <OverlayTrigger
        placement="right"
        id={`learner-${username}-responses`}
        overlay={(
          <Tooltip className="discussions-portal" id={`learner-${username}-responses`}>
            <div className="d-flex flex-column align-items-start">
              {intl.formatMessage(messages.allActivity)}
            </div>
          </Tooltip>
        )}
      >
        <div className="d-flex align-items-center">
          <Icon src={QuestionAnswerOutline} className="icon-size mr-2" />
          <span className="sr-only">{intl.formatMessage(messages.allActivityCount, { count: activityCount })}</span>
          <span aria-hidden="true">{activityCount}</span>
        </div>
      </OverlayTrigger>
      <OverlayTrigger
        placement="right"
        id={`learner-${username}-posts`}
        overlay={(
          <Tooltip className="discussions-portal" id={`learner-${username}-posts`}>
            <div className="d-flex flex-column align-items-start">
              {intl.formatMessage(messages.posts)}
            </div>
          </Tooltip>
        )}
      >
        <div className="d-flex align-items-center">
          <Icon src={Edit} className="icon-size mr-2 ml-4" />
          <span className="sr-only">{intl.formatMessage(messages.postsCount, { count: threads })}</span>
          <span aria-hidden="true">{threads}</span>
        </div>
      </OverlayTrigger>
      {Boolean(canSeeLearnerReportedStats) && (
        <OverlayTrigger
          placement="right"
          id={`learner-${username}-flags`}
          overlay={(
            <Tooltip className="discussions-portal" id={`learner-${username}-flags`}>
              <div className="d-flex flex-column align-items-start">
                {Boolean(activeFlags)
                  && (
                  <span>
                    {intl.formatMessage(messages.reported, { reported: activeFlags })}
                  </span>
                  )}
                {Boolean(inactiveFlags)
                      && (
                        <span>
                          {intl.formatMessage(messages.previouslyReported, { previouslyReported: inactiveFlags })}
                        </span>
                      )}
              </div>
            </Tooltip>
          )}
        >
          <div className="d-flex align-items-center">
            <Icon src={activeFlags ? Report : ReportGmailerrorred} className="icon-size mr-2 ml-4 text-danger" />
            <span className="sr-only">{reportedText}</span>
            <span aria-hidden="true">{activeFlags} {Boolean(inactiveFlags) && `/ ${inactiveFlags}`}</span>
          </div>
        </OverlayTrigger>
      )}
    </div>
  );
};

LearnerFooter.propTypes = {
  inactiveFlags: PropTypes.number,
  activeFlags: PropTypes.number,
  threads: PropTypes.number,
  responses: PropTypes.number,
  replies: PropTypes.number,
  username: PropTypes.string,
};

LearnerFooter.defaultProps = {
  inactiveFlags: 0,
  activeFlags: 0,
  threads: 0,
  responses: 0,
  replies: 0,
  username: '',
};

export default React.memo(LearnerFooter);
