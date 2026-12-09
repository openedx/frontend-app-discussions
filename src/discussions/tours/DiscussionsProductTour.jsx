import React from 'react';

import { ProductTour } from '@openedx/paragon';
import isEmpty from 'lodash/isEmpty';

import { useTourConfiguration } from '@src/discussions/data/hooks';
import { useDiscussionToursQuery } from './data/apiHooks';

const DiscussionsProductTour = () => {
  // The single fetching owner of the tours query.  It refetches each time it mounts, cached or not: the cache outlives
  // a visit to the app, and a tour may have been dismissed since.
  useDiscussionToursQuery({ refetchOnMount: 'always' });
  const config = useTourConfiguration();

  return (
    !isEmpty(config) && (
      <ProductTour
        tours={config}
      />
    )
  );
};

export default DiscussionsProductTour;
