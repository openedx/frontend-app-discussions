// Discussions' public surface. Everything exported here is part of the app's contract (frontend-base ADR 0018):
// removing or changing a name is a breaking change.
export { default as discussionsApp } from './app';
export { default as discussionsRoutes } from './routes';
