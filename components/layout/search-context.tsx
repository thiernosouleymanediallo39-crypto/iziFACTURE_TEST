"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import type { SettingsTabKey } from "@/lib/settings-search-index";

interface SearchContextValue {
  query: string;
  setQuery: (value: string) => void;
  settingsTab: SettingsTabKey;
  setSettingsTab: (tab: SettingsTabKey) => void;
}

const SearchContext = createContext<SearchContextValue>({
  query: "",
  setQuery: () => {},
  settingsTab: "company",
  setSettingsTab: () => {},
});

export function SearchProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [state, setState] = useState<{ pathname: string; value: string }>({
    pathname,
    value: "",
  });
  const [settingsTab, setSettingsTabState] =
    useState<SettingsTabKey>("company");

  // Réinitialise automatiquement la recherche dès qu'on change de fenêtre
  const query = state.pathname === pathname ? state.value : "";

  const setQuery = useCallback(
    (value: string) => {
      setState({ pathname, value });
    },
    [pathname]
  );

  const setSettingsTab = useCallback(
    (tab: SettingsTabKey) => {
      setSettingsTabState(tab);
      setState({ pathname, value: "" });
    },
    [pathname]
  );

  return (
    <SearchContext.Provider
      value={{ query, setQuery, settingsTab, setSettingsTab }}
    >
      {children}
    </SearchContext.Provider>
  );
}

export function useGlobalSearch() {
  return useContext(SearchContext);
}
