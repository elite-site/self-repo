import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Search, ArrowRight } from 'lucide-react';
import { motion, useInView, type Variants } from 'framer-motion';
import { MOTION_DURATIONS, MOTION_EASINGS } from '@/shared/lib/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';

interface HomeSearchBandProps {
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  onSearch: (e: React.FormEvent) => void;
}

const QUICK_FILTERS = ['React', 'Python', 'TypeScript', 'Java', 'Node.js'] as const;

const makeRevealVariants = (shouldReduce: boolean, delay = 0): Variants =>
  shouldReduce
    ? {
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { duration: MOTION_DURATIONS.normal, delay } },
      }
    : {
        hidden: { opacity: 0, y: 18 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: MOTION_DURATIONS.deliberate, ease: MOTION_EASINGS.snappy, delay },
        },
      };

export const HomeSearchBand: React.FC<HomeSearchBandProps> = ({
  searchQuery,
  setSearchQuery,
  onSearch,
}) => {
  const shouldReduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, margin: '-80px 0px' });

  const leftVariants = makeRevealVariants(shouldReduce, 0);
  const rightVariants = makeRevealVariants(shouldReduce, 0.08);
  const animateState = inView ? 'visible' : 'hidden';

  return (
    <section
      ref={ref}
      aria-labelledby="directory-search-title"
      className="border-b border-edge bg-surface"
    >
      <div className="mx-auto max-w-canvas px-6 py-16 sm:px-10 sm:py-20">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-16">
          <motion.div
            variants={leftVariants}
            initial="hidden"
            animate={animateState}
            className="lg:col-span-5"
          >
            <h2
              id="directory-search-title"
              className="font-display text-3xl font-bold leading-tight tracking-[-0.025em] text-ink sm:text-4xl"
            >
              Find peers by skill, batch, or roll number
            </h2>
            <p className="mt-4 max-w-[44ch] text-body-lg leading-relaxed text-ink-secondary">
              Open any student&apos;s verified GitHub stack, introduction video,
              and downloadable resume in seconds.
            </p>
          </motion.div>

          <motion.div
            variants={rightVariants}
            initial="hidden"
            animate={animateState}
            className="lg:col-span-7"
          >
            <form onSubmit={onSearch}>
              <label htmlFor="directory-search-band" className="label">
                Filter directory by keyword
              </label>
              <div className="mt-2 flex flex-col gap-2.5 sm:flex-row">
                <div className="relative flex-1">
                  <Search
                    size={16}
                    strokeWidth={1.75}
                    className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    id="directory-search-band"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Try React, 23A91A, or a classmate's name"
                    className="input min-h-[48px] rounded-xl pl-11 text-base"
                  />
                </div>
                <button
                  type="submit"
                  className="btn btn-primary min-h-[48px] shrink-0 rounded-xl px-6"
                >
                  <span>Search</span>
                  <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
              <p className="hint mt-2">Leave empty to view the complete department roster.</p>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-ink-muted">Popular stacks:</span>
              {QUICK_FILTERS.map((skill) => (
                <Link
                  key={skill}
                  to={`/students?search=${encodeURIComponent(skill)}`}
                  className="inline-flex min-h-[36px] items-center rounded-full border border-edge bg-surface-sunken px-3 py-1 text-xs font-semibold text-ink-secondary transition-colors hover:border-brand-ring hover:bg-brand-soft hover:text-brand-soft-text"
                >
                  {skill}
                </Link>
              ))}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
