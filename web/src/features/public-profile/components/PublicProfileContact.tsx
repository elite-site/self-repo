import React from 'react';
import { Mail, Linkedin, Github, MapPin } from 'lucide-react';
import { safeUrl } from '@/shared/utils/safeUrl';
import { BentoCard, KineticHeading } from '@/shared/motion';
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
        <KineticHeading
          as="h2"
          kicker="Connect"
          className="text-2xl font-bold tracking-[-0.03em] sm:text-3xl"
        >
          Get In Touch
        </KineticHeading>
        <p className="mt-1.5 text-sm text-ink-secondary">
          Open to career opportunities, collaborations, and discussions.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {student.email && safeUrl(`mailto:${student.email}`) ? (
          <a
            href={safeUrl(`mailto:${student.email}`)}
            className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
          >
            <BentoCard interactive className="h-full space-y-2.5 p-5 print:break-inside-avoid">
              <div className="w-fit rounded-xl bg-brand-soft p-2 text-brand-soft-text">
                <Mail size={18} aria-hidden="true" />
              </div>
              <div>
                <span className="font-mono text-[11px] font-semibold text-ink-muted">EMAIL</span>
                <p className="mt-0.5 truncate text-xs font-semibold text-ink">
                  {student.email}
                </p>
              </div>
            </BentoCard>
          </a>
        ) : null}

        {safeUrl(profile.linkedinUrl) ? (
          <a
            href={safeUrl(profile.linkedinUrl)}
            target="_blank"
            rel="noreferrer"
            className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
          >
            <BentoCard interactive className="h-full space-y-2.5 p-5 print:break-inside-avoid">
              <div className="w-fit rounded-xl bg-brand-soft p-2 text-brand-soft-text">
                <Linkedin size={18} aria-hidden="true" />
              </div>
              <div>
                <span className="font-mono text-[11px] font-semibold text-ink-muted">LINKEDIN</span>
                <p className="mt-0.5 truncate text-xs font-semibold text-ink">
                  Connect on LinkedIn
                </p>
              </div>
            </BentoCard>
          </a>
        ) : null}

        {safeUrl(profile.githubUrl) ? (
          <a
            href={safeUrl(profile.githubUrl)}
            target="_blank"
            rel="noreferrer"
            className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
          >
            <BentoCard interactive className="h-full space-y-2.5 p-5 print:break-inside-avoid">
              <div className="w-fit rounded-xl bg-brand-soft p-2 text-brand-soft-text">
                <Github size={18} aria-hidden="true" />
              </div>
              <div>
                <span className="font-mono text-[11px] font-semibold text-ink-muted">GITHUB</span>
                <p className="mt-0.5 truncate text-xs font-semibold text-ink">
                  Explore Repositories
                </p>
              </div>
            </BentoCard>
          </a>
        ) : null}

        <BentoCard className="space-y-2.5 p-5 print:break-inside-avoid">
          <div className="w-fit rounded-xl bg-surface-sunken p-2 text-ink-muted">
            <MapPin size={18} aria-hidden="true" />
          </div>
          <div>
            <span className="font-mono text-[11px] font-semibold text-ink-muted">CAMPUS</span>
            <p className="mt-0.5 text-xs font-semibold leading-snug text-ink">
              SASI Institute, Tadepalligudem
            </p>
          </div>
        </BentoCard>
      </div>
    </section>
  );
};
