import {
  createContext, useContext, type ReactNode,
} from 'react';

/*
 * Stand-ins for the three things the sidebar widget takes from `@openedx/frontend-app-learning`, which `setupTest`
 * mocks with this module: Learning does not export its sidebar provider, and the tests should not depend on its
 * internals.  `MockSidebarProvider` is the provider the stand-ins read.
 */

interface MockSidebarValue {
  toggleSidebar: (sidebarId: string | null) => void;
  shouldDisplayFullScreen: boolean;
  currentSidebar: string | null;
}

const MockSidebarContext = createContext<MockSidebarValue>({
  toggleSidebar: () => {},
  shouldDisplayFullScreen: false,
  currentSidebar: null,
});

export const MockSidebarProvider = ({ value, children }: { value: Partial<MockSidebarValue>; children: ReactNode }) => {
  const parent = useContext(MockSidebarContext);
  return (
    <MockSidebarContext.Provider value={{ ...parent, ...value }}>
      {children}
    </MockSidebarContext.Provider>
  );
};

export const useSidebar = () => useContext(MockSidebarContext);

export const SidebarBase = ({
  ariaLabel, sidebarId, className, children,
}: {
  ariaLabel: string; sidebarId: string; className: string; children: ReactNode;
}) => (
  <section aria-label={ariaLabel} data-testid={`sidebar-${sidebarId}`} className={className}>
    {children}
  </section>
);

export const SidebarTriggerBase = ({
  sidebarId, ariaLabel, children,
}: {
  sidebarId: string; ariaLabel: string; children: ReactNode;
}) => {
  const { toggleSidebar } = useSidebar();
  return (
    <button type="button" aria-label={ariaLabel} onClick={() => toggleSidebar(sidebarId)}>
      {children}
    </button>
  );
};
