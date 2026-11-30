import React from 'react';

import classNames from 'classnames';

import { useIntl } from '@edx/frontend-platform/i18n';

import { useCourseMetadata } from './data/apiHooks';
import Tabs from './tabs/Tabs';
import messages from './messages';

import './navBar.scss';

const CourseTabsNavigation = () => {
  const intl = useIntl();
  const { tabs } = useCourseMetadata();

  return (
    <div id="courseTabsNavigation" className="course-tabs-navigation px-4 bg-white">
      {!!tabs.length && (
        <Tabs
          className="nav-underline-tabs"
          aria-label={intl.formatMessage(messages.courseMaterial)}
        >
          {tabs.map(({ url, title, slug }) => (
            <a
              key={slug}
              className={classNames('nav-item flex-shrink-0 nav-link', { active: slug === 'discussion' })}
              href={url}
            >
              {title}
            </a>
          ))}
        </Tabs>
      )}
    </div>
  );
};

export default React.memo(CourseTabsNavigation);
