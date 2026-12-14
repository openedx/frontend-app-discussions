import { defineMessages } from '@openedx/frontend-base';

const messages = defineMessages({
  discussionsTitle: {
    id: 'discussions.sidebar.title',
    defaultMessage: 'Discussions',
    description: 'Title text for a forum where users are able to discuss course topics',
  },
  openDiscussionsTrigger: {
    id: 'discussions.sidebar.open.button',
    defaultMessage: 'Show discussions tray',
    description: 'Alt text for a button that opens the discussions feature',
  },
  sidebarError: {
    id: 'discussions.sidebar.error',
    defaultMessage: 'Discussions could not be shown. Reload the page to try again.',
    description: 'Shown in the discussions sidebar, in place of the discussions, when they fail to display',
  },
});

export default messages;
