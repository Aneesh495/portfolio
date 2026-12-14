import { createContext, useContext, useEffect, useState } from "react";

type Theme = "dark" | "light" | "system";

type ThemeProviderProps = {
  children: React.ReactNode;
  defaultTheme?: Theme;
  storageKey?: string;
};

type ThemeProviderState = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
};

const initialState: ThemeProviderState = {
  theme: "system",
  setTheme: () => null,
};

export const ThemeProviderContext =
  createContext<ThemeProviderState>(initialState);

function readTheme(key: string, fallback: Theme): Theme {
  try {
    const saved = localStorage.getItem(key);
    if (saved === "dark" || saved === "light" || saved === "system") return saved;
  } catch {
    // The current page still works when storage is blocked.
  }
  return fallback;
}

export function ThemeProvider({
  children,
  defaultTheme = "system",
  storageKey = "vite-ui-theme",
  ...props
}: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>(
    () => readTheme(storageKey, defaultTheme)
  );

  useEffect(() => {
    const sync = () => setTheme(readTheme(storageKey, defaultTheme));
    const onStorage = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) sync();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", sync);
    };
  }, [storageKey, defaultTheme]);

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove("light", "dark");
    // Add a transition class for smooth fade
    root.classList.add("theme-fade-transition");
    if (theme === "system") {
      const media = window.matchMedia("(prefers-color-scheme: dark)");
      const sync = () => {
        root.classList.toggle("dark", media.matches);
        root.classList.toggle("light", !media.matches);
      };
      sync();
      media.addEventListener("change", sync);
      return () => media.removeEventListener("change", sync);
    }
    root.classList.add(theme);
  }, [theme]);

  const value = {
    theme,
    setTheme: (newTheme: Theme) => {
      try { localStorage.setItem(storageKey, newTheme); } catch { /* in-memory fallback */ }
      setTheme(newTheme);
    },
  };

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      <style>{`
        .theme-fade-transition {
          transition: background-color 0.3s ease, color 0.3s ease;
        }
      `}</style>
      {children}
    </ThemeProviderContext.Provider>
  );
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext);

  if (context === undefined)
    throw new Error("useTheme must be used within a ThemeProvider");

  return context;
};
