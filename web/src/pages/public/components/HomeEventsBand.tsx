import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ArrowRight, Users, Trophy, Clock } from 'lucide-react';
import { motion, useInView, type Variants } from 'framer-motion';
import { MOTION_DURATIONS } from '@/shared/lib/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { AsymGrid, AsymFeatured, AsymSide } from '@/shared/layout/AsymLayout';
import { BentoCard, KineticHeading } from '@/shared/motion';

const SMOOTH_EASE = [0.22, 1, 0.36, 1] as const;

const makePanelVariants = (shouldReduce: boolean): Variants =>
  shouldReduce
    ? {
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { duration: MOTION_DURATIONS.normal } },
      }
    : {
        hidden: { opacity: 0, y: 14 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.65, ease: SMOOTH_EASE },
        },
      };

const EVENT_PILLARS = [
  { label: 'Schedules & venues', detail: 'Publicly viewable', icon: Clock },
  { label: 'Team & solo formats', detail: 'Squad codes supported', icon: Users },
  { label: 'Hackathons & labs', detail: 'SASI IT calendar', icon: Trophy },
] as const;

export const HomeEventsBand: React.FC = () => {
  const shouldReduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, margin: '-20px 0px' });

  const panelVariants = makePanelVariants(shouldReduce);

  return (
    <section
      ref={ref}
      aria-labelledby="events-band-title"
      className="bg-surface-sunken py-16 sm:py-24"
    >
      <div className="mx-auto max-w-canvas px-6 sm:px-10">
        <motion.div
          variants={panelVariants}
          initial="hidden"
          animate={inView ? 'visible' : 'hidden'}
        >
          <BentoCard className="relative overflow-hidden rounded-3xl p-8 shadow-sm sm:p-12 lg:p-14">
            <AsymGrid className="items-center lg:gap-10">
              <AsymFeatured cols="7">
                <KineticHeading
                  as="h2"
                  kicker="SASI IT Calendar"
                  className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl"
                >
                  <span id="events-band-title">
                    Department events are open to everyone
                  </span>
                </KineticHeading>
                <p className="max-w-[48ch] text-body-lg leading-relaxed text-ink-secondary">
                  Browse schedules, eligibility, and venue details before you sign in.
                  Registration opens to SASI IT students.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link
                    to="/events"
                    className="btn btn-primary min-h-[48px] rounded-xl px-6 py-3 text-base"
                  >
                    <Calendar size={18} strokeWidth={1.75} aria-hidden="true" />
                    <span>Browse department events</span>
                  </Link>

                  <Link
                    to="/students"
                    className="btn btn-ghost min-h-[48px] rounded-xl px-4 text-ink-secondary hover:text-ink"
                  >
                    <span>Explore student profiles</span>
                    <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
                  </Link>
                </div>
              </AsymFeatured>

              <AsymSide cols="5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-1">
                  {EVENT_PILLARS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.label}
                        className="flex items-center gap-3.5 rounded-2xl border border-edge bg-surface-sunken px-4 py-3.5"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-soft-text">
                          <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink">{item.label}</p>
                          <p className="font-mono text-xs text-ink-muted">{item.detail}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </AsymSide>
            </AsymGrid>
          </BentoCard>
        </motion.div>
      </div>
    </section>
  );
};
