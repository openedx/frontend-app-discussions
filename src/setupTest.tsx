import '@testing-library/jest-dom';

import { addAppConfigs, initializeMockApp, mergeSiteConfig } from '@openedx/frontend-base';

import discussionsApp from './app';

interface MockEditorProps {
  // Called with the value on change, and with the event on blur, as before.
  onBlur: (valueOrEvent: unknown) => void;
  onEditorChange: (value: string) => void;
  value: string;
}

// Merges `site.config.test.tsx` into the site config, configures mock logging, auth and analytics services and the
// real i18n service, and signs in a user.  Suites that need another user call `initializeMockApp` again.
initializeMockApp({
  authenticatedUser: {
    userId: 3,
    username: 'abc123',
    name: 'abc123',
    email: 'abc123@example.com',
    administrator: true,
    roles: [],
  },
});
// The real app over the stub in `site.config.test.tsx`, so its `defaultConfig` and routes are what tests see.
mergeSiteConfig({ apps: [discussionsApp] });
addAppConfigs();

// mock methods which are not implemented in JSDOM:
// https://jestjs.io/docs/manual-mocks#mocking-methods-which-are-not-implemented-in-jsdom
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(), // deprecated
    removeListener: jest.fn(), // deprecated
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
});

window.MathJax = {
  typeset: jest.fn(callback => {
    if (callback) {
      callback();
    }
  }),
  startup: {
    defaultPageReady: jest.fn(() => Promise.resolve()),
  },
};

// Provides a mock editor component that functions like tinyMCE without the overhead
const MockEditor = ({
  onBlur,
  onEditorChange,
  value,
}: MockEditorProps) => (
  <textarea
    data-testid="tinymce-editor"
    value={value}
    onChange={(event) => {
      onEditorChange(event.currentTarget.value);
      onBlur(event.currentTarget.value);
    }}
    onBlur={onBlur}
  />
);
jest.mock('@tinymce/tinymce-react', () => {
  const originalModule = jest.requireActual('@tinymce/tinymce-react');
  return {
    __esModule: true,
    ...originalModule,
    Editor: MockEditor,
  };
});

// The sidebar widget's imports from Learning, as stand-ins: see `src/tests/learning.tsx`.
jest.mock('@openedx/frontend-app-learning', () => jest.requireActual('./tests/learning'));

// Mock ResizeObserver since JSDOM doesn't provider an implementation.
global.ResizeObserver = jest.fn().mockImplementation(() => ({
  observe: jest.fn(),
  unobserve: jest.fn(),
  disconnect: jest.fn(),
}));

jest.setTimeout(1000000);
