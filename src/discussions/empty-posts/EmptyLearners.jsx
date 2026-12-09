import React from 'react';

import { useIntl } from '@openedx/frontend-base';

import { useIsOnTablet } from '@src/discussions/data/hooks';
import messages from '@src/discussions/messages';
import EmptyPage from './EmptyPage';

const EmptyLearners = () => {
  const intl = useIntl();
  const isOnTabletorDesktop = useIsOnTablet();

  if (!isOnTabletorDesktop) {
    return null;
  }

  return (
    <EmptyPage title={intl.formatMessage(messages.emptyTitle)} />
  );
};

export default EmptyLearners;
