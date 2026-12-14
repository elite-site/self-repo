import React from 'react';
import { Mail, Linkedin, Github, MapPin } from 'lucide-react';
import { safeUrl } from '@/shared/utils/safeUrl';
import { PublicStudent, PublicProfileFields } from '../types';

interface PublicProfileContactProps {
  student: PublicStudent;
  profile: PublicProfileFields;
}

export const PublicProfileContact: React.FC<PublicProfileContactProps> = ({
  student,
  profile,
}) => {
  return (
    <section id="contact" className="scroll-mt-24 border-t border-edge pt-10">
      <div className="mb-6">
        <h2 className="font-display text-2xl font-bold tracking-[-0.025em] text-ink sm:text-3xl">
          Get In Touch
        </h2>
        <p className="mt-1.5 text-sm text-ink-secondary">
          Open to career opportunities, collaborations, and discussions.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {student.email && safeUrl(`mailto:${student.email}`) ? (
          <a
            href={safeUrl(`mailto:${student.email}`)}
            className="card-lift group block space-y-2.5 rounded-2xl border border-edge bg-surface p-5 transition-colors hover:border-edge-strong print:break-inside-avoid"
          >
            <div className="w-fit rounded-xl bg-brand-soft p-2 text-brand-soft-text">
              <Mail size={18} aria-hidden="true" />
            </div>
            <div>
              <span className="font-mono text-[11px] font-semibold text-ink-muted">EMAIL</span>
              <p className="mt-0.5 truncate text-xs font-semibold text-ink">
                {student.email}
              </p>
            </div>
          </a>
        ) : null}

        {safeUrl(profile.linkedinUrl) ? (
          <a
            href={safeUrl(profile.linkedinUrl)}
            target="_blank"
            rel="noreferrer"
            className="card-lift group block space-y-2.5 rounded-2xl border border-edge bg-surface p-5 transition-colors hover:border-edge-strong print:break-inside-avoid"
          >
            <div className="w-fit rounded-xl bg-brand-soft p-2 text-brand-soft-text">
              <Linkedin size={18} aria-hidden="true" />
            </div>
            <div>
              <span className="font-mono text-[11px] font-semibold text-ink-muted">LINKEDIN</span>
              <p className="mt-0.5 truncate text-xs font-semibold text-ink">
                Connect on LinkedIn
              </p>
            </div>
          </a>
        ) : null}

        {safeUrl(profile.githubUrl) ? (
          <a
            href={safeUrl(profile.githubUrl)}
            target="_blank"
            rel="noreferrer"
            className="card-lift group block space-y-2.5 rounded-2xl border border-edge bg-surface p-5 transition-colors hover:border-edge-strong print:break-inside-avoid"
          >
            <div className="w-fit rounded-xl bg-brand-soft p-2 text-brand-soft-text">
              <Github size={18} aria-hidden="true" />
            </div>
            <div>
              <span className="font-mono text-[11px] font-semibold text-ink-muted">GITHUB</span>
              <p className="mt-0.5 truncate text-xs font-semibold text-ink">
                Explore Repositories
              </p>
            </div>
          </a>
        ) : null}

        <div className="space-y-2.5 rounded-2xl border border-edge bg-surface p-5 print:break-inside-avoid">
          <div className="w-fit rounded-xl bg-surface-sunken p-2 text-ink-muted">
            <MapPin size={18} aria-hidden="true" />
          </div>
          <div>
            <span className="font-mono text-[11px] font-semibold text-ink-muted">CAMPUS</span>
            <p className="mt-0.5 text-xs font-semibold leading-snug text-ink">
              SASI Institute, Tadepalligudem
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
