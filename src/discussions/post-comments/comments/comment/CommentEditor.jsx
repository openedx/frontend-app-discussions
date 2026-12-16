import React, {
  useCallback, useContext, useEffect, useRef, useState,
} from 'react';
import PropTypes from 'prop-types';

import { Button, Form, StatefulButton } from '@openedx/paragon';
import { Formik } from 'formik';
import { useGoogleReCaptcha } from 'react-google-recaptcha-v3';
import * as Yup from 'yup';

import { SiteContext, useIntl } from '@openedx/frontend-base';

import { TinyMCEEditor } from '@src/components';
import FormikErrorFeedback from '@src/components/FormikErrorFeedback';
import PostPreviewPanel from '@src/components/PostPreviewPanel';
import DiscussionContext from '@src/discussions/common/context';
import withPostingRestrictions from '@src/discussions/common/withPostingRestrictions';
import { useContentCreationRateLimited, useCourseConfig, useIsUserLearner } from '@src/discussions/data/apiHooks';
import { extractContent, formikCompatibleHandler, isFormikFieldInvalid } from '@src/discussions/utils';
import { useAddComment, useEditComment } from '@src/discussions/post-comments/data/apiHooks';
import { useDraftsContext } from '@src/discussions/post-comments/data/DraftsContext';
import { useDraftContent } from '@src/discussions/post-comments/data/hooks';
import messages from '@src/discussions/post-comments/messages';

const CommentEditor = ({
  comment,
  edit,
  formClasses,
  onCloseEditor,
  openRestrictionDialogue,
}) => {
  const {
    id, threadId, parentId, rawBody, author, lastEdit,
  } = comment;
  const intl = useIntl();
  const editorRef = useRef(null);
  const formRef = useRef(null);
  const { executeRecaptcha } = useGoogleReCaptcha();
  const { authenticatedUser } = useContext(SiteContext);
  const { enableInContextSidebar } = useContext(DiscussionContext);
  const {
    hasModerationPrivileges: userHasModerationPrivileges,
    isGroupTa: userIsGroupTa,
    isUserAdmin: userIsStaff,
    editReasons,
    captchaSettings,
  } = useCourseConfig();
  const { mutateAsync: addComment, isPending: isAdding } = useAddComment();
  const { mutateAsync: editComment, isPending: isUpdating } = useEditComment();
  const submitting = isAdding || isUpdating;
  const [editorContent, setEditorContent] = useState();
  const { addDraftContent, getDraftContent, removeDraftContent } = useDraftContent();
  const { setDraftComments, setDraftResponses } = useDraftsContext();
  const isUserLearner = useIsUserLearner();
  const contentCreationRateLimited = useContentCreationRateLimited();
  const [captchaError, setCaptchaError] = useState('');
  const [submitError, setSubmitError] = useState('');

  const shouldRequireCaptcha = !id && captchaSettings.enabled && isUserLearner;

  const canDisplayEditReason = (edit
    && (userHasModerationPrivileges || userIsGroupTa || userIsStaff)
    && author !== authenticatedUser.username
  );

  const editReasonCodeValidation = canDisplayEditReason && {
    editReasonCode: Yup.string().required(intl.formatMessage(messages.editReasonCodeError)),
  };

  const validationSchema = Yup.object().shape({
    comment: Yup.string()
      .required(),
    ...editReasonCodeValidation,
  });

  const initialValues = {
    comment: editorContent,
    editReasonCode: lastEdit?.reasonCode || (userIsStaff && canDisplayEditReason ? 'violates-guidelines' : undefined),
  };

  useEffect(() => {
    if (contentCreationRateLimited && !id) {
      openRestrictionDialogue();
    }
  }, [contentCreationRateLimited, id]);

  const handleCloseEditor = useCallback((resetForm) => {
    resetForm({ values: initialValues });
  }, [initialValues]);

  const deleteEditorContent = useCallback(() => {
    const { updatedResponses, updatedComments } = removeDraftContent(parentId, id, threadId);
    if (parentId) {
      setDraftComments(updatedComments);
    } else {
      setDraftResponses(updatedResponses);
    }
  }, [parentId, id, threadId, setDraftComments, setDraftResponses]);

  const saveUpdatedComment = useCallback(async (values, { resetForm }) => {
    let recaptchaToken;
    setSubmitError('');
    try {
      if (id) {
        await editComment({
          commentId: id,
          comment: values.comment,
          editReasonCode: values.editReasonCode || undefined,
        });
      } else {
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
        await addComment({
          comment: values.comment,
          threadId,
          parentId,
          enableInContextSidebar,
          recaptchaToken: shouldRequireCaptcha ? recaptchaToken : '',
        });
      }
    } catch (error) {
      // Logged by the mutation (and a 429 opens the rate-limit dialog). Keep the form and the
      // draft, so the user can try again.
      setSubmitError(intl.formatMessage(messages.submitFailed));
      return;
    }
    /* istanbul ignore if: TinyMCE is mocked so this cannot be easily tested */
    if (editorRef.current) {
      editorRef.current.plugins.autosave.removeDraft();
    }
    handleCloseEditor(resetForm);
    deleteEditorContent();
    onCloseEditor();
  }, [
    id, threadId, parentId, enableInContextSidebar, handleCloseEditor, shouldRequireCaptcha, executeRecaptcha,
    onCloseEditor,
  ]);
  // The editorId is used to autosave contents to localstorage. This format means that the autosave is scoped to
  // the current comment id, or the current comment parent or the curren thread.
  const editorId = `comment-editor-${id || parentId || threadId}`;

  useEffect(() => {
    if (formRef.current) {
      formRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [formRef]);

  useEffect(() => {
    const draftHtml = getDraftContent(parentId, threadId, id) || rawBody;
    setEditorContent(draftHtml);
  }, [parentId, threadId, id]);

  const saveDraftContent = async (content) => {
    const draftDataContent = extractContent(content);

    const { updatedResponses, updatedComments } = addDraftContent(
      draftDataContent,
      parentId,
      id,
      threadId,
    );
    if (parentId) {
      setDraftComments(updatedComments);
    } else {
      setDraftResponses(updatedResponses);
    }
  };

  return (
    <Formik
      initialValues={initialValues}
      validationSchema={validationSchema}
      onSubmit={saveUpdatedComment}
      enableReinitialize
    >
      {({
        values,
        errors,
        touched,
        handleSubmit,
        handleBlur,
        handleChange,
        resetForm,
      }) => (
        <Form onSubmit={handleSubmit} className={formClasses} ref={formRef}>
          {canDisplayEditReason && (
            <Form.Group
              isInvalid={isFormikFieldInvalid('editReasonCode', {
                errors,
                touched,
              })}
            >
              <Form.Control
                name="editReasonCode"
                className="mt-2 mr-0"
                as="select"
                value={values.editReasonCode}
                onChange={handleChange}
                onBlur={handleBlur}
                aria-describedby="editReasonCodeInput"
                floatingLabel={intl.formatMessage(messages.editReasonCode)}
              >
                <option key="empty" value="">---</option>
                {editReasons.map(({
                  code,
                  label,
                }) => (
                  <option key={code} value={code}>{label}</option>
                ))}
              </Form.Control>
              <FormikErrorFeedback name="editReasonCode" />
            </Form.Group>
          )}
          <TinyMCEEditor
            onInit={
              /* istanbul ignore next: TinyMCE is mocked so this cannot be easily tested */
              (_, editor) => {
                editorRef.current = editor;
              }
            }
            id={editorId}
            value={values.comment}
            onEditorChange={formikCompatibleHandler(handleChange, 'comment')}
            onBlur={(content) => {
              formikCompatibleHandler(handleChange, 'comment');
              saveDraftContent(content);
            }}
          />
          {isFormikFieldInvalid('comment', {
            errors,
            touched,
          })
            && (
              <Form.Control.Feedback type="invalid" hasIcon={false}>
                {intl.formatMessage(messages.commentError)}
              </Form.Control.Feedback>
            )}
          <PostPreviewPanel htmlNode={values.comment} />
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
          <div className="d-flex py-2 justify-content-end">
            <Button
              variant="outline-primary"
              onClick={() => {
                onCloseEditor();
                handleCloseEditor(resetForm);
              }}
            >
              {intl.formatMessage(messages.cancel)}
            </Button>
            <StatefulButton
              state={submitting ? 'pending' : null}
              labels={{
                default: intl.formatMessage(messages.submit),
                pending: intl.formatMessage(messages.submitting),
              }}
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

CommentEditor.propTypes = {
  comment: PropTypes.shape({
    author: PropTypes.string,
    id: PropTypes.string,
    lastEdit: PropTypes.shape({
      reasonCode: PropTypes.shape({}),
    }),
    parentId: PropTypes.string,
    rawBody: PropTypes.string,
    threadId: PropTypes.string.isRequired,
  }),
  edit: PropTypes.bool,
  formClasses: PropTypes.string,
  onCloseEditor: PropTypes.func.isRequired,
  openRestrictionDialogue: PropTypes.func.isRequired,
};

CommentEditor.defaultProps = {
  edit: true,
  comment: {
    author: null,
    id: null,
    lastEdit: null,
    parentId: null,
    rawBody: '',
  },
  formClasses: '',
};

export default React.memo(withPostingRestrictions(CommentEditor));
