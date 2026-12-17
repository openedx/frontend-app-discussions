import React, { useState } from 'react';

import { Button, Spinner } from '@openedx/paragon';

import { useIntl } from '@openedx/frontend-base';

import { Confirmation } from '@src/discussions/common';
import { useDeletedContent, useRestoreContent } from './data/apiHooks';
import DeletedContentCard from './DeletedContentCard';
import messages from './messages';

/**
 * A learner's deleted posts, responses and comments, which moderators can restore.
 * The fetching owner of `useDeletedContent()`.
 */
const DeletedContentList = () => {
  const intl = useIntl();
  const {
    items, isPending, isSuccess, isFetchingNextPage, hasNextPage, fetchNextPage,
  } = useDeletedContent();
  const { mutate: restore, isPending: isRestoring } = useRestoreContent();
  const [itemToRestore, setItemToRestore] = useState(null);
  const [failedItemId, setFailedItemId] = useState(null);
  const isLoading = isPending || isFetchingNextPage;

  // Posts and comments are numbered separately, so an id alone can be ambiguous.
  const getKey = ({ contentType, id }) => `${contentType}-${id}`;

  const handleRestore = () => {
    setFailedItemId(null);
    restore(itemToRestore, {
      onError: () => setFailedItemId(getKey(itemToRestore)),
      onSettled: () => setItemToRestore(null),
    });
  };

  return (
    <div className="list-group list-group-flush" data-testid="deleted-content">
      {items.map(item => (
        <DeletedContentCard
          key={getKey(item)}
          item={item}
          hasRestoreFailed={failedItemId === getKey(item)}
          onRestore={setItemToRestore}
        />
      ))}
      {isSuccess && items.length === 0 && (
        <p className="text-center text-gray-700 p-4 mb-0">{intl.formatMessage(messages.noDeletedContent)}</p>
      )}
      {isLoading && (
        <div className="d-flex justify-content-center p-4">
          <Spinner animation="border" variant="primary" size="lg" />
        </div>
      )}
      {!isLoading && hasNextPage && (
        <Button onClick={() => fetchNextPage()} variant="primary" size="md">
          {intl.formatMessage(messages.loadMore)}
        </Button>
      )}
      {itemToRestore && (
        <Confirmation
          isOpen
          title={intl.formatMessage(messages.restoreTitle, { contentType: itemToRestore.contentType })}
          description={intl.formatMessage(messages.restoreDescription, { contentType: itemToRestore.contentType })}
          onClose={() => setItemToRestore(null)}
          confirmAction={handleRestore}
          closeButtonVariant="tertiary"
          confirmButtonText={intl.formatMessage(messages.restore)}
          isConfirmButtonPending={isRestoring}
        />
      )}
    </div>
  );
};

export default DeletedContentList;
