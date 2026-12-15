import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Search, ArrowRight } from 'lucide-react';
import { motion, useInView, type Variants } from 'framer-motion';
import { MOTION_DURATIONS } from '@/shared/lib/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { AsymGrid, AsymFeatured, AsymSide } from '@/shared/layout/AsymLayout';
import { BentoCard, KineticHeading } from '@/shared/motion';

interface HomeSearchBandProps {
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  onSearch: (e: React.FormEvent) => void;
}

const QUICK_FILTERS = ['React', 'Python', 'TypeScript', 'Java', 'Node.js'] as const;

const SMOOTH_EASE = [0.22, 1, 0.36, 1] as const;

const makeRevealVariants = (shouldReduce: boolean, delay = 0): Variants =>
  shouldReduce
    ? {
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { duration: MOTION_DURATIONS.normal, delay } },
      }
    : {
        hidden: { opacity: 0, y: 14 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.65, ease: SMOOTH_EASE, delay },
        },
      };

export const HomeSearchBand: React.FC<HomeSearchBandProps> = ({
  searchQuery,
  setSearchQuery,
  onSearch,
}) => {
  const shouldReduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, margin: '-20px 0px' });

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
        <AsymGrid className="items-center lg:gap-12">
          <AsymSide cols="5">
            <motion.div variants={leftVariants} initial="hidden" animate={animateState}>
              <KineticHeading
                as="h2"
                kicker="Instant Lookup"
                className="text-3xl font-bold leading-tight tracking-[-0.03em] sm:text-4xl"
              >
                <span id="directory-search-title">
                  Find peers by skill, batch, or roll number
                </span>
              </KineticHeading>
              <p className="mt-4 max-w-[44ch] text-body-lg leading-relaxed text-ink-secondary">
                Open any student&apos;s GitHub stack, introduction video,
                and downloadable resume in seconds.
              </p>
            </motion.div>
          </AsymSide>

          <AsymFeatured cols="7">
            <motion.div variants={rightVariants} initial="hidden" animate={animateState}>
              <BentoCard className="p-6 sm:p-8">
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
                      className="inline-flex min-h-[44px] items-center rounded-full border border-edge bg-surface-sunken px-3.5 py-2 text-xs font-semibold text-ink-secondary transition-colors hover:border-brand-ring hover:bg-brand-soft hover:text-brand-soft-text"
                    >
                      {skill}
                    </Link>
                  ))}
                </div>
              </BentoCard>
            </motion.div>
          </AsymFeatured>
        </AsymGrid>
      </div>
    </section>
  );
};
