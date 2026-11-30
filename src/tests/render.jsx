import React from 'react';
import PropTypes from 'prop-types';

import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router-dom';

import { AppProvider } from '@edx/frontend-platform/react';

import DiscussionContext from '../discussions/common/context';
import DiscussionsProviders from '../discussions/DiscussionsProviders';
import { createTestQueryClient } from './queryClient';

/**
 * Build a wrapper component with the app's providers, for `render` or `renderHook`.
 * @param {object} options
 * @param {QueryClient} options.queryClient Required: create one with `createTestQueryClient()`.
 * @param {string|string[]} [options.route] When given, wraps in a `MemoryRouter` starting at it.
 * @param {object} [options.discussionContext] When given, wraps in a `DiscussionContext.Provider`.
 */
export const createWrapper = ({ queryClient, route, discussionContext } = {}) => {
  const Wrapper = ({ children }) => {
    let content = children;
    if (discussionContext) {
      content = (
        <DiscussionContext.Provider value={discussionContext}>
          {content}
        </DiscussionContext.Provider>
      );
    }
    content = <DiscussionsProviders>{content}</DiscussionsProviders>;
    content = <QueryClientProvider client={queryClient}>{content}</QueryClientProvider>;
    if (route) {
      content = (
        <MemoryRouter initialEntries={Array.isArray(route) ? route : [route]}>
          {content}
        </MemoryRouter>
      );
    }
    return (
      <IntlProvider locale="en">
        <AppProvider wrapWithRouter={false}>
          {content}
        </AppProvider>
      </IntlProvider>
    );
  };

  Wrapper.propTypes = {
    children: PropTypes.node.isRequired,
  };

  return Wrapper;
};

/**
 * Render `ui` inside the app's providers.
 * @returns the React Testing Library render result, plus the `queryClient` used.
 */
export const renderWithProviders = (ui, {
  queryClient = createTestQueryClient(),
  route,
  discussionContext,
} = {}) => {
  const result = render(ui, {
    wrapper: createWrapper({ queryClient, route, discussionContext }),
  });
  return { ...result, queryClient };
};
