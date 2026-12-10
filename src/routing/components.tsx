import {
  forwardRef, useEffect, type MouseEvent, type ReactNode,
} from 'react';
import {
  createPath,
  createRoutesFromElements,
  Link as RouterLink,
  matchRoutes,
  Navigate as RouterNavigate,
  NavLink as RouterNavLink,
  renderMatches,
  resolvePath,
  Routes as RouterRoutes,
  type Location,
  type LinkProps,
  type NavigateProps,
  type NavLinkProps,
  type RoutesProps,
  type To,
} from 'react-router-dom';

import { useEmbeddedRouter } from './EmbeddedRouter';

const isModifiedEvent = (event: MouseEvent) => event.metaKey || event.altKey || event.ctrlKey || event.shiftKey;

// Older react-router versions spelled `viewTransition` this way.
type EmbeddedLinkProps = LinkProps & { unstable_viewTransition?: boolean };

/*
 * An `<a>` that moves the embedded router on a plain left click. Its `href` is whatever the embedded router's
 * `toHref` makes of the place: a page that works on its own, for opening in a new tab or copying. The props that only mean
 * something to react-router's own `Link` stop here, so they never reach the DOM; with `reloadDocument`, the click is
 * left to the browser, which loads the main app.
 */
const EmbeddedLink = forwardRef<HTMLAnchorElement, EmbeddedLinkProps>(({
  to, onClick, target, reloadDocument,
  // Taken out of `props` only, to keep them off the `<a>`.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  state, replace, preventScrollReset, relative, viewTransition, unstable_viewTransition,
  ...props
}, ref) => {
  const { location, navigate, toHref } = useEmbeddedRouter()!;
  const path = createPath(resolvePath(to, location.pathname));
  const href = toHref(path);

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (!event.defaultPrevented && event.button === 0 && (!target || target === '_self') && !isModifiedEvent(event)) {
      event.preventDefault();
      navigate(path);
    }
  };

  return <a {...props} href={href} target={target} onClick={reloadDocument ? onClick : handleClick} ref={ref} />;
});
EmbeddedLink.displayName = 'EmbeddedLink';

export const Link = forwardRef<HTMLAnchorElement, LinkProps>((props, ref) => {
  const embedded = useEmbeddedRouter();
  return embedded ? <EmbeddedLink {...props} ref={ref} /> : <RouterLink {...props} ref={ref} />;
});
Link.displayName = 'Link';

/*
 * The embedded `Link`, marked when the embedded router's place is at or below it, as react-router's `NavLink` is:
 * the `active` class by default, `aria-current="page"`, and `className`, `style` and `children` as functions of
 * whether it is active. There are no pending navigations or view transitions here.
 */
const EmbeddedNavLink = forwardRef<HTMLAnchorElement, NavLinkProps>(({
  'aria-current': ariaCurrentProp = 'page',
  caseSensitive = false,
  className: classNameProp = '',
  end = false,
  style: styleProp,
  to,
  children,
  ...props
}, ref) => {
  const { location } = useEmbeddedRouter()!;
  let toPathname = resolvePath(to, location.pathname).pathname;
  let locationPathname = location.pathname;
  if (!caseSensitive) {
    toPathname = toPathname.toLowerCase();
    locationPathname = locationPathname.toLowerCase();
  }
  // As react-router does: `to` with a trailing slash looks for a slash at the same spot.
  const endSlashPosition = toPathname !== '/' && toPathname.endsWith('/') ? toPathname.length - 1 : toPathname.length;
  const isActive = locationPathname === toPathname || (
    !end && locationPathname.startsWith(toPathname) && locationPathname.charAt(endSlashPosition) === '/'
  );
  const renderProps = { isActive, isPending: false, isTransitioning: false };

  const className = typeof classNameProp === 'function'
    ? classNameProp(renderProps)
    : [classNameProp, isActive ? 'active' : null].filter(Boolean).join(' ');
  const style = typeof styleProp === 'function' ? styleProp(renderProps) : styleProp;

  return (
    <EmbeddedLink
      {...props}
      to={to}
      ref={ref}
      aria-current={isActive ? ariaCurrentProp : undefined}
      className={className}
      style={style}
    >
      {typeof children === 'function' ? children(renderProps) : children}
    </EmbeddedLink>
  );
});
EmbeddedNavLink.displayName = 'EmbeddedNavLink';

export const NavLink = forwardRef<HTMLAnchorElement, NavLinkProps>((props, ref) => {
  const embedded = useEmbeddedRouter();
  return embedded ? <EmbeddedNavLink {...props} ref={ref} /> : <RouterNavLink {...props} ref={ref} />;
});
NavLink.displayName = 'NavLink';

const EmbeddedNavigate = ({ to }: { to: To }) => {
  const { navigate } = useEmbeddedRouter()!;
  const path = typeof to === 'string' ? to : createPath(to);
  useEffect(() => {
    navigate(path);
  }, [navigate, path]);
  return null;
};

export const Navigate = (props: NavigateProps) => {
  const embedded = useEmbeddedRouter();
  return embedded ? <EmbeddedNavigate to={props.to} /> : <RouterNavigate {...props} />;
};

// What `<Routes>` is made of, against the embedded router's place: so `useParams()` works the same below it.
const EmbeddedRoutes = ({ children, location }: { children?: ReactNode; location: Location }) => (
  renderMatches(matchRoutes(createRoutesFromElements(children), location))
);

export const Routes = ({ children, location }: RoutesProps) => {
  const embedded = useEmbeddedRouter();
  return embedded
    ? <EmbeddedRoutes location={embedded.location}>{children}</EmbeddedRoutes>
    : <RouterRoutes location={location}>{children}</RouterRoutes>;
};
