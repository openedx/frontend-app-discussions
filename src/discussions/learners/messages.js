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
  deletedCount: {
    id: 'discussions.learner.deletedCount',
    defaultMessage: '{deleted} deleted',
    description: 'Number of posts, responses and comments by a learner that are deleted. {deleted} is the count',
  },
  noDeletedContent: {
    id: 'discussions.learner.deletedContent.empty',
    defaultMessage: 'This learner has no deleted posts, responses or comments.',
    description: 'Shown instead of the list of deleted content by a learner if there is none',
  },
  deletedLabel: {
    id: 'discussions.learner.deletedContent.label',
    defaultMessage: `{contentType, select,
      thread {Deleted post}
      response {Deleted response}
      other {Deleted comment}
    }`,
    description: 'Label on a deleted post, response or comment by a learner',
  },
  deletedInThread: {
    id: 'discussions.learner.deletedContent.inThread',
    defaultMessage: 'In post: {title}',
    description: 'Shows which post a deleted response or comment was in. {title} is the title of the post',
  },
  deletedBy: {
    id: 'discussions.learner.deletedContent.deletedBy',
    defaultMessage: 'Deleted by {username} {time}',
    description: 'Who deleted a post, response or comment, and when. {time} is a relative time, such as "2d"',
  },
  deletedAt: {
    id: 'discussions.learner.deletedContent.deletedAt',
    defaultMessage: 'Deleted {time}',
    description: 'When a post, response or comment was deleted. {time} is a relative time, such as "2d"',
  },
  restore: {
    id: 'discussions.learner.deletedContent.restore',
    defaultMessage: 'Restore',
    description: 'Button that restores a deleted post, response or comment',
  },
  restoreTitle: {
    id: 'discussions.learner.deletedContent.restore.title',
    defaultMessage: `{contentType, select,
      thread {Restore post}
      response {Restore response}
      other {Restore comment}
    }`,
    description: 'Title of the dialog that asks the user to confirm restoring deleted content',
  },
  restoreDescription: {
    id: 'discussions.learner.deletedContent.restore.description',
    defaultMessage: `{contentType, select,
      thread {This post will be visible again. Responses and comments that were deleted with it stay deleted until you restore them.}
      response {This response will be visible again, unless its post is deleted. Comments that were deleted with it stay deleted until you restore them.}
      other {This comment will be visible again, unless its post or response is deleted.}
    }`,
    description: 'Text of the dialog that asks the user to confirm restoring deleted content',
  },
  restoreError: {
    id: 'discussions.learner.deletedContent.restore.error',
    defaultMessage: 'This could not be restored. Please try again.',
    description: 'Error shown when restoring deleted content fails',
  },
});

export default messages;
