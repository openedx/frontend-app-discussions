import React, { lazy, Suspense } from 'react';

import { GoogleReCaptchaProvider } from 'react-google-recaptcha-v3';
import { Route, Routes } from 'react-router-dom';

import Spinner from '../../components/Spinner';
import { Routes as ROUTES } from '../../data/constants';
import { useCourseConfig } from '../data/apiHooks';
import { usePostsContext } from '../posts/data/PostsContext';

const PostEditor = lazy(() => import('../posts/post-editor/PostEditor'));
const PostCommentsView = lazy(() => import('../post-comments/PostCommentsView'));

const DiscussionContent = () => {
  const { postEditorVisible } = usePostsContext();
  const { captchaSettings } = useCourseConfig();

  return (
    <GoogleReCaptchaProvider
      reCaptchaKey={captchaSettings.siteKey}
      useEnterprise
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
