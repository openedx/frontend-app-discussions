import { fireEvent, render, screen } from '@testing-library/react';
import { IntlProvider } from '@openedx/frontend-base';

import SearchInfo from './SearchInfo';

const renderSearchInfo = (props) => render(
  <IntlProvider locale="en">
    <SearchInfo count={2} text="query" {...props} />
  </IntlProvider>,
);

describe('SearchInfo', () => {
  it('says it is searching while loading', () => {
    renderSearchInfo({ isLoading: true });

    expect(screen.getByText(/Searching/)).toBeInTheDocument();
    expect(screen.queryByText(/query/)).not.toBeInTheDocument();
  });

  it('shows the results once loaded', () => {
    renderSearchInfo({ isLoading: false });

    expect(screen.getByText(/query/)).toBeInTheDocument();
    expect(screen.queryByText(/Searching/)).not.toBeInTheDocument();
  });

  it('shows the rewritten search', () => {
    renderSearchInfo({ isLoading: false, textSearchRewrite: 'rewritten' });

    expect(screen.getByText(/rewritten/)).toBeInTheDocument();
  });

  it('calls onClear', () => {
    const onClear = jest.fn();
    renderSearchInfo({ isLoading: false, onClear });

    fireEvent.click(screen.getByRole('button', { name: /Clear results/ }));

    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
