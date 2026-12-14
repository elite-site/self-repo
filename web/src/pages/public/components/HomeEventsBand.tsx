import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ArrowRight, Users, Trophy, Clock } from 'lucide-react';
import { motion, useInView, type Variants } from 'framer-motion';
import { MOTION_DURATIONS, MOTION_EASINGS } from '@/shared/lib/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';

const makePanelVariants = (shouldReduce: boolean): Variants =>
  shouldReduce
    ? {
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { duration: MOTION_DURATIONS.normal } },
      }
    : {
        hidden: { opacity: 0, y: 20 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: MOTION_DURATIONS.deliberate, ease: MOTION_EASINGS.snappy },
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
  const inView = useInView(ref, { once: true, margin: '-60px 0px' });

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
          className="relative overflow-hidden rounded-3xl border border-edge bg-surface p-8 shadow-sm sm:p-12 lg:p-14"
        >
          {/* Precision ELITE Red top keyline */}
          <div className="absolute inset-x-0 top-0 h-1 bg-brand" aria-hidden="true" />

          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h2
                id="events-band-title"
                className="font-display text-3xl font-bold tracking-[-0.025em] text-ink sm:text-4xl"
              >
                Department events are open to everyone
              </h2>
              <p className="mt-4 max-w-[48ch] text-body-lg leading-relaxed text-ink-secondary">
                Browse schedules, eligibility, and venue details before you sign in.
                Registration opens to verified students only.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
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
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-5 lg:grid-cols-1">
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
          </div>
        </motion.div>
      </div>
    </section>
  );
};
