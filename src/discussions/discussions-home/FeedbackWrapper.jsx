import { useEffect } from 'react';

import { getConfig } from '@edx/frontend-platform';
import { logError } from '@edx/frontend-platform/logging';

import { useCourseConfig, useIsCourseConfigLoaded } from '../data/apiHooks';

export default function useFeedbackWrapper() {
  const {
    isUserAdmin: isStaff,
    isGroupTa: isUserGroupTA,
    isCourseAdmin,
    isCourseStaff,
  } = useCourseConfig();
  const isConfigLoaded = useIsCourseConfigLoaded();

  useEffect(() => {
    if (isConfigLoaded) {
      let url = getConfig().LEARNER_FEEDBACK_URL;
      if (isStaff || isUserGroupTA || isCourseAdmin || isCourseStaff) {
        url = getConfig().STAFF_FEEDBACK_URL;
      }
      try {
        // eslint-disable-next-line no-undef
        window.usabilla_live = lightningjs.require('usabilla_live', url);
      } catch (err) {
        logError(err);
      }
    }
  }, [isConfigLoaded]);
}
