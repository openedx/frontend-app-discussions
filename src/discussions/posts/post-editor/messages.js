import { defineMessages } from '@openedx/frontend-base';

const messages = defineMessages({
  type: {
    id: 'discussions.post.editor.type',
    defaultMessage: 'Post type',
    description: 'Label for the choice between the kinds of post (question or discussion) in the post editor.',
  },
  addPostHeading: {
    id: 'discussions.post.editor.addPostHeading',
    defaultMessage: 'Add a post',
    description: 'Heading of the post editor when the user is writing a new post.',
  },
  editPostHeading: {
    id: 'discussions.post.editor.editPostHeading',
    defaultMessage: 'Edit post',
    description: 'Heading of the post editor when the user is changing an existing post.',
  },
  typeDescription: {
    id: 'discussions.post.editor.typeDescription',
    defaultMessage: 'Questions raise issues that need answers. Discussions share ideas and start conversations.',
    description: 'Help text in the post editor explaining the difference between a question post and a discussion post.',
  },
  required: {
    id: 'discussions.post.editor.required',
    defaultMessage: 'Required',
    description: 'Marker shown next to a post editor field that must be filled in.',
  },
  questionType: {
    id: 'discussions.post.editor.questionType',
    defaultMessage: 'Question',
    description: 'Name of the question post type, shown as an option in the post editor.',
  },
  questionDescription: {
    id: 'discussions.post.editor.questionDescription',
    defaultMessage: 'Raise issues that need answers',
    description: 'Short explanation shown under the question post type option in the post editor.',
  },
  discussionType: {
    id: 'discussions.post.editor.discussionType',
    defaultMessage: 'Discussion',
    description: 'Name of the discussion post type, shown as an option in the post editor.',
  },
  discussionDescription: {
    id: 'discussions.post.editor.discussionDescription',
    defaultMessage: 'Share ideas and start conversations',
    description: 'Short explanation shown under the discussion post type option in the post editor.',
  },
  topicArea: {
    id: 'discussions.post.editor.topicArea',
    defaultMessage: 'Topic area',
    description: 'Label for the field where the user picks the topic a new post belongs to.',
  },
  topicAreaDescription: {
    id: 'discussions.post.editor.topicAreaDescription',
    defaultMessage: 'Add your post to a relevant topic to help others find it.',
    description: 'Help text for the topic field in the post editor.',
  },
  cohortVisibility: {
    id: 'discussions.post.editor.cohortVisibility',
    defaultMessage: 'Cohort visibility',
    description: 'Label for the field where a moderator picks which group of learners (cohort) can see the post.',
  },
  cohortVisibilityAllLearners: {
    id: 'discussions.post.editor.cohortVisibilityAllLearners',
    defaultMessage: 'All learners',
    description: 'Option in the cohort visibility field that makes the post visible to every learner in the course.',
  },
  postTitle: {
    id: 'discussions.post.editor.title',
    defaultMessage: 'Post title',
    description: 'Label for the field where the user types the title of the post.',
  },
  titleDescription: {
    id: 'discussions.post.editor.titleDescription',
    defaultMessage: 'Add a clear and descriptive title to encourage participation.',
    description: 'Help text for the title field in the post editor.',
  },
  titleError: {
    id: 'discussions.post.editor.title.error',
    defaultMessage: 'Post title cannot be empty.',
    description: 'Error shown when the user submits a post without a title.',
  },
  commentError: {
    id: 'discussions.post.editor.content.error',
    defaultMessage: 'Post content cannot be empty.',
    description: 'Error shown when the user submits a post without any body text.',
  },
  questionText: {
    id: 'discussions.post.editor.questionText',
    defaultMessage: 'Your question or idea (required)',
    description: 'Placeholder for the body text field of the post editor.',
  },
  preview: {
    id: 'discussions.post.editor.preview',
    defaultMessage: 'Preview',
    description: 'Heading or label for the preview of the post as it will look once published.',
  },
  followPost: {
    id: 'discussions.post.editor.followPost',
    defaultMessage: 'Follow this post',
    description: 'Checkbox label in the post editor: when checked, the author gets notified of activity on the post.',
  },
  anonymousPost: {
    id: 'discussions.post.editor.anonymousPost',
    defaultMessage: 'Post anonymously',
    description: 'Checkbox label in the post editor: when checked, the author\'s name is hidden from everyone.',
  },
  anonymousToPeersPost: {
    id: 'discussions.post.editor.anonymousToPeersPost',
    defaultMessage: 'Post anonymously to peers',
    description: 'Checkbox label in the post editor: when checked, the author\'s name is hidden from other learners, but not from course staff.',
  },
  notifyAllLearners: {
    id: 'discussions.post.editor.notifyAllLearners',
    defaultMessage: 'Notify All Learners',
    description: 'Checkbox label in the post editor: when checked, every learner in the course is notified of the new post.',
  },
  submit: {
    id: 'discussions.editor.submit',
    defaultMessage: 'Submit',
    // Shared with the response and comment editors' message of the same id: keep the descriptions identical.
    description: 'Button that submits a post, response or comment from its editor',
  },
  submitting: {
    id: 'discussions.editor.submitting',
    defaultMessage: 'Submitting',
    description: 'Label of the submit button while a post, response or comment is being submitted',
  },
  cancel: {
    id: 'discussions.editor.cancel',
    defaultMessage: 'Cancel',
    description: 'Button that closes the editor of a post, response or comment without saving',
  },
  editReasonCode: {
    id: 'discussions.editor.posts.editReasonCode',
    defaultMessage: 'Reason for editing',
    description: 'Label for field visible to moderators that allows them to select a reason for editing another user\'s post',
  },
  editReasonCodeError: {
    id: 'discussions.editor.posts.editReasonCode.error',
    defaultMessage: 'Select reason for editing',
    description: 'Error message visible to moderators when they submit the post/response/comment without select reason for editing',
  },
  showPreviewButton: {
    id: 'discussions.editor.posts.showPreview.button',
    defaultMessage: 'Show preview',
    description: 'show preview button text to allow user to see their post content.',
  },
  showHelpIcon: {
    id: 'discussions.editor.posts.showHelp.icon',
    defaultMessage: 'Show Help',
    description: 'show help icon to allow user to see important documentation.',
  },
  discussionHelpHeader: {
    id: 'discussions.editor.posts.discussionHelpHeader',
    defaultMessage: 'Discussions help',
    description: 'header text for post help section.',
  },
  discussionHelpDescription: {
    id: 'discussions.editor.posts.discussionHelpDescription',
    defaultMessage: 'Course discussions give you the opportunity to start conversations, ask questions, and interact with other learners. See the links below to learn more:',
    description: 'description message for post help section.',
  },
  discussionHelpCourseParticipation: {
    id: 'discussions.editor.posts.discussionHelpCourseParticipation',
    defaultMessage: 'Participating in course discussions',
    description: 'Documentation link title for participating in course discussions.',
  },
  discussionHelpMathExpressions: {
    id: 'discussions.editor.posts.discussionHelpMathExpressions',
    defaultMessage: 'Entering math expressions in course discussions',
    description: 'Documentation link title for entering math expressions in course discussions.',
  },
  discussionHelpTooltip: {
    id: 'discussions.editor.posts.discussionHelpTooltip',
    defaultMessage: 'Learn more about MathJax & LaTeX',
    description: 'Tooltip help message for documentation help.',
  },
  actionsAlt: {
    id: 'discussions.actions.label',
    defaultMessage: 'Actions menu',
    description: 'Button to see actions for a post or comment',
  },
  unnamedTopics: {
    id: 'discussions.topic.noName.label',
    defaultMessage: 'Unnamed category',
    description: 'display string for topics with missing names',
  },
  unnamedSubTopics: {
    id: 'discussions.subtopic.noName.label',
    defaultMessage: 'Unnamed subcategory',
    description: 'display string for topics with missing names',
  },
  noThreadFound: {
    id: 'discussion.thread.notFound',
    defaultMessage: 'Thread not found',
    description: 'message to show on screen if the request thread is not found in course',
  },
  archivedTopics: {
    id: 'discussions.topics.archived.label',
    defaultMessage: 'Archived',
    description: 'Heading for displaying topics that are archived.',
  },
  captchaVerificationLabel: {
    id: 'discussions.captcha.verification.label',
    defaultMessage: 'CAPTCHA verification failed.',
    description: 'CAPTCHA verification failed',
  },
  captchaNotLoaded: {
    id: 'discussions.captcha.not.loaded',
    defaultMessage: 'CAPTCHA could not be loaded. Check your connection, reload the page and try again.',
    description: 'Error shown when the CAPTCHA script never loaded, so the post cannot be submitted',
  },
  submitFailed: {
    id: 'discussions.editor.submit.failed',
    defaultMessage: 'Submission failed. Please try again.',
    description: 'Error shown under the editor when the server rejects a post, response or comment',
  },
});

export default messages;
