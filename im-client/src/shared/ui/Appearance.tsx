import { createContext, useContext, type ReactNode } from "react";
import { useThemeMode } from "../../features/chat/hooks/useThemeMode";

type Appearance = ReturnType<typeof useThemeMode>;
const ThemeContext = createContext<Appearance | null>(null);

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const theme = useThemeMode();
  return <ThemeContext.Provider value={theme}>
    <div className="tide-app" data-theme={theme.appliedTheme}>{children}</div>
  </ThemeContext.Provider>;
}

export function useAppearance() {
  const shared = useContext(ThemeContext);
  const standalone = useThemeMode(!shared);
  return shared ?? standalone;
}
