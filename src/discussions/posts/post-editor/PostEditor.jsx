import React, {
  useCallback, useContext, useEffect, useMemo, useRef, useState,
} from 'react';
import PropTypes from 'prop-types';

import {
  Button, Form, Spinner, StatefulButton,
} from '@openedx/paragon';
import { Help, Post } from '@openedx/paragon/icons';
import { Formik } from 'formik';
import { isEmpty } from 'lodash';
import { useGoogleReCaptcha } from 'react-google-recaptcha-v3';
import * as Yup from 'yup';

import { SiteContext, useIntl } from '@openedx/frontend-base';

import { TinyMCEEditor } from '@src/components';
import FormikErrorFeedback from '@src/components/FormikErrorFeedback';
import PostHelpPanel from '@src/components/PostHelpPanel';
import PostPreviewPanel from '@src/components/PostPreviewPanel';
import { Routes } from '@src/data/constants';
import { useCourseCohorts } from '@src/discussions/cohorts/data/apiHooks';
import DiscussionContext from '@src/discussions/common/context';
import withPostingRestrictions from '@src/discussions/common/withPostingRestrictions';
import { useContentCreationRateLimited, useCourseConfig, useIsUserLearner } from '@src/discussions/data/apiHooks';
import { useCurrentDiscussionTopic } from '@src/discussions/data/hooks';
import EmptyPage from '@src/discussions/empty-posts/EmptyPage';
import { useCourseTopicsV3 } from '@src/discussions/in-context-topics/data/apiHooks';
import { getCoursewareTopics, getNonCoursewareTopics, useCourseTopics } from '@src/discussions/topics/data/apiHooks';
import { useToursContext } from '@src/discussions/tours/data/ToursContext';
import {
  discussionsPath, formikCompatibleHandler, isFormikFieldInvalid, useCommentsPagePath,
} from '@src/discussions/utils';
import { useCreateThread, useThread, useUpdateThread } from '@src/discussions/posts/data/apiHooks';
import { usePostsContext } from '@src/discussions/posts/data/PostsContext';
import { useLocation, useNavigate, useParams } from '@src/routing';
import messages from './messages';
import PostTypeCard from './PostTypeCard';

const NEW_POST = {};

const PostEditor = ({
  editExisting, openRestrictionDialogue,
}) => {
  const intl = useIntl();
  const navigate = useNavigate();
  const location = useLocation();
  const editorRef = useRef(null);
  const { executeRecaptcha } = useGoogleReCaptcha();
  const { courseId, postId } = useParams();
  const { authenticatedUser } = useContext(SiteContext);
  const { basePath, category, enableInContextSidebar } = useContext(DiscussionContext);
  const topicId = useCurrentDiscussionTopic();
  const commentsPagePath = useCommentsPagePath();
  const { hidePostEditor } = usePostsContext();
  const { setTourEnabled } = useToursContext();
  const { mutateAsync: createThread, isPending: isCreating } = useCreateThread();
  const { mutateAsync: updateThread, isPending: isUpdating } = useUpdateThread();
  // When editing, this component owns the thread query, and refetches it on every edit.
  const { data: existingPost, isLoading: isPostLoading } = useThread(postId, {
    enabled: editExisting,
    refetchOnMount: 'always',
  });
  const submitting = isCreating || isUpdating;
  const [captchaError, setCaptchaError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const {
    enableInContext,
    hasModerationPrivileges: userHasModerationPrivileges,
    isGroupTa: userIsGroupTa,
    settings,
    allowAnonymous,
    allowAnonymousToPeers,
    editReasons,
    isUserAdmin: userIsStaff,
    isNotifyAllLearnersEnabled,
    captchaSettings,
  } = useCourseConfig();
  const courseTopics = useCourseTopics();
  const courseTopicsV3 = useCourseTopicsV3();
  const nonCoursewareTopics = useMemo(() => (
    enableInContext ? courseTopicsV3.nonCoursewareTopics : getNonCoursewareTopics(courseTopics)
  ), [enableInContext, courseTopicsV3.nonCoursewareTopics, courseTopics.nonCoursewareIds, courseTopics.topics]);
  const nonCoursewareIds = enableInContext ? courseTopicsV3.nonCoursewareIds : courseTopics.nonCoursewareIds;
  const coursewareTopics = useMemo(() => (
    enableInContext ? courseTopicsV3.coursewareTopics : getCoursewareTopics(courseTopics)
  ), [enableInContext, courseTopicsV3.coursewareTopics, courseTopics.categoryIds, courseTopics.topicsInCategory,
    courseTopics.topics]);
  const { archivedTopics } = courseTopicsV3;
  const { cohorts } = useCourseCohorts();
  const post = editExisting ? existingPost : NEW_POST;
  const postEditorId = `post-editor-${editExisting ? postId : 'new'}`;
  const isUserLearner = useIsUserLearner();
  const contentCreationRateLimited = useContentCreationRateLimited();
  const shouldRequireCaptcha = !postId && captchaSettings.enabled && isUserLearner;

  const canDisplayEditReason = (editExisting
    && (userHasModerationPrivileges || userIsGroupTa || userIsStaff)
    && post?.author !== authenticatedUser.username
  );

  const editReasonCodeValidation = canDisplayEditReason && {
    editReasonCode: Yup.string().required(intl.formatMessage(messages.editReasonCodeError)),
  };

  const enableNotifyAllLearnersTour = useCallback((enabled) => {
    setTourEnabled('notify_all_learners', enabled);
  }, [setTourEnabled]);

  useEffect(() => {
    enableNotifyAllLearnersTour(true);
    return () => {
      enableNotifyAllLearnersTour(false);
    };
  }, [enableNotifyAllLearnersTour]);

  const canSelectCohort = useCallback((tId) => {
    // If the user isn't privileged, they can't edit the cohort.
    // If the topic is being edited the cohort can't be changed.
    if (!userHasModerationPrivileges) {
      return false;
    }
    if (nonCoursewareIds.includes(tId)) {
      return settings.dividedCourseWideDiscussions.includes(tId);
    }
    const isCohorting = settings.alwaysDivideInlineDiscussions || settings.dividedInlineDiscussions.includes(tId);
    return isCohorting;
  }, [nonCoursewareIds, settings, userHasModerationPrivileges]);

  const initialValues = {
    postType: post?.type || 'discussion',
    topic: post?.topicId || topicId || nonCoursewareTopics?.[0]?.id,
    title: post?.title || '',
    comment: post?.rawBody || '',
    follow: isEmpty(post?.following) ? true : post?.following,
    notifyAllLearners: false,
    anonymous: allowAnonymous ? false : undefined,
    anonymousToPeers: allowAnonymousToPeers ? false : undefined,
    cohort: post?.cohort || 'default',
    editReasonCode: post?.lastEdit?.reasonCode || (
      userIsStaff && canDisplayEditReason ? 'violates-guidelines' : undefined
    ),
  };

  const hideEditor = useCallback((resetForm) => {
    resetForm({ values: initialValues });
    if (editExisting) {
      const newLocation = discussionsPath(basePath, commentsPagePath, {
        courseId,
        topicId,
        postId,
        learnerUsername: post?.author,
        category,
      })(location);
      navigate({ ...newLocation });
    }
  }, [basePath, postId, topicId, post?.author, category, editExisting, commentsPagePath, location]);

  useEffect(() => {
    if (contentCreationRateLimited && !postId) {
      openRestrictionDialogue();
    }
  }, [contentCreationRateLimited, postId]);

  // null stands for no cohort restriction ("All learners" option)
  const selectedCohort = useCallback(
    (cohort) => (
      cohort === 'default' ? null : cohort),
    [],
  );

  const submitForm = useCallback(async (values, { resetForm }) => {
    let recaptchaToken;
    setSubmitError('');
    if (shouldRequireCaptcha) {
      // The script never loaded (blocked network, content blocker), so there is no token
      // and the server would reject the post.
      if (!executeRecaptcha) {
        setCaptchaError(intl.formatMessage(messages.captchaNotLoaded));
        return;
      }
      try {
        recaptchaToken = await executeRecaptcha('submit_post');
        if (!recaptchaToken) {
          setCaptchaError(intl.formatMessage(messages.captchaVerificationLabel));
          return;
        }
      } catch (error) {
        setCaptchaError(intl.formatMessage(messages.captchaVerificationLabel));
        return;
      }
      setCaptchaError('');
    }

    let newThread;
    try {
      if (editExisting) {
        await updateThread({
          threadId: postId,
          topicId: values.topic,
          type: values.postType,
          title: values.title,
          content: values.comment,
          editReasonCode: values.editReasonCode || undefined,
        });
      } else {
        const cohort = canSelectCohort(values.topic) ? selectedCohort(values.cohort) : undefined;

        newThread = await createThread({
          courseId,
          topicId: values.topic,
          type: values.postType,
          title: values.title,
          content: values.comment,
          following: values.follow,
          anonymous: allowAnonymous ? values.anonymous : undefined,
          anonymousToPeers: allowAnonymousToPeers ? values.anonymousToPeers : undefined,
          cohort,
          enableInContextSidebar,
          notifyAllLearners: values.notifyAllLearners,
          ...(shouldRequireCaptcha && recaptchaToken ? { recaptchaToken } : {}),
        });
      }
    } catch (error) {
      // Logged by the mutation. Keep the form and the draft, so the user can try again.
      setSubmitError(intl.formatMessage(messages.submitFailed));
      return;
    }

    if (editorRef.current) {
      editorRef.current.plugins.autosave.removeDraft();
    }
    hideEditor(resetForm);

    if (newThread) {
      hidePostEditor();
      const newLocation = discussionsPath(basePath, Routes.COMMENTS.PAGES[enableInContextSidebar ? 'topics' : 'my-posts'], {
        courseId,
        postId: newThread.id,
        topicId: newThread.topicId,
      })(location);
      navigate({ ...newLocation });
    }
  }, [
    allowAnonymous, allowAnonymousToPeers, canSelectCohort, editExisting,
    enableInContextSidebar, hideEditor, postId, selectedCohort, topicId, shouldRequireCaptcha, executeRecaptcha,
    location, basePath,
  ]);

  if (editExisting && !post) {
    if (isPostLoading) {
      return (
        <div className="content-gutter content-gutter-top content-gutter-bottom card p-4 align-items-center">
          <Spinner animation="border" variant="primary" />
        </div>
      );
    }
    if (!isPostLoading) {
      return (
        <EmptyPage
          title={intl.formatMessage(messages.noThreadFound)}
        />
      );
    }
  }

  const validationSchema = Yup.object().shape({
    postType: Yup.mixed()
      .oneOf(['discussion', 'question']),
    topic: Yup.string()
      .required(),
    title: Yup.string()
      .required(intl.formatMessage(messages.titleError)),
    comment: Yup.string()
      .required(intl.formatMessage(messages.commentError)),
    follow: Yup.bool()
      .default(true),
    anonymous: Yup.bool()
      .default(false)
      .nullable(),
    anonymousToPeers: Yup.bool()
      .default(false)
      .nullable(),
    notifyAllLearners: Yup.bool()
      .default(false),
    cohort: Yup.string()
      .nullable()
      .default(null),
    ...editReasonCodeValidation,
  });

  const handleInContextSelectLabel = (section, subsection) => (
    `${section.displayName} / ${subsection.displayName}` || intl.formatMessage(messages.unnamedTopics)
  );

  return (
    <Formik
      enableReinitialize
      initialValues={initialValues}
      validationSchema={validationSchema}
      onSubmit={submitForm}
    >{({
      values,
      errors,
      touched,
      handleSubmit,
      handleBlur,
      handleChange,
      resetForm,
    }) => (
      <Form
        className="content-gutter content-gutter-top content-gutter-bottom card p-4 post-form"
        onSubmit={handleSubmit}
      >
        <h4 className="mb-4 font-style" style={{ lineHeight: '16px' }}>
          {editExisting
            ? intl.formatMessage(messages.editPostHeading)
            : intl.formatMessage(messages.addPostHeading)}
        </h4>
        <Form.RadioSet
          name="postType"
          className="d-flex flex-row flex-wrap"
          value={values.postType}
          onChange={handleChange}
          onBlur={handleBlur}
          aria-label={intl.formatMessage(messages.postTitle)}
        >
          <PostTypeCard
            value="discussion"
            selected={values.postType === 'discussion'}
            type={intl.formatMessage(messages.discussionType)}
            icon={<Post />}
          />
          <PostTypeCard
            value="question"
            selected={values.postType === 'question'}
            type={intl.formatMessage(messages.questionType)}
            icon={<Help />}
          />
        </Form.RadioSet>
        <div className="d-flex flex-row my-4.5 justify-content-between">
          <Form.Group className="w-100 m-0">
            <Form.Control
              className="m-0"
              name="topic"
              as="select"
              value={values.topic}
              onChange={handleChange}
              onBlur={handleBlur}
              aria-describedby="topicAreaInput"
              floatingLabel={intl.formatMessage(messages.topicArea)}
              disabled={enableInContextSidebar}
              data-testid="topic-select"
            >
              {nonCoursewareTopics.map(topic => (
                <option
                  key={topic.id}
                  value={topic.id}
                >{topic.name || intl.formatMessage(messages.unnamedSubTopics)}
                </option>
              ))}
              {enableInContext ? (
                <>
                  {coursewareTopics?.map(section => (
                    section?.children?.map(subsection => (
                      <optgroup
                        label={handleInContextSelectLabel(section, subsection)}
                        key={subsection.id}
                      >
                        {subsection?.children?.map(unit => (
                          <option key={unit.id} value={unit.id}>
                            {unit.name || intl.formatMessage(messages.unnamedSubTopics)}
                          </option>
                        ))}
                      </optgroup>
                    ))
                  ))}
                  {(userIsStaff || userIsGroupTa || userHasModerationPrivileges) && (
                  <optgroup label={intl.formatMessage(messages.archivedTopics)}>
                    {archivedTopics.map(topic => (
                      <option key={topic.id} value={topic.id}>
                        {topic.name || intl.formatMessage(messages.unnamedSubTopics)}
                      </option>
                    ))}
                  </optgroup>
                  )}
                </>
              ) : (
                coursewareTopics.map(categoryObj => (
                  <optgroup
                    label={categoryObj.name || intl.formatMessage(messages.unnamedTopics)}
                    key={categoryObj.id}
                  >
                    {categoryObj.topics.map(subtopic => (
                      <option key={subtopic.id} value={subtopic.id}>
                        {subtopic.name || intl.formatMessage(messages.unnamedSubTopics)}
                      </option>
                    ))}
                  </optgroup>
                ))
              )}
            </Form.Control>
          </Form.Group>
          {canSelectCohort(values.topic) && (
          <Form.Group className="w-100 ml-3 mb-0">
            <Form.Control
              className="m-0"
              name="cohort"
              as="select"
              value={values.cohort}
              onChange={handleChange}
              onBlur={handleBlur}
              aria-describedby="cohortAreaInput"
              floatingLabel={intl.formatMessage(messages.cohortVisibility)}
            >
              <option value="default">{intl.formatMessage(messages.cohortVisibilityAllLearners)}</option>
              {cohorts.map(cohort => (
                <option key={cohort.id} value={cohort.id}>{cohort.name}</option>
              ))}
            </Form.Control>
          </Form.Group>
          )}
        </div>
        <div className="d-flex flex-row mb-4.5 justify-content-between">
          <Form.Group
            className="w-100 m-0"
            isInvalid={isFormikFieldInvalid('title', {
              errors,
              touched,
            })}
          >
            <Form.Control
              className="m-0"
              name="title"
              type="text"
              onChange={handleChange}
              onBlur={handleBlur}
              aria-describedby="titleInput"
              floatingLabel={intl.formatMessage(messages.postTitle)}
              value={values.title}
              data-testid="post-title-input"
            />
            <FormikErrorFeedback name="title" />
          </Form.Group>
          {canDisplayEditReason && (
          <Form.Group
            className="w-100 ml-4 mb-0"
            isInvalid={isFormikFieldInvalid('editReasonCode', {
              errors,
              touched,
            })}
          >
            <Form.Control
              name="editReasonCode"
              className="m-0"
              as="select"
              value={values.editReasonCode}
              onChange={handleChange}
              onBlur={handleBlur}
              aria-describedby="editReasonCodeInput"
              floatingLabel={intl.formatMessage(messages.editReasonCode)}
            >
              <option key="empty" value="">---</option>
              {editReasons.map(({ code, label }) => (
                <option key={code} value={code}>{label}</option>
              ))}
            </Form.Control>
            <FormikErrorFeedback name="editReasonCode" />
          </Form.Group>
          )}
        </div>
        <div className="mb-3">
          <TinyMCEEditor
            onInit={
                /* istanbul ignore next: TinyMCE is mocked so this cannot be easily tested */
                (_, editor) => {
                  editorRef.current = editor;
                }
              }
            id={postEditorId}
            value={values.comment}
            onEditorChange={formikCompatibleHandler(handleChange, 'comment')}
            onBlur={formikCompatibleHandler(handleBlur, 'comment')}
          />
          <PostHelpPanel />
          <FormikErrorFeedback name="comment" />
        </div>
        <PostPreviewPanel htmlNode={values.comment} isPost editExisting={editExisting} />
        <div className="d-flex flex-row mt-n4 w-75 text-primary font-style">
          {!editExisting && (
          <>
            {isNotifyAllLearnersEnabled && (
            <Form.Group>
              <Form.Checkbox
                name="notifyAllLearners"
                id="notify-learners"
                checked={values.notifyAllLearners}
                onChange={handleChange}
                onBlur={handleBlur}
                className="mr-4.5"
              >
                <span>
                  {intl.formatMessage(messages.notifyAllLearners)}
                </span>
              </Form.Checkbox>
            </Form.Group>
            )}
            <Form.Group>
              <Form.Checkbox
                name="follow"
                checked={values.follow}
                onChange={handleChange}
                onBlur={handleBlur}
                className="mr-4.5"
              >
                <span>
                  {intl.formatMessage(messages.followPost)}
                </span>
              </Form.Checkbox>
            </Form.Group>
            {allowAnonymousToPeers && (
            <Form.Group>
              <Form.Checkbox
                name="anonymousToPeers"
                checked={values.anonymousToPeers}
                onChange={handleChange}
                onBlur={handleBlur}
              >
                <span>
                  {intl.formatMessage(messages.anonymousToPeersPost)}
                </span>
              </Form.Checkbox>
            </Form.Group>
            )}
          </>
          )}
        </div>
        { shouldRequireCaptcha && captchaError && (
        <div className="mb-3 pgn__form-text-invalid pgn__form-text">
          {captchaError}
        </div>
        )}
        { submitError && (
        <div className="mb-3 pgn__form-text-invalid pgn__form-text">
          {submitError}
        </div>
        )}
        <div className="d-flex justify-content-end">
          <Button
            variant="outline-primary"
            onClick={() => {
              hidePostEditor();
              hideEditor(resetForm);
            }}
          >
            {intl.formatMessage(messages.cancel)}
          </Button>
          <StatefulButton
            labels={{
              default: intl.formatMessage(messages.submit),
              pending: intl.formatMessage(messages.submitting),
            }}
            state={submitting ? 'pending' : 'default'}
            className="ml-2"
            variant="primary"
            onClick={handleSubmit}
          />
        </div>
      </Form>
    )}
    </Formik>
  );
};

PostEditor.propTypes = {
  editExisting: PropTypes.bool,
  openRestrictionDialogue: PropTypes.func.isRequired,
};

PostEditor.defaultProps = {
  editExisting: false,
};

export default React.memo(withPostingRestrictions(PostEditor));
