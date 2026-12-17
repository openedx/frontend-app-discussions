import React from 'react';
import PropTypes from 'prop-types';

import { Icon, OverlayTrigger, Tooltip } from '@openedx/paragon';
import {
  Delete, Edit, QuestionAnswerOutline, Report, ReportGmailerrorred,
} from '@openedx/paragon/icons';

import { useIntl } from '@openedx/frontend-base';

import { useCourseConfig } from '@src/discussions/data/apiHooks';
import messages from '@src/discussions/learners/messages';

const LearnerFooter = ({
  inactiveFlags, activeFlags, threads, responses, replies, username, deletedCount,
}) => {
  const intl = useIntl();
  const {
    hasModerationPrivileges: userHasModerationPrivileges,
    isGroupTa: userIsGroupTa,
    canRestoreDeletedContent,
  } = useCourseConfig();
  const canSeeLearnerReportedStats = (activeFlags || inactiveFlags) && (userHasModerationPrivileges || userIsGroupTa);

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
          {threads + responses + replies}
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
          {threads}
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
            {activeFlags} {Boolean(inactiveFlags) && `/ ${inactiveFlags}`}
          </div>
        </OverlayTrigger>
      )}
      {Boolean(canRestoreDeletedContent && deletedCount) && (
        <OverlayTrigger
          placement="right"
          id={`learner-${username}-deleted`}
          overlay={(
            <Tooltip className="discussions-portal" id={`learner-${username}-deleted`}>
              {intl.formatMessage(messages.deletedCount, { deleted: deletedCount })}
            </Tooltip>
          )}
        >
          <div className="d-flex align-items-center" data-testid="deleted-count">
            <Icon src={Delete} className="icon-size mr-2 ml-4" />
            {deletedCount}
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
  deletedCount: PropTypes.number,
};

LearnerFooter.defaultProps = {
  inactiveFlags: 0,
  activeFlags: 0,
  threads: 0,
  responses: 0,
  replies: 0,
  username: '',
  deletedCount: 0,
};

export default React.memo(LearnerFooter);
