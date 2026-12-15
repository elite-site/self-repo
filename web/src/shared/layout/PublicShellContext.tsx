import React, { createContext, useContext } from 'react';

export interface PublicShellContextValue {
  hasShell: boolean;
}

const PublicShellContext = createContext<PublicShellContextValue>({
  hasShell: false,
});

export const PublicShellProvider: React.FC<{
  value: PublicShellContextValue;
  children: React.ReactNode;
}> = ({ value, children }) => (
  <PublicShellContext.Provider value={value}>{children}</PublicShellContext.Provider>
);

export function usePublicShell(): PublicShellContextValue {
  return useContext(PublicShellContext);
}
