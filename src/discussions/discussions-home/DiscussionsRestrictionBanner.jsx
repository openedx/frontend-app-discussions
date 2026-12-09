import React, { useCallback, useState } from 'react';

import { useIntl } from '@openedx/frontend-base';
import { PageBanner } from '@openedx/paragon';

import { useCourseConfig, useIsCourseConfigLoaded } from '@src/discussions/data/apiHooks';
import messages from '@src/discussions/messages';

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
