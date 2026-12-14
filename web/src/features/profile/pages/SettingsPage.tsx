import React, { useEffect } from 'react';
import { useSession } from '@/context/SessionContext';
import { useThemeState } from '@/context/ThemeContext';
import type { Theme } from '@/shared/lib/theme';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/shared/ui/Toast';
import { Button } from '@/shared/ui/Button';
import { Select } from '@/shared/ui/Select';

export const SettingsPage: React.FC = () => {
  const { logout } = useSession();
  const { theme, setTheme } = useThemeState();
  const navigate = useNavigate();
  const { showToast } = useToast();

  useEffect(() => {
    document.title = 'Settings — ELITE Portal';
  }, []);

  const handleThemeChange = (nextTheme: Theme) => {
    setTheme(nextTheme);
    const label = nextTheme === 'system' ? 'system default' : `${nextTheme} mode`;
    showToast(`Switched to ${label}`);
  };

  return (
    <div className="py-2 sm:py-4 max-w-2xl">
      <div className="w-full bg-surface rounded-2xl p-6 sm:p-8 border border-edge">
        <header className="mb-6 space-y-1">
          <h1 className="font-heading text-headline-md font-bold text-ink">Settings</h1>
          <p className="text-body-sm text-ink-secondary">
            Manage portal appearance and session preferences.
          </p>
        </header>

        <div className="mb-4">
          <Select
            id="theme-select"
            label="Theme"
            value={theme}
            options={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
            onChange={(e) => handleThemeChange(e.target.value as Theme)}
            className="bg-surface-sunken min-h-[44px]"
          />
        </div>

        <div className="mt-8 pt-6 border-t border-edge">
          <Button
            variant="danger"
            onClick={async () => {
              await logout();
              navigate('/', { replace: true });
            }}
            className="w-full justify-center min-h-[44px] px-6 py-3 rounded-xl transition-colors duration-[180ms] ease-[cubic-bezier(0.16,1,0.3,1)]"
          >
            Sign out
          </Button>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
