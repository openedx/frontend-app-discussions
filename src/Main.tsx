import { CurrentAppProvider, getSiteConfig, useIntl } from '@openedx/frontend-base';
import { Helmet } from 'react-helmet';
import { Outlet } from 'react-router-dom';

import DiscussionsProviders from './discussions/DiscussionsProviders';
import { appId } from './constants';
import messages from './messages';

import './style.scss';

// The client-state contexts live here, inside the app's route, and not in `App.providers`, which the shell hoists to
// the whole site.  DiscussionsProviders also logs the app's failed queries, through `useQueryErrorLogging()`.
//
// The `discussions-app` element is what `style.scss` scopes its rules to.  `small` is the class the legacy page had on
// its root node, where the app's base font size came from.  The element around it is the container the stylesheet's
// width queries measure, here and in Learning's sidebar (`src/widgets/InContextSidebar/`).
const Main = () => {
  const { formatMessage } = useIntl();
  return (
    <CurrentAppProvider appId={appId}>
      <Helmet>
        <title>
          {formatMessage(messages['discussions.page.title'], {
            siteName: getSiteConfig().siteName,
          })}
        </title>
      </Helmet>
      <DiscussionsProviders>
        <div className="discussions-container">
          <div className="discussions-app small">
            <Outlet />
          </div>
        </div>
      </DiscussionsProviders>
    </CurrentAppProvider>
  );
};

export default Main;
