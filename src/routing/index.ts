/*
 * The routing primitives the app's components use, instead of importing `react-router-dom` themselves. In the full
 * app each one is react-router's own. Under an `EmbeddedRouter` (Learning's sidebar), the ones that read or change
 * the location read and change the embedded router's place instead, so the same components run in both.
 */
export {
  generatePath, matchPath, Route, useHref, useParams,
} from 'react-router-dom';

export {
  Link, Navigate, NavLink, Routes,
} from './components';
export { EmbeddedRouter } from './EmbeddedRouter';
export {
  useBasePath, useLocation, useMatch, useNavigate,
} from './hooks';
