import {
  useCallback, useLayoutEffect, useRef, useState, type RefObject,
} from 'react';

import { SidebarBase, useSidebar } from '@openedx/frontend-app-learning';
import { CurrentAppProvider, ErrorBoundary, useIntl } from '@openedx/frontend-base';
import { Icon, IconButton } from '@openedx/paragon';
import { Close } from '@openedx/paragon/icons';
import classNames from 'classnames';

import { appId, discussionsSidebarWidgetId } from '@src/constants';
import { DiscussionsHome } from '@src/discussions';
import RootWidthContext from '@src/discussions/common/RootWidthContext';
import { useMainAppUrlBuilder } from '@src/discussions/common/useMainAppUrl';
import DiscussionsProviders from '@src/discussions/DiscussionsProviders';
import actionBarMessages from '@src/discussions/posts/post-actions-bar/messages';
import { EmbeddedRouter } from '@src/routing';
import messages from './messages';
import type { SidebarWidgetProps } from './types';

import '../../style.scss';

// An element's width, from its first layout on (`null` before it), kept up to date as it resizes.
const useElementWidth = (ref: RefObject<HTMLElement>) => {
  const [width, setWidth] = useState<number | null>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) {
      return undefined;
    }
    setWidth(element.getBoundingClientRect().width);
    const observer = new ResizeObserver(([entry]) => {
      setWidth(entry.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  return width;
};

interface SidebarContentProps {
  courseId: string;
  unitId: string;
  onClose: () => void;
}

/*
 * The app, as `Main` renders it in the full app, but with its place held by an `EmbeddedRouter`: Learning's router
 * owns the URL. The app lays itself out for the width of its root, which is the panel's and not the window's.
 */
const SidebarContent = ({ courseId, unitId, onClose }: SidebarContentProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const width = useElementWidth(rootRef);
  // The panel's places have no URLs of their own: a link's `href` is the same place in the main app.
  const toMainAppUrl = useMainAppUrlBuilder();

  return (
    <CurrentAppProvider appId={appId}>
      <DiscussionsProviders>
        <div className="discussions-sidebar-scroll discussions-container">
          <div className="discussions-app small" ref={rootRef}>
            {/*
              * The app mounts once the root is measured (still before paint), so its first render already lays itself
              * out for the panel, and not for the window.
              */}
            {width !== null && (
              <RootWidthContext.Provider value={width}>
                <EmbeddedRouter initialPath={`/${courseId}/category/${unitId}`} toHref={toMainAppUrl}>
                  <DiscussionsHome enableInContextSidebar onClose={onClose} />
                </EmbeddedRouter>
              </RootWidthContext.Provider>
            )}
          </div>
        </div>
      </DiscussionsProviders>
    </CurrentAppProvider>
  );
};

// What the panel shows in place of the app when it crashes: a short message, and a close button, since the app's own
// went with it. `ErrorBoundary` logs the error.
const SidebarError = ({ onClose }: { onClose: () => void }) => {
  const intl = useIntl();
  return (
    <div className="d-flex align-items-start p-4 small text-gray-700">
      <span className="flex-grow-1" role="alert">
        {intl.formatMessage(messages.sidebarError)}
      </span>
      <IconButton
        src={Close}
        iconAs={Icon}
        size="sm"
        onClick={onClose}
        alt={intl.formatMessage(actionBarMessages.close)}
      />
    </div>
  );
};

/*
 * The discussions panel beside the unit: the app, rendered in Learning's page and starting at the unit's posts.
 * Learning renders it only while the widget is available, so it does not check the unit's topic again.
 */
const DiscussionsSidebar = ({ courseId, unitId }: SidebarWidgetProps) => {
  const intl = useIntl();
  const { toggleSidebar, shouldDisplayFullScreen } = useSidebar();
  const handleClose = useCallback(() => toggleSidebar(null), [toggleSidebar]);

  if (!unitId) {
    return null;
  }

  return (
    <SidebarBase
      title={intl.formatMessage(messages.discussionsTitle)}
      ariaLabel={intl.formatMessage(messages.discussionsTitle)}
      sidebarId={discussionsSidebarWidgetId}
      width="45rem"
      showTitleBar={false}
      className={classNames({ 'ml-4': !shouldDisplayFullScreen })}
    >
      <div className="discussions-sidebar-viewport sticky-top vh-100">
        {/*
          * Everything inside starts over on a new unit, as the frame it replaces did. The frame also kept the app's
          * errors to itself: the boundary does that now, so a crash leaves Learning's page up, with a short message in
          * the panel.
          */}
        <ErrorBoundary key={`${courseId} ${unitId}`} fallbackComponent={<SidebarError onClose={handleClose} />}>
          <SidebarContent courseId={courseId} unitId={unitId} onClose={handleClose} />
        </ErrorBoundary>
      </div>
    </SidebarBase>
  );
};

export default DiscussionsSidebar;
