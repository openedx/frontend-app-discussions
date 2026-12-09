import React from 'react';

import { useIntl } from '@openedx/frontend-base';

import { useCourseTopicsV3 } from '@src/discussions/in-context-topics/data/apiHooks';
import messages from '@src/discussions/in-context-topics/messages';

const NoResults = () => {
  const intl = useIntl();
  const { topics } = useCourseTopicsV3();

  const title = messages.nothingHere;
  let helpMessage = '';
  if (topics.length === 0) {
    helpMessage = messages.noTopicExists;
  }

  return (
    <div className="h-100 mt-5 align-self-center mx-auto w-50 d-flex flex-column justify-content-center text-center">
      <h4 className="font-weight-normal text-primary-500">{intl.formatMessage(title)}</h4>
      { helpMessage && <small className="font-weight-normal text-gray-700">{intl.formatMessage(helpMessage)}</small>}
    </div>
  );
};

export default NoResults;
