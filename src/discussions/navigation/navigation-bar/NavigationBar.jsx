import React, { useContext, useMemo } from 'react';

import { useIntl } from '@openedx/frontend-base';
import { Nav } from '@openedx/paragon';
import { NavLink, useLocation } from 'react-router-dom';

import { Routes } from '@src/data/constants';
import DiscussionContext from '@src/discussions/common/context';
import { discussionsPath, matchDiscussionsPath } from '@src/discussions/utils';
import messages from './messages';

const NavigationBar = () => {
  const intl = useIntl();
  const { basePath, courseId } = useContext(DiscussionContext);
  const location = useLocation();
  const isTopicsNavActive = Boolean(
    matchDiscussionsPath(basePath, `${Routes.TOPICS.CATEGORY}/*`, location.pathname),
  );

  const navLinks = useMemo(() => ([
    {
      route: Routes.POSTS.MY_POSTS,
      labelMessage: messages.myPosts,
    },
    {
      route: Routes.POSTS.ALL_POSTS,
      labelMessage: messages.allPosts,
    },
    {
      route: Routes.TOPICS.ALL,
      labelMessage: messages.allTopics,
    },
    {
      route: Routes.LEARNERS.PATH,
      labelMessage: messages.learners,
    },

  ]), []);

  return (
    <Nav variant="pills" className="py-2 nav-button-group">
      {navLinks.map(link => (
        <Nav.Item key={link.route}>
          <Nav.Link
            key={link.route}
            as={NavLink}
            to={discussionsPath(basePath, link.route, { courseId })()}
            className={isTopicsNavActive && link.route === Routes.TOPICS.ALL && 'active'}
          >
            {intl.formatMessage(link.labelMessage)}
          </Nav.Link>
        </Nav.Item>
      ))}
    </Nav>
  );
};

export default React.memo(NavigationBar);
