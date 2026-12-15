import React from 'react';
import { GraduationCap, Trophy, Award } from 'lucide-react';
import { BentoCard, KineticHeading } from '@/shared/motion';
import { PublicAchievement, PublicCertificate, PublicStudent } from '../types';

interface PublicProfileEducationProps {
  student: PublicStudent;
  achievements: PublicAchievement[];
  certificates: PublicCertificate[];
  department: string;
}

export const PublicProfileEducation: React.FC<PublicProfileEducationProps> = ({
  student,
  achievements,
  certificates,
  department,
}) => {
  return (
    <section id="education" className="scroll-mt-24 border-t border-edge pt-10">
      <div className="mb-6">
        <KineticHeading
          as="h2"
          kicker="Academic Credentials"
          className="text-2xl font-bold tracking-[-0.03em] sm:text-3xl"
        >
          Education &amp; Timeline
        </KineticHeading>
      </div>

      <BentoCard className="space-y-6 p-6 print:break-inside-avoid">
        <div className="flex flex-col justify-between gap-3 border-b border-edge pb-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5">
            <div className="rounded-xl bg-brand-soft p-2.5 text-brand-soft-text">
              <GraduationCap size={22} aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-ink sm:text-lg">
                Bachelor of Technology in {student.branch || department}
              </h3>
              <p className="text-xs text-ink-muted">
                Sasi Institute of Technology and Engineering, Tadepalligudem
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
          <div className="rounded-xl border border-edge bg-surface-sunken p-4">
            <span className="font-mono text-[11px] font-semibold text-ink-muted">CURRENT YEAR</span>
            <p className="mt-1 text-sm font-bold text-ink">
              Year <span className="font-mono tabular-nums">{student.year || 1}</span> (Section {student.section || 'A'})
            </p>
          </div>

          <div className="rounded-xl border border-edge bg-surface-sunken p-4">
            <span className="font-mono text-[11px] font-semibold text-ink-muted">DEPARTMENT</span>
            <p className="mt-1 text-sm font-bold text-ink">{student.branch || department}</p>
          </div>
        </div>
      </BentoCard>

      {(achievements.length > 0 || certificates.length > 0) && (
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          {achievements.length > 0 && (
            <BentoCard className="space-y-3 p-5 print:break-inside-avoid">
              <div className="flex items-center gap-2">
                <Trophy size={17} className="text-ink-brand" aria-hidden="true" />
                <h3 className="font-display text-base font-bold text-ink">
                  Honors &amp; Achievements
                </h3>
              </div>
              <div className="space-y-2.5">
                {achievements.map((ach) => (
                  <div
                    key={ach.id}
                    className="flex items-center justify-between rounded-xl border border-edge bg-surface-sunken p-3"
                  >
                    <div>
                      <h4 className="text-xs font-bold text-ink">{ach.title}</h4>
                      {ach.organization && (
                        <p className="text-xs text-ink-muted">{ach.organization}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </BentoCard>
          )}

          {certificates.length > 0 && (
            <BentoCard className="space-y-3 p-5 print:break-inside-avoid">
              <div className="flex items-center gap-2">
                <Award size={17} className="text-ink-brand" aria-hidden="true" />
                <h3 className="font-display text-base font-bold text-ink">Certificates</h3>
              </div>
              <div className="space-y-2.5">
                {certificates.map((cert) => (
                  <div
                    key={cert.id}
                    className="flex items-center justify-between rounded-xl border border-edge bg-surface-sunken p-3"
                  >
                    <div>
                      <h4 className="text-xs font-bold text-ink">{cert.title}</h4>
                      {cert.issuer && (
                        <p className="text-xs text-ink-muted">{cert.issuer}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </BentoCard>
          )}
        </div>
      )}
    </section>
  );
};
