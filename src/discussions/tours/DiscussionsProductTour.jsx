import React from 'react';

import { ProductTour } from '@openedx/paragon';
import isEmpty from 'lodash/isEmpty';

import { useTourConfiguration } from '../data/hooks';
import { useDiscussionToursQuery } from './data/apiHooks';

const DiscussionsProductTour = () => {
  // The single fetching owner of the tours query.
  useDiscussionToursQuery();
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
