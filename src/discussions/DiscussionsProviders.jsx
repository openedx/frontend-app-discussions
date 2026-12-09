import React from 'react';
import PropTypes from 'prop-types';

import { useQueryErrorLogging } from '@src/data/queryClient';
import { LearnersProvider } from './learners/data/LearnersContext';
import { CommentsProvider } from './post-comments/data/CommentsContext';
import { DraftsProvider } from './post-comments/data/DraftsContext';
import { PostsProvider } from './posts/data/PostsContext';
import { TopicsProvider } from './topics/data/TopicsContext';
import { ToursProvider } from './tours/data/ToursContext';

// Client-state context providers, outermost first. Each one is rendered without props
// and wraps everything after it. Add a provider by appending one line to this list.
const providers = [
  TopicsProvider,
  ToursProvider,
  LearnersProvider,
  PostsProvider,
  CommentsProvider,
  DraftsProvider,
];

const DiscussionsProviders = ({ children }) => {
  useQueryErrorLogging();

  return providers.reduceRight(
    (content, Provider) => <Provider>{content}</Provider>,
    children,
  );
};

DiscussionsProviders.propTypes = {
  children: PropTypes.node.isRequired,
};

export default DiscussionsProviders;
