import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Laptop, Moon, Sparkles, Sun, Shield, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSession } from '@/context/SessionContext';
import { useThemeState } from '@/context/ThemeContext';
import type { Theme } from '@/shared/lib/theme';
import { useConfirm } from '@/shared/ui/ConfirmDialog';
import { useToast } from '@/shared/ui/Toast';
import { Button } from '@/shared/ui/Button';
import { Select } from '@/shared/ui/Select';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymLayout';
import { BentoCard, KineticHeading } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { cn } from '@/shared/lib/cn';
import { MOTION_SPRINGS } from '@/shared/lib/motion';

const THEME_CARDS: Array<{
  value: Theme;
  label: string;
  description: string;
  icon: typeof Sun;
}> = [
  {
    value: 'system',
    label: 'System',
    description: 'Sync with OS appearance',
    icon: Laptop,
  },
  {
    value: 'light',
    label: 'Light',
    description: 'Warm crisp daylight canvas',
    icon: Sun,
  },
  {
    value: 'dark',
    label: 'Dark',
    description: 'Deep midnight slate surface',
    icon: Moon,
  },
];

export const SettingsPage: React.FC = () => {
  const { logout } = useSession();
  const confirm = useConfirm();
  const { theme, setTheme } = useThemeState();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const osReducedMotion = useReducedMotion();
  const [previewReduced, setPreviewReduced] = useState(osReducedMotion);

  useEffect(() => {
    document.title = 'Settings — ELITE Portal';
  }, []);

  useEffect(() => {
    setPreviewReduced(osReducedMotion);
  }, [osReducedMotion]);

  const handleThemeChange = (nextTheme: Theme) => {
    setTheme(nextTheme);
    const label = nextTheme === 'system' ? 'system default' : `${nextTheme} mode`;
    showToast(`Switched to ${label}`);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="space-y-2">
        <KineticHeading as="h1" indexLabel="04" kicker="Preferences" className="text-headline-lg">
          Settings
        </KineticHeading>
        <p className="text-body-sm text-ink-secondary">
          Manage portal appearance, motion comfort previews, and session preferences.
        </p>
      </header>

      <AsymGrid>
        <AsymFeatured cols="8">
          {/* 1. Appearance & Live Theme Preview */}
          <BentoCard spotlight className="space-y-5 p-6 sm:p-8">
            <div className="space-y-1">
              <h2 className="font-heading text-headline-sm font-bold text-ink">Appearance &amp; Theme</h2>
              <p className="text-body-sm text-ink-secondary">
                Choose a theme preset or sync automatically with your device.
              </p>
            </div>

            {/* Interactive Morphing Theme Preview Cards */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" role="group" aria-label="Theme presets">
              {THEME_CARDS.map((card) => {
                const Icon = card.icon;
                const active = theme === card.value;
                return (
                  <button
                    key={card.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleThemeChange(card.value)}
                    className={cn(
                      'relative flex min-h-[84px] cursor-pointer flex-col justify-between rounded-2xl border p-4 text-left transition-colors duration-quick',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
                      active
                        ? 'border-brand text-ink'
                        : 'border-edge bg-surface-sunken/50 text-ink-secondary hover:border-edge-strong hover:text-ink',
                    )}
                  >
                    {active &&
                      (osReducedMotion ? (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-brand bg-brand-soft/40"
                        />
                      ) : (
                        <motion.span
                          layoutId="settings-theme-card"
                          transition={MOTION_SPRINGS.tab}
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-brand bg-brand-soft/40"
                        />
                      ))}

                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          'flex size-8 items-center justify-center rounded-lg',
                          active ? 'bg-brand text-on-primary' : 'bg-surface text-ink-muted border border-edge',
                        )}
                      >
                        <Icon size={15} aria-hidden="true" />
                      </span>
                      <span
                        className={cn(
                          'font-mono text-[11px] font-semibold uppercase',
                          active ? 'text-ink-brand' : 'text-ink-muted',
                        )}
                      >
                        {active ? 'Active' : 'Select'}
                      </span>
                    </div>

                    <div className="relative z-10 mt-3">
                      <p className="font-heading text-label-lg font-bold text-ink">{card.label}</p>
                      <p className="text-body-xs text-ink-secondary">{card.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Accessible Select control preserved for keyboard & SettingsPage.test.tsx */}
            <div className="pt-2">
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
                className="min-h-[44px] bg-surface-sunken"
              />
            </div>
          </BentoCard>

          {/* 2. Reduced-Motion Preview Card */}
          <BentoCard spotlight className="space-y-4 p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <h2 className="flex items-center gap-2 font-heading text-headline-sm font-bold text-ink">
                  <Sparkles size={16} className="text-brand" aria-hidden="true" />
                  <span>Motion &amp; Accessibility Preview</span>
                </h2>
                <p className="text-body-sm text-ink-secondary">
                  OS setting:{' '}
                  <span className="font-mono font-semibold text-ink">
                    {osReducedMotion ? 'prefers-reduced-motion: reduce' : 'standard motion'}
                  </span>
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={previewReduced}
                onClick={() => setPreviewReduced((prev) => !prev)}
                className={cn(
                  'inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border px-4 py-2 font-ui text-label-xs font-semibold transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring',
                  previewReduced
                    ? 'border-brand bg-brand-soft text-ink-brand'
                    : 'border-edge bg-surface-sunken text-ink-secondary hover:text-ink',
                )}
              >
                <span>{previewReduced ? 'Preview: Reduced' : 'Preview: Spring'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border border-edge bg-surface-sunken/60 p-4">
              <div className="space-y-0.5">
                <p className="font-ui text-label-md font-semibold text-ink">
                  {previewReduced ? 'Instant Crossfade Active' : 'Spring Physics Active'}
                </p>
                <p className="text-body-xs text-ink-muted">
                  {previewReduced
                    ? 'Travel, bounce, and parallax are bypassed for vestibular comfort.'
                    : 'Cards and capsules use subtle spring transitions.'}
                </p>
              </div>

              <motion.div
                key={previewReduced ? 'reduced' : 'spring'}
                initial={previewReduced ? { opacity: 0.4 } : { scale: 0.8, rotate: -6 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                transition={previewReduced ? { duration: 0.05 } : MOTION_SPRINGS.spring}
                className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-on-primary shadow-brand"
                aria-hidden="true"
              >
                <Sparkles size={18} />
              </motion.div>
            </div>
          </BentoCard>
        </AsymFeatured>

        <AsymSide cols="4">
          <AsymAccent className="flex h-full flex-col justify-between gap-6 shadow-none hover:translate-y-0 hover:shadow-none">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 font-heading text-headline-sm font-bold text-ink">
                <Shield size={16} className="text-brand" aria-hidden="true" />
                <span>Session Security</span>
              </div>
              <p className="text-body-sm leading-relaxed text-ink-secondary">
                Your session token is stored in this browser&apos;s storage and clears automatically across tabs on sign-out or session expiration. Sign out anytime when using shared lab workstations.
              </p>
            </div>

            <div className="border-t border-brand/20 pt-4">
              <Button
                variant="danger"
                icon={LogOut}
                onClick={async () => {
                  const ok = await confirm({
                    title: 'Sign out?',
                    description: 'You will be signed out of the portal and returned to the home page.',
                    confirmLabel: 'Sign out',
                    cancelLabel: 'Cancel',
                    tone: 'danger',
                  });
                  if (!ok) return;
                  await logout();
                  navigate('/', { replace: true });
                }}
                className="min-h-[44px] w-full justify-center rounded-xl px-6 py-3 transition-colors duration-[180ms] ease-[cubic-bezier(0.16,1,0.3,1)]"
              >
                Sign out
              </Button>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>
    </div>
  );
};

export default SettingsPage;
