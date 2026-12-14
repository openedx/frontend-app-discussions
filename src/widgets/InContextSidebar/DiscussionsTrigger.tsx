import { SidebarTriggerBase } from '@openedx/frontend-app-learning';
import { useIntl } from '@openedx/frontend-base';
import { Icon } from '@openedx/paragon';
import { QuestionAnswer } from '@openedx/paragon/icons';

import { discussionsSidebarWidgetId } from '@src/constants';
import messages from './messages';

/*
 * The button above the unit that opens the discussions panel. Learning renders it only while the widget is available,
 * on every unit with a topic, so it has a chunk of its own and imports nothing of the app.
 */
const DiscussionsTrigger = () => {
  const intl = useIntl();

  return (
    <SidebarTriggerBase
      sidebarId={discussionsSidebarWidgetId}
      ariaLabel={intl.formatMessage(messages.openDiscussionsTrigger)}
    >
      <Icon src={QuestionAnswer} className="m-0 m-auto" />
    </SidebarTriggerBase>
  );
};

export default DiscussionsTrigger;
