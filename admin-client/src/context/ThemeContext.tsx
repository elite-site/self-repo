import React, { createContext, useCallback, useContext, useEffect, useState, useRef } from 'react';
import { flushSync } from 'react-dom';
import { AdminUser } from '../types';

export type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeContextType {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  setAdminUser: (user: AdminUser | null) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_TRANSITION_ATTR = 'data-theme-transitioning';

const getStorageKey = (user?: AdminUser | null) => {
  if (user?.userId) return `elite_admin_theme_${user.userId}`;
  if (user?.username) return `elite_admin_theme_${user.username}`;
  return 'elite_admin_theme_default';
};

const prefersDarkScheme = (): boolean => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
};

const prefersReducedMotion = (): boolean => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

const resolveTheme = (mode: ThemeMode): boolean => {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  return prefersDarkScheme();
};

const applyDocumentTheme = (dark: boolean): void => {
  if (typeof document === 'undefined') return;
  if (dark) {
    document.documentElement.setAttribute('data-theme', 'dark');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
};

/**
 * Switches the document theme in one unified compositor pass so surfaces,
 * text, and borders cross-fade together instead of staggering per element.
 */
const runThemeTransition = (nextDark: boolean, commit: () => void): void => {
  if (typeof document === 'undefined' || prefersReducedMotion()) {
    commit();
    applyDocumentTheme(nextDark);
    return;
  }

  const root = document.documentElement;
  root.setAttribute(THEME_TRANSITION_ATTR, 'true');

  const doc = document as Document & {
    startViewTransition?: (callback: () => void) => { finished?: Promise<void> };
  };

  if (typeof doc.startViewTransition === 'function') {
    try {
      const transition = doc.startViewTransition(() => {
        flushSync(commit);
        applyDocumentTheme(nextDark);
      });
      Promise.resolve(transition?.finished).finally(() => {
        root.removeAttribute(THEME_TRANSITION_ATTR);
      });
      return;
    } catch {
      // Fall through to a synchronized single-frame swap when view transitions cannot start.
    }
  }

  flushSync(commit);
  applyDocumentTheme(nextDark);
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        root.removeAttribute(THEME_TRANSITION_ATTR);
      });
    });
  } else {
    root.removeAttribute(THEME_TRANSITION_ATTR);
  }
};

export const AdminThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('elite_admin_theme_default') as ThemeMode;
      return saved && (saved === 'light' || saved === 'dark' || saved === 'system') ? saved : 'system';
    } catch {
      return 'system';
    }
  });

  const prevThemeRef = useRef<ThemeMode>(theme);
  const prevUserRef = useRef<AdminUser | null>(null);

  // Restore user-specific preference when admin changes or logs in
  useEffect(() => {
    if (adminUser) {
      const userKey = getStorageKey(adminUser);
      try {
        const saved = localStorage.getItem(userKey) as ThemeMode;
        if (saved && (saved === 'light' || saved === 'dark' || saved === 'system')) {
          setThemeState(saved);
        }
      } catch {
        // ignore localStorage errors
      }
    }
  }, [adminUser?.userId, adminUser?.username]);

  // Resolve the theme and apply data-theme to <html> for the token system
  useEffect(() => {
    const dark = resolveTheme(theme);
    applyDocumentTheme(dark);

    // Save ONLY when the theme or adminUser changed
    if (theme !== prevThemeRef.current || adminUser !== prevUserRef.current) {
      prevThemeRef.current = theme;
      prevUserRef.current = adminUser;
      try {
        const userKey = getStorageKey(adminUser);
        localStorage.setItem(userKey, theme);
        localStorage.setItem('elite_admin_theme_default', theme);
      } catch {
        // ignore localStorage errors
      }
    }

    if (theme === 'system' && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = (e: MediaQueryListEvent) => {
        runThemeTransition(e.matches, () => {});
      };
      mediaQuery.addEventListener('change', listener);
      return () => mediaQuery.removeEventListener('change', listener);
    }
    return undefined;
  }, [theme, adminUser]);

  const setTheme = useCallback(
    (mode: ThemeMode) => {
      const currentDark = resolveTheme(theme);
      const nextDark = resolveTheme(mode);
      if (nextDark === currentDark) {
        setThemeState(mode);
        return;
      }
      runThemeTransition(nextDark, () => setThemeState(mode));
    },
    [theme],
  );

  return (
    <ThemeContext.Provider value={{ theme, setTheme, setAdminUser }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const ThemeProvider = AdminThemeProvider;

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within an AdminThemeProvider');
  }
  return context;
};
