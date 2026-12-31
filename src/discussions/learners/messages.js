import { defineMessages } from '@openedx/frontend-base';

const messages = defineMessages({
  reported: {
    id: 'discussions.learner.reported',
    defaultMessage: '{reported} reported',
    description: 'Number of posts and responses, by a learner or in a topic, that are currently reported for moderation. {reported} is the count',
  },
  previouslyReported: {
    id: 'discussions.learner.previouslyReported',
    defaultMessage: '{previouslyReported} previously reported',
    description: 'Number of posts and responses, by a learner or in a topic, that were reported for moderation in the past. {previouslyReported} is the count',
  },
  lastActive: {
    id: 'discussions.learner.lastLogin',
    defaultMessage: 'Last active {lastActiveTime}',
    description: 'When a learner was last active in the discussions. {lastActiveTime} is when that activity happened',
  },
  loadMore: {
    id: 'discussions.learner.loadMostLearners',
    defaultMessage: 'Load more',
    description: 'Text on button for loading more learners',
  },
  back: {
    id: 'discussions.learner.back',
    defaultMessage: 'Back',
    description: 'Text on button for back to learners list',
  },
  activityForLearner: {
    id: 'discussions.learner.activityForLearner',
    defaultMessage: 'Activity for {username}',
    description: 'Text for learners post header',
  },
  mostActivity: {
    id: 'discussions.learner.mostActivity',
    defaultMessage: 'Most activity',
    description: 'Text for learners sorting by most activity',
  },
  reportedActivity: {
    id: 'discussions.learner.reportedActivity',
    defaultMessage: 'Reported activity',
    description: 'Text for learners sorting by reported activity',
  },
  recentActivity: {
    id: 'discussions.learner.recentActivity',
    defaultMessage: 'Recent activity',
    description: 'Text for learners sorting by recent activity',
  },
  sortFilterStatus: {
    id: 'discussions.learner.sortFilterStatus',
    defaultMessage: `All learners sorted by {sort, select,
      flagged {reported activity}
      activity {most activity}
      other {{sort}}
    }`,
    description: 'Text for current selected learners filter',
  },
  allActivity: {
    id: 'discussion.learner.allActivity',
    defaultMessage: 'All activity',
    description: 'Tooltip text for all activity icon',
  },
  posts: {
    id: 'discussion.learner.posts',
    defaultMessage: 'Posts',
    description: 'Tooltip text for all posts icon',
  },
  allActivityCount: {
    id: 'discussion.learner.allActivity.count',
    defaultMessage: 'All activity: {count}',
    description: 'Screen reader text for the number of posts, responses and comments of a learner',
  },
  postsCount: {
    id: 'discussion.learner.posts.count',
    defaultMessage: `{count, plural,
      one {# post}
      other {# posts}
    }`,
    description: 'Screen reader text for the number of posts of a learner',
  },
});

export default messages;
