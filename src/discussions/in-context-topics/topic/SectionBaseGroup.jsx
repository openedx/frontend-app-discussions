import React, { useCallback, useContext, useMemo } from 'react';
import PropTypes from 'prop-types';

import classNames from 'classnames';

import { useIntl } from '@openedx/frontend-base';

import TopicStats from '@src/components/TopicStats';
import { Routes } from '@src/data/constants';
import DiscussionContext from '@src/discussions/common/context';
import { discussionsPath } from '@src/discussions/utils';
import messages from '@src/discussions/in-context-topics/messages';
import { Link, useLocation, useParams } from '@src/routing';
import { topicShape } from './Topic';

const SectionBaseGroup = ({
  section,
  sectionTitle,
  sectionId,
  showDivider,
}) => {
  const intl = useIntl();
  const { courseId } = useParams();
  const { basePath } = useContext(DiscussionContext);
  const { pathname } = useLocation();

  const isSelected = useCallback((id) => (
    pathname.includes(id)
  ), [pathname]);

  const sectionUrl = useCallback((id) => discussionsPath(basePath, Routes.TOPICS.CATEGORY, {
    courseId,
    category: id,
  }), [basePath, courseId]);

  const renderSection = useMemo(() => (
    section?.map((subsection, index) => (
      <li key={subsection.id}>
        <Link
          className={classNames('subsection d-block p-0 text-decoration-none text-primary-500', {
            'border-bottom border-light-400': (section.length - 1 !== index),
          })}
          data-subsection-id={subsection.id}
          data-testid="subsection-group"
          to={sectionUrl(subsection.id)()}
          onClick={() => isSelected(subsection.id)}
          aria-current={isSelected(section.id) ? 'page' : undefined}
          tabIndex={(isSelected(subsection.id) || index === 0) ? 0 : -1}
        >
          <div className="d-flex flex-row pt-2.5 pb-2 px-4">
            <div className="d-flex flex-column flex-fill" style={{ minWidth: 0 }}>
              <div className="d-flex flex-column justify-content-start mw-100 flex-fill">
                <div className="topic-name text-truncate">
                  {subsection?.displayName || intl.formatMessage(messages.unnamedSubsection)}
                </div>
                <TopicStats threadCounts={subsection?.threadCounts} />
              </div>
            </div>
          </div>
        </Link>
      </li>
    ))
  ), [section, sectionUrl, isSelected]);

  return (
    <li
      className="discussion-topic-group d-flex flex-column text-primary-500"
      data-section-id={sectionId}
      data-testid="section-group"
    >
      <div className="pt-3 px-4 font-weight-bold">
        {sectionTitle || intl.formatMessage(messages.unnamedSection)}
      </div>
      <ul className="list-unstyled mb-0">
        {renderSection}
      </ul>
      {showDivider && (
        <>
          <div className="divider border-top border-light-500" />
          <div className="divider pt-1 bg-light-300" />
        </>
      )}
    </li>
  );
};

SectionBaseGroup.propTypes = {
  section: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string,
    blockId: PropTypes.string,
    lmsWebUrl: PropTypes.string,
    legacyWebUrl: PropTypes.string,
    studentViewUrl: PropTypes.string,
    type: PropTypes.string,
    displayName: PropTypes.string,
    children: PropTypes.arrayOf(topicShape),
  })).isRequired,
  sectionTitle: PropTypes.string.isRequired,
  sectionId: PropTypes.string.isRequired,
  showDivider: PropTypes.bool.isRequired,
};

export default React.memo(SectionBaseGroup);
