import React from 'react';
import PropTypes from 'prop-types';

import { Badge, Button } from '@openedx/paragon';
import * as timeago from 'timeago.js';

import { useIntl } from '@openedx/frontend-base';

import HTMLLoader from '@src/components/HTMLLoader';
import timeLocale from '@src/discussions/common/time-locale';
import messages from './messages';

const DeletedContentCard = ({ item, hasRestoreFailed, onRestore }) => {
  timeago.register('time-locale', timeLocale);

  const intl = useIntl();
  const {
    contentType, deletedAt, deletedBy, id, renderedBody, threadTitle, title,
  } = item;
  const time = timeago.format(deletedAt, 'time-locale');
  const componentId = `deleted-${contentType}-${id}`;

  return (
    <article className="px-4 py-3 border-bottom border-light-400" aria-labelledby={componentId}>
      <div className="d-flex align-items-center justify-content-between">
        <Badge id={componentId} variant="light">
          {intl.formatMessage(messages.deletedLabel, { contentType })}
        </Badge>
        <Button variant="outline-primary" size="sm" onClick={() => onRestore(item)} aria-describedby={componentId}>
          {intl.formatMessage(messages.restore)}
        </Button>
      </div>
      <div className="font-weight-500 text-primary-500 mt-2 text-break">
        {title || intl.formatMessage(messages.deletedInThread, { title: threadTitle })}
      </div>
      <HTMLLoader
        htmlNode={renderedBody}
        componentId={`${componentId}-body`}
        cssClassName="html-loader text-break font-style text-primary-500"
        testId={`${componentId}-body`}
      />
      <div className="small text-gray-700 mt-2">
        {deletedBy
          ? intl.formatMessage(messages.deletedBy, { username: deletedBy, time })
          : intl.formatMessage(messages.deletedAt, { time })}
      </div>
      {hasRestoreFailed && (
        <div className="small text-danger mt-1" role="alert">
          {intl.formatMessage(messages.restoreError)}
        </div>
      )}
    </article>
  );
};

DeletedContentCard.propTypes = {
  item: PropTypes.shape({
    contentType: PropTypes.oneOf(['thread', 'response', 'comment']).isRequired,
    deletedAt: PropTypes.string,
    deletedBy: PropTypes.string,
    id: PropTypes.string.isRequired,
    renderedBody: PropTypes.string,
    threadTitle: PropTypes.string,
    title: PropTypes.string,
  }).isRequired,
  hasRestoreFailed: PropTypes.bool.isRequired,
  onRestore: PropTypes.func.isRequired,
};

export default React.memo(DeletedContentCard);
