import { getAuthenticatedHttpClient, runPageRules } from '@openedx/frontend-base';
import { screen, waitFor } from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';

import { renderRoutes } from './tests/render';
import routes from './routes';

const courseId = 'course-v1:edX+DemoX+Demo_Course';

describe('Main', () => {
  let axiosMock: MockAdapter;

  beforeEach(() => {
    document.title = '';
    // No backend: every request fails, which is enough for the page frame to render.
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    axiosMock.onAny().reply(404);
  });

  afterEach(() => {
    axiosMock.restore();
  });

  it('sets the document title from the page-title message and site name', async () => {
    renderRoutes(routes, `/discussions/${courseId}/posts`);
    await waitFor(() => {
      expect(document.title).toBe('Discussions | localhost');
    });
  });

  it.each([
    ['main app', `/discussions/${courseId}/posts`],
    ['sidebar', `/discussions/sidebar/${courseId}/posts`],
  ])('renders one <main> landmark in the %s', async (_name, path) => {
    renderRoutes(routes, path);
    expect(await screen.findByRole('main')).toBeInTheDocument();
    expect(runPageRules(document)).toEqual([]);
  });

  it.each([
    ['main app', `/discussions/${courseId}/posts`],
    ['sidebar', `/discussions/sidebar/${courseId}/posts`],
  ])('wraps the %s in the root element the stylesheet is scoped to', async (_name, path) => {
    renderRoutes(routes, path);
    const main = await screen.findByRole('main');
    const roots = document.querySelectorAll('.discussions-app');
    expect(roots).toHaveLength(1);
    expect(roots[0].tagName).toBe('DIV');
    expect(roots[0].className).toBe('discussions-app small');
    expect(roots[0]).toContainElement(main);
  });
});
