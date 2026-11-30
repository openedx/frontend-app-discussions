import { SearchField } from '@openedx/paragon';

import { useIntl } from '@edx/frontend-platform/i18n';

import { useTopicsContext } from '../../topics/data/TopicsContext';
import messages from '../messages';

const TopicSearchResultBar = () => {
  const intl = useIntl();
  const { setInContextFilter } = useTopicsContext();

  return (
    <div className="d-flex flex-row p-1 align-items-center">
      <SearchField
        className="flex-fill m-1 border-0"
        placeholder={intl.formatMessage(messages.searchTopics)}
        onSubmit={(query) => setInContextFilter(query)}
        onChange={(query) => setInContextFilter(query)}
      />
    </div>
  );
};

export default TopicSearchResultBar;
