import { type ContextType, type ReactElement, type ReactNode } from 'react';

import {
  CurrentAppProvider, getAuthenticatedUser, getSiteConfig, IntlProvider, type RoleRouteObject, SiteContext,
} from '@openedx/frontend-base';
import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, type RenderResult } from '@testing-library/react';
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom';

import { appId } from '@src/constants';
import DiscussionContext from '@src/discussions/common/context';
import DiscussionsProviders from '@src/discussions/DiscussionsProviders';
import { createTestQueryClient } from './queryClient';

type DiscussionContextValue = ContextType<typeof DiscussionContext>;

interface WrapperOptions {
  // Required for `createWrapper`: create one with `createTestQueryClient()`.
  queryClient?: QueryClient;
  // When given, wraps in a `MemoryRouter` starting at it.
  route?: string | string[];
  // When given, wraps in a `DiscussionContext.Provider`.
  discussionContext?: Partial<DiscussionContextValue>;
}

/*
 * What the shell's SiteProvider supplies: the signed-in user (as `initializeMockApp` set it) and the site config.
 * It is read when the wrapper renders, so a suite's own `initializeMockApp` in `beforeEach` is what tests see.
 */
const SiteContextProvider = ({ children }: { children: ReactNode }) => (
  <SiteContext.Provider value={{ authenticatedUser: getAuthenticatedUser(), siteConfig: getSiteConfig(), locale: 'en' }}>
    {children}
  </SiteContext.Provider>
);

/**
 * Build a wrapper component with the app's providers, for `render` or `renderHook`.
 */
export const createWrapper = ({ queryClient, route, discussionContext }: WrapperOptions = {}) => {
  const Wrapper = ({ children }: { children: ReactNode }) => {
    let content = children;
    if (discussionContext) {
      content = (
        <DiscussionContext.Provider value={discussionContext as DiscussionContextValue}>
          {content}
        </DiscussionContext.Provider>
      );
    }
    content = <DiscussionsProviders>{content as ReactElement}</DiscussionsProviders>;
    content = <QueryClientProvider client={queryClient as QueryClient}>{content}</QueryClientProvider>;
    if (route) {
      content = (
        <MemoryRouter initialEntries={Array.isArray(route) ? route : [route]}>
          {content}
        </MemoryRouter>
      );
    }
    return (
      <IntlProvider locale="en">
        <SiteContextProvider>
          <CurrentAppProvider appId={appId}>
            {content}
          </CurrentAppProvider>
        </SiteContextProvider>
      </IntlProvider>
    );
  };

  return Wrapper;
};

/**
 * Render a route array in a memory router at `path`, inside what the shell provides around every app: intl, the site
 * context and a query client.  The app's own providers come from its routes (`Main`).  With a `basename` (the site's,
 * as the shell gives its router), `path` is the full path, basename included.
 * @returns the React Testing Library render result, plus the `router` and the `queryClient` used.
 */
export const renderRoutes = (routes: RoleRouteObject[], path: string, {
  queryClient = createTestQueryClient(),
  basename,
}: { queryClient?: QueryClient; basename?: string } = {}) => {
  const router = createMemoryRouter(routes, { initialEntries: [path], basename });
  const result = render(
    <IntlProvider locale="en">
      <SiteContextProvider>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </SiteContextProvider>
    </IntlProvider>,
  );
  return { ...result, router, queryClient };
};

/**
 * Render `ui` inside the app's providers.
 * @returns the React Testing Library render result, plus the `queryClient` used.
 */
export const renderWithProviders = (ui: ReactElement, {
  queryClient = createTestQueryClient(),
  route,
  discussionContext,
}: WrapperOptions = {}): RenderResult & { queryClient: QueryClient } => {
  const result = render(ui, {
    wrapper: createWrapper({ queryClient, route, discussionContext }),
  });
  return { ...result, queryClient };
};
