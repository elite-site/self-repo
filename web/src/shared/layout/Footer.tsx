import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';

/**
 * The public footer — clean editorial colophon with SASI IT department credit.
 */
export const Footer: React.FC = () => (
  <footer className="mt-auto border-t border-edge bg-surface">
    <div className="mx-auto max-w-canvas px-6 py-10 sm:px-10">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="font-heading text-label-lg font-extrabold tracking-tight text-ink-brand">
              ELITE
            </span>
            <span className="font-heading text-label-lg font-semibold text-ink">
              Student Portal
            </span>
          </div>
          <p className="mt-2 max-w-prose font-body text-body-sm text-ink-secondary">
            Department of Information Technology · SASI Institute of Technology and Engineering
          </p>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link
            to="/students"
            className="inline-flex min-h-[44px] items-center rounded-md px-2 font-ui text-label-lg text-ink-secondary transition-colors duration-quick hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            Students
          </Link>
          <Link
            to="/events"
            className="inline-flex min-h-[44px] items-center rounded-md px-2 font-ui text-label-lg text-ink-secondary transition-colors duration-quick hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            Events
          </Link>
        </nav>
      </div>

      <div className="mt-8 flex flex-col gap-2 border-t border-edge pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-1.5 font-ui text-label-md text-ink-muted">
          <ShieldCheck size={14} strokeWidth={2} className="shrink-0 text-status-approved" aria-hidden="true" />
          <span>Official institutional portal</span>
        </p>
        <p className="font-mono text-label-sm tabular-nums text-ink-muted">
          © {new Date().getFullYear()} SASI IT · Authorized access only
        </p>
      </div>
    </div>
  </footer>
);

export default Footer;
