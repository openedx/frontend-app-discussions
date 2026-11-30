import React, { useCallback, useState } from 'react';

import { PageBanner } from '@openedx/paragon';

import { useIntl } from '@edx/frontend-platform/i18n';

import { useCourseConfig, useIsCourseConfigLoaded } from '../data/apiHooks';
import messages from '../messages';

const DiscussionsRestrictionBanner = () => {
  const intl = useIntl();
  const { isPostingEnabled } = useCourseConfig();
  const isConfigLoaded = useIsCourseConfigLoaded();
  const [showBanner, setShowBanner] = useState(true);

  const handleDismiss = useCallback(() => {
    setShowBanner(false);
  }, []);

  return (
    <PageBanner
      variant="accentB"
      show={!isPostingEnabled && showBanner && isConfigLoaded}
      dismissible
      onDismiss={handleDismiss}
    >
      <div className="font-weight-500">
        {intl.formatMessage(messages.blackoutDiscussionInformation)}
      </div>
    </PageBanner>
  );
};

export default DiscussionsRestrictionBanner;
