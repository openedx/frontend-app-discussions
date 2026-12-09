import { createRef, type ReactNode } from 'react';

import {
  act, fireEvent, render, renderHook, screen,
} from '@testing-library/react';
import * as ReactRouterDom from 'react-router-dom';
import {
  createPath, MemoryRouter, Route as RouterRoute, Routes as RouterRoutes, type To, useLocation as useRouterLocation,
} from 'react-router-dom';

import {
  EmbeddedRouter, generatePath, Link, matchPath, Navigate, NavLink, Route, Routes,
  useBasePath, useHref, useLocation, useMatch, useNavigate, useParams,
} from './index';

const courseId = 'course-v1:edX+DemoX+Demo_Course';
const initialPath = `/${courseId}/category/unit-1`;

// Shows the router's own location, which the embedded router must never change.
const RouterLocation = () => <div data-testid="router-location">{createPath(useRouterLocation())}</div>;

// Shows the location the routing module gives the app.
const AppLocation = () => <div data-testid="app-location">{createPath(useLocation())}</div>;

const routerLocation = () => screen.getByTestId('router-location').textContent;
const appLocation = () => screen.getByTestId('app-location').textContent;

// The full app: a memory router, with the app mounted under `/discussions`.
const renderFull = (ui: ReactNode, path = `/discussions${initialPath}`) => render(
  <MemoryRouter initialEntries={[path]}>
    <RouterRoutes>
      <RouterRoute
        path="discussions/*"
        element={(
          <>
            <RouterLocation />
            {ui}
          </>
        )}
      />
    </RouterRoutes>
  </MemoryRouter>,
);

// Where whoever embeds the app says a place has its page.
const toHref = (path: string) => `https://forum.example.com${path}`;

// The sidebar: an embedded router inside a page whose router is somewhere else entirely.
const renderEmbedded = (ui: ReactNode, path = initialPath) => render(
  <MemoryRouter initialEntries={['/learning/course/some-course/some-sequence/some-unit']}>
    <RouterLocation />
    <EmbeddedRouter initialPath={path} toHref={toHref}>
      {ui}
    </EmbeddedRouter>
  </MemoryRouter>,
);

const click = (element: Element, options = {}) => act(() => {
  fireEvent.click(element, options);
});

describe('the passed-through exports', () => {
  it('are react-router\'s own', () => {
    expect(Route).toBe(ReactRouterDom.Route);
    expect(useParams).toBe(ReactRouterDom.useParams);
    expect(useHref).toBe(ReactRouterDom.useHref);
    expect(generatePath).toBe(ReactRouterDom.generatePath);
    expect(matchPath).toBe(ReactRouterDom.matchPath);
  });
});

describe('useParams', () => {
  const Params = () => <div data-testid="params">{JSON.stringify(useParams())}</div>;

  it('gives nothing of the page\'s route outside an embedded Routes', () => {
    render(
      <MemoryRouter initialEntries={['/learning/course/some-course/some-sequence/some-unit']}>
        <RouterRoutes>
          <RouterRoute
            path="/learning/course/:courseId/:sequenceId/:unitId"
            element={<EmbeddedRouter initialPath={initialPath} toHref={toHref}><Params /></EmbeddedRouter>}
          />
        </RouterRoutes>
      </MemoryRouter>,
    );
    expect(JSON.parse(screen.getByTestId('params').textContent ?? '')).toEqual({});
  });
});

describe('EmbeddedRouter', () => {
  const Navigator = ({ to }: { to: To }) => {
    const navigate = useNavigate();
    return <button type="button" onClick={() => navigate(to)}>go</button>;
  };

  it('starts at its initial place, which the page\'s router never sees', () => {
    renderEmbedded(<AppLocation />);
    expect(appLocation()).toBe(initialPath);
    expect(routerLocation()).toBe('/learning/course/some-course/some-sequence/some-unit');
  });

  it.each([
    ['a string', `/${courseId}/posts/thread-1?sort=new#top`, `/${courseId}/posts/thread-1?sort=new#top`],
    ['an object', { pathname: `/${courseId}/my-posts`, search: '?a=1' }, `/${courseId}/my-posts?a=1`],
    ['a relative path', 'posts/thread-1', `${initialPath}/posts/thread-1`],
    ['a path up', '..', `/${courseId}/category`],
  ])('navigates by %s', async (_name, to, expected) => {
    renderEmbedded(<><AppLocation /><Navigator to={to} /></>);
    await click(screen.getByRole('button', { name: 'go' }));
    expect(appLocation()).toBe(expected);
    expect(routerLocation()).toBe('/learning/course/some-course/some-sequence/some-unit');
  });

  it('does nothing with a number, and says so in development', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const Back = () => {
      const navigate = useNavigate();
      return <button type="button" onClick={() => navigate(-1)}>back</button>;
    };
    renderEmbedded(<><AppLocation /><Back /></>);
    await click(screen.getByRole('button', { name: 'back' }));
    expect(appLocation()).toBe(initialPath);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('no history'));
    warn.mockRestore();
  });

  it('keeps the same location object until the place changes, and a stable navigate', async () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <MemoryRouter>
        <EmbeddedRouter initialPath={initialPath} toHref={toHref}>{children}</EmbeddedRouter>
      </MemoryRouter>
    );
    const { result, rerender } = renderHook(() => ({ location: useLocation(), navigate: useNavigate() }), { wrapper });
    const first = result.current;
    expect(first.location).toEqual({
      pathname: initialPath, search: '', hash: '', state: null, key: '0',
    });

    rerender();
    expect(result.current.location).toBe(first.location);

    act(() => result.current.navigate(initialPath));
    expect(result.current.location).toBe(first.location);

    act(() => result.current.navigate(`/${courseId}/posts`));
    expect(result.current.location).not.toBe(first.location);
    expect(result.current.location.pathname).toBe(`/${courseId}/posts`);
    expect(result.current.location.key).toBe('1');
    expect(result.current.navigate).toBe(first.navigate);
  });
});

describe('useLocation and useNavigate', () => {
  it('are react-router\'s in the full app', async () => {
    const Navigator = () => {
      const navigate = useNavigate();
      return <button type="button" onClick={() => navigate(`/discussions/${courseId}/posts`)}>go</button>;
    };
    renderFull(<><AppLocation /><Navigator /></>);
    expect(appLocation()).toBe(`/discussions${initialPath}`);

    await click(screen.getByRole('button', { name: 'go' }));
    expect(routerLocation()).toBe(`/discussions/${courseId}/posts`);
    expect(appLocation()).toBe(`/discussions/${courseId}/posts`);
  });
});

describe('Link', () => {
  it('is react-router\'s in the full app', async () => {
    renderFull(<Link to={`/discussions/${courseId}/posts`}>posts</Link>);
    const link = screen.getByRole('link', { name: 'posts' });
    expect(link).toHaveAttribute('href', `/discussions/${courseId}/posts`);

    await click(link);
    expect(routerLocation()).toBe(`/discussions/${courseId}/posts`);
  });

  describe('in the embedded router', () => {
    const to = `/${courseId}/posts/thread-1`;

    it('has the href the embedded router\'s `toHref` gives its place', () => {
      renderEmbedded(<Link to={to}>post</Link>);
      expect(screen.getByRole('link', { name: 'post' }))
        .toHaveAttribute('href', `https://forum.example.com${to}`);
    });

    it('resolves a relative path against the current place', () => {
      renderEmbedded(<Link to="posts/thread-1">post</Link>);
      expect(screen.getByRole('link', { name: 'post' }))
        .toHaveAttribute('href', `https://forum.example.com${initialPath}/posts/thread-1`);
    });

    it('moves the embedded router on a plain left click, after the caller\'s onClick', async () => {
      const onClick = jest.fn();
      renderEmbedded(<><AppLocation /><Link to={to} onClick={onClick}>post</Link></>);
      await click(screen.getByRole('link', { name: 'post' }));
      expect(onClick).toHaveBeenCalledTimes(1);
      expect(appLocation()).toBe(to);
      expect(routerLocation()).toBe('/learning/course/some-course/some-sequence/some-unit');
    });

    it.each([
      ['with a modifier key', {}, { ctrlKey: true }],
      ['with another button', {}, { button: 1 }],
      ['to another target', { target: '_blank' }, {}],
      ['when the caller prevents it', { onClick: (event: { preventDefault: () => void }) => event.preventDefault() }, {}],
    ])('leaves a click %s to the browser', async (_name, props, options) => {
      // Sees whether the link let the click through, and then stops it: jsdom does not navigate.
      let preventedByLink: boolean | undefined;
      const stop = (event: Event) => {
        preventedByLink = event.defaultPrevented;
        event.preventDefault();
      };
      window.addEventListener('click', stop);
      renderEmbedded(<><AppLocation /><Link to={to} {...props}>post</Link></>);
      fireEvent.click(screen.getByRole('link', { name: 'post' }), options);
      window.removeEventListener('click', stop);

      expect(appLocation()).toBe(initialPath);
      expect(preventedByLink).toBe('onClick' in props);
    });

    it('forwards its ref and other props', () => {
      const ref = createRef<HTMLAnchorElement>();
      renderEmbedded(<Link to={to} ref={ref} className="a-link" role="option" aria-current="page">post</Link>);
      const link = screen.getByRole('option');
      expect(ref.current).toBe(link);
      expect(link).toHaveClass('a-link');
      expect(link).toHaveAttribute('aria-current', 'page');
    });

    it('keeps react-router\'s own props off the DOM', () => {
      const error = jest.spyOn(console, 'error').mockImplementation(() => {});
      const routerProps = {
        state: { from: 'here' },
        replace: true,
        preventScrollReset: true,
        relative: 'path',
        viewTransition: true,
        unstable_viewTransition: true,
      } as const;
      renderEmbedded(<Link to={to} {...routerProps}>post</Link>);
      const link = screen.getByRole('link', { name: 'post' });
      // The attributes React would have set, by their names in any case.
      const names = Array.from(link.attributes, ({ name }) => name.toLowerCase());
      expect(names.sort()).toEqual(['href']);
      expect(error).not.toHaveBeenCalled();
      error.mockRestore();
    });

    it('leaves the click to the browser with reloadDocument', async () => {
      let preventedByLink: boolean | undefined;
      const stop = (event: Event) => {
        preventedByLink = event.defaultPrevented;
        event.preventDefault();
      };
      window.addEventListener('click', stop);
      renderEmbedded(<><AppLocation /><Link to={to} reloadDocument>post</Link></>);
      const link = screen.getByRole('link', { name: 'post' });
      fireEvent.click(link);
      window.removeEventListener('click', stop);

      expect(link).not.toHaveAttribute('reloaddocument');
      expect(preventedByLink).toBe(false);
      expect(appLocation()).toBe(initialPath);
    });
  });
});

describe('NavLink', () => {
  it('is react-router\'s in the full app', async () => {
    renderFull(<NavLink to={`/discussions/${courseId}/posts`}>posts</NavLink>);
    const link = screen.getByRole('link', { name: 'posts' });
    expect(link).toHaveAttribute('href', `/discussions/${courseId}/posts`);
    expect(link).not.toHaveClass('active');

    await click(link);
    expect(routerLocation()).toBe(`/discussions/${courseId}/posts`);
    expect(link).toHaveClass('active');
  });

  describe('in the embedded router', () => {
    const category = `/${courseId}/category`;

    it('is active at its place and below it, unless `end` says otherwise', () => {
      renderEmbedded(
        <>
          <NavLink to={initialPath}>here</NavLink>
          <NavLink to={category}>above</NavLink>
          <NavLink to={category} end>above, to the end</NavLink>
          <NavLink to={`/${courseId}/posts`}>elsewhere</NavLink>
        </>,
      );
      const link = (name: string) => screen.getByRole('link', { name });

      expect(link('here')).toHaveClass('active');
      expect(link('here')).toHaveAttribute('aria-current', 'page');
      expect(link('above')).toHaveClass('active');
      expect(link('above, to the end')).not.toHaveClass('active');
      expect(link('above, to the end')).not.toHaveAttribute('aria-current');
      expect(link('elsewhere')).not.toHaveClass('active');
      expect(link('elsewhere')).not.toHaveAttribute('aria-current');
    });

    it('moves the embedded router, and follows it', async () => {
      const to = `/${courseId}/posts`;
      renderEmbedded(<><AppLocation /><NavLink to={to} className="nav">posts</NavLink></>);
      const link = screen.getByRole('link', { name: 'posts' });
      expect(link).toHaveAttribute('href', `https://forum.example.com${to}`);
      expect(link).toHaveAttribute('class', 'nav');

      await click(link);
      expect(appLocation()).toBe(to);
      expect(routerLocation()).toBe('/learning/course/some-course/some-sequence/some-unit');
      expect(link).toHaveAttribute('class', 'nav active');
      expect(link).toHaveAttribute('aria-current', 'page');
    });

    it('takes className, style and children as functions of whether it is active', () => {
      const navLink = (to: string, name: string) => (
        <NavLink
          to={to}
          className={({ isActive }) => (isActive ? 'on' : 'off')}
          style={({ isActive }) => ({ fontWeight: isActive ? 'bold' : 'normal' })}
          aria-current="location"
        >
          {({ isActive, isPending, isTransitioning }) => `${name} ${isActive} ${isPending} ${isTransitioning}`}
        </NavLink>
      );
      renderEmbedded(<>{navLink(initialPath, 'here')}{navLink(`/${courseId}/posts`, 'elsewhere')}</>);

      const here = screen.getByRole('link', { name: 'here true false false' });
      expect(here).toHaveAttribute('class', 'on');
      expect(here).toHaveStyle({ fontWeight: 'bold' });
      expect(here).toHaveAttribute('aria-current', 'location');

      const elsewhere = screen.getByRole('link', { name: 'elsewhere false false false' });
      expect(elsewhere).toHaveAttribute('class', 'off');
      expect(elsewhere).toHaveStyle({ fontWeight: 'normal' });
      expect(elsewhere).not.toHaveAttribute('aria-current');
    });

    it('forwards its ref', () => {
      const ref = createRef<HTMLAnchorElement>();
      renderEmbedded(<NavLink to={initialPath} ref={ref}>here</NavLink>);
      expect(ref.current).toBe(screen.getByRole('link', { name: 'here' }));
    });
  });
});

describe('Navigate', () => {
  it('is react-router\'s in the full app', () => {
    renderFull(<Navigate to={`/discussions/${courseId}/posts`} replace />);
    expect(routerLocation()).toBe(`/discussions/${courseId}/posts`);
  });

  it.each([
    ['a string', `/${courseId}/posts`],
    ['an object', { pathname: `/${courseId}/posts` }],
  ])('moves the embedded router, to %s', (_name, to) => {
    renderEmbedded(<><AppLocation /><Navigate to={to} replace /></>);
    expect(appLocation()).toBe(`/${courseId}/posts`);
    expect(routerLocation()).toBe('/learning/course/some-course/some-sequence/some-unit');
  });
});

describe('Routes', () => {
  const Params = () => <div data-testid="params">{JSON.stringify(useParams())}</div>;
  const routes = (
    <>
      <Route path="/:courseId/posts/:postId?" element={<Params />} />
      <Route path="/:courseId/category/:category" element={<Params />} />
    </>
  );

  it('is react-router\'s in the full app, under the mount path', () => {
    renderFull(<Routes>{routes}</Routes>);
    expect(JSON.parse(screen.getByTestId('params').textContent ?? '')).toEqual({
      '*': `${courseId}/category/unit-1`, courseId, category: 'unit-1',
    });
  });

  it('matches its children against the embedded router\'s place, with their params', async () => {
    const Navigator = () => {
      const navigate = useNavigate();
      return <button type="button" onClick={() => navigate(`/${courseId}/posts/thread-1`)}>go</button>;
    };
    renderEmbedded(<><Routes>{routes}</Routes><Navigator /></>);
    expect(JSON.parse(screen.getByTestId('params').textContent ?? '')).toEqual({ courseId, category: 'unit-1' });

    await click(screen.getByRole('button', { name: 'go' }));
    expect(JSON.parse(screen.getByTestId('params').textContent ?? '')).toEqual({ courseId, postId: 'thread-1' });
  });

  it('renders nothing when nothing matches', () => {
    const { container } = renderEmbedded(<Routes>{routes}</Routes>, `/${courseId}/learners`);
    expect(container.querySelector('[data-testid="params"]')).toBeNull();
  });
});

describe('useMatch', () => {
  const Match = ({ pattern }: { pattern: string }) => (
    <div data-testid="match">{JSON.stringify(useMatch(pattern)?.params ?? null)}</div>
  );

  it('is react-router\'s in the full app', () => {
    renderFull(<Match pattern="/discussions/:courseId/category/:category" />);
    expect(JSON.parse(screen.getByTestId('match').textContent ?? '')).toEqual({ courseId, category: 'unit-1' });
  });

  it('matches the embedded router\'s place', () => {
    renderEmbedded(<><Match pattern="/:courseId/category/:category" /></>);
    expect(JSON.parse(screen.getByTestId('match').textContent ?? '')).toEqual({ courseId, category: 'unit-1' });
  });

  it('gives null when the embedded router\'s place does not match', () => {
    renderEmbedded(<Match pattern="/:courseId/posts" />);
    expect(screen.getByTestId('match').textContent).toBe('null');
  });
});

describe('useBasePath', () => {
  const BasePath = () => <div data-testid="base-path">{useBasePath()}</div>;

  it('is the path of the route that renders the caller in the full app', () => {
    renderFull(<BasePath />);
    expect(screen.getByTestId('base-path').textContent).toBe('/discussions');
  });

  it('is empty in the embedded router', () => {
    renderEmbedded(<BasePath />);
    expect(screen.getByTestId('base-path').textContent).toBe('');
  });
});
