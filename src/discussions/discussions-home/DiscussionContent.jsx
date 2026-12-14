import React, { lazy, Suspense } from 'react';

import { GoogleReCaptchaProvider } from 'react-google-recaptcha-v3';
import { Route, Routes } from 'react-router-dom';

import Spinner from '@src/components/Spinner';
import { Routes as ROUTES } from '@src/data/constants';
import { useCourseConfig } from '@src/discussions/data/apiHooks';
import { usePostsContext } from '@src/discussions/posts/data/PostsContext';

const PostEditor = lazy(() => import('@src/discussions/posts/post-editor/PostEditor'));
const PostCommentsView = lazy(() => import('@src/discussions/post-comments/PostCommentsView'));

const DiscussionContent = () => {
  const { postEditorVisible } = usePostsContext();
  const { captchaSettings } = useCourseConfig();

  return (
    <GoogleReCaptchaProvider
      reCaptchaKey={captchaSettings.siteKey}
      useEnterprise
      // Load the script from www.recaptcha.net rather than www.google.com,
      // which is blocked in some regions (e.g. mainland China).
      useRecaptchaNet
    >
      <div className="d-flex bg-light-400 flex-column w-75 w-xs-100 w-xl-75 align-items-center overflow-auto">
        <div className="d-flex flex-column w-100">
          <Suspense fallback={(<Spinner />)}>
            <Routes>
              {postEditorVisible ? (
                <Route path={ROUTES.POSTS.NEW_POST} element={<PostEditor />} />
              ) : (
                <>
                  {ROUTES.POSTS.EDIT_POST.map(route => (
                    <Route key={route} path={route} element={<PostEditor editExisting />} />
                  ))}
                  {ROUTES.COMMENTS.PATH.map(route => (
                    <Route key={route} path={route} element={<PostCommentsView />} />
                  ))}
                </>
              )}
            </Routes>
          </Suspense>
        </div>
      </div>
    </GoogleReCaptchaProvider>
  );
};

export default DiscussionContent;
