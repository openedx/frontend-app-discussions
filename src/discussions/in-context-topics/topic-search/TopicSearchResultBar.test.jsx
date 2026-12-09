import { fireEvent, screen } from '@testing-library/react';

import { initializeMockApp } from '@openedx/frontend-base';

import { renderWithProviders } from '@src/tests/render';
import { useTopicsContext } from '@src/discussions/topics/data/TopicsContext';
import messages from '@src/discussions/in-context-topics/messages';
import TopicSearchResultBar from './TopicSearchResultBar';

const FilterReader = () => {
  const { inContextFilter, legacyFilter } = useTopicsContext();
  return (
    <>
      <div data-testid="in-context-filter">{inContextFilter}</div>
      <div data-testid="legacy-filter">{legacyFilter}</div>
    </>
  );
};

const renderComponent = () => renderWithProviders(
  <>
    <TopicSearchResultBar />
    <FilterReader />
  </>,
);

describe('TopicSearchResultBar', () => {
  beforeEach(() => {
    initializeMockApp({ authenticatedUser: { userId: 3, username: 'abc123' } });
  });

  it('should render search field', () => {
    renderComponent();
    expect(screen.getByPlaceholderText(messages.searchTopics.defaultMessage)).toBeInTheDocument();
  });

  it('should set the in-context filter on submit', () => {
    renderComponent();
    const searchField = screen.getByPlaceholderText(messages.searchTopics.defaultMessage);
    fireEvent.change(searchField, { target: { value: 'test query' } });
    fireEvent.submit(searchField);

    expect(screen.getByTestId('in-context-filter')).toHaveTextContent('test query');
    expect(screen.getByTestId('legacy-filter')).toBeEmptyDOMElement();
  });

  it('should set the in-context filter on change', () => {
    renderComponent();
    const searchField = screen.getByPlaceholderText(messages.searchTopics.defaultMessage);
    fireEvent.change(searchField, { target: { value: 'test' } });

    expect(screen.getByTestId('in-context-filter')).toHaveTextContent('test');
    expect(screen.getByTestId('legacy-filter')).toBeEmptyDOMElement();
  });
});
