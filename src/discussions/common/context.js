import React from 'react';

const DiscussionContext = React.createContext({
  // Where the app is mounted, without a trailing slash: route patterns and paths go after it.
  basePath: '',
  page: null,
  courseId: null,
  postId: null,
  topicId: null,
  enableInContextSidebar: false,
  category: null,
  learnerUsername: null,
  // Closes the sidebar, in sidebar mode.
  onClose: null,
});

export default DiscussionContext;
