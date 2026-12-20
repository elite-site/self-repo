import { useReducedMotion } from '../hooks/useReducedMotion';
import type { Easing, TargetAndTransition, Transition, Variants } from 'framer-motion';

const ms = (milliseconds: number): number => milliseconds / 1000;

export const MOTION_DURATIONS = {
  instant: ms(0),
  fast: ms(100),
  quick: ms(150),
  normal: ms(200),
  moderate: ms(300),
  slow: ms(400),
  deliberate: ms(500),
  lazy: ms(700),
  story: ms(1000),
} as const;

export const MOTION_EASINGS = {
  linear: [0, 0, 1, 1],
  out: [0, 0, 0.2, 1],
  in: [0.4, 0, 1, 1],
  inOut: [0.4, 0, 0.2, 1],
  gentle: [0.25, 0.46, 0.45, 0.94],
  snappy: [0.16, 1, 0.3, 1],
} satisfies Record<string, Easing>;

export const MOTION_SPRINGS = {
  spring: { type: 'spring', stiffness: 400, damping: 30 },
  bounce: { type: 'spring', stiffness: 300, damping: 15 },
  tab: { type: 'spring', stiffness: 420, damping: 32 },
} satisfies Record<string, Transition>;

// ─── Transitions ─────────────────────────────────────────────────────────────

export const transitionFast: Transition = {
  duration: MOTION_DURATIONS.fast,
  ease: MOTION_EASINGS.in,
};

export const transitionQuick: Transition = {
  duration: MOTION_DURATIONS.quick,
  ease: MOTION_EASINGS.gentle,
};

export const transitionNormal: Transition = {
  duration: MOTION_DURATIONS.normal,
  ease: MOTION_EASINGS.gentle,
};

export const transitionModerate: Transition = {
  duration: MOTION_DURATIONS.moderate,
  ease: MOTION_EASINGS.out,
};

export const transitionSlow: Transition = {
  duration: MOTION_DURATIONS.slow,
  ease: MOTION_EASINGS.out,
};

export const transitionSnappy: Transition = {
  duration: MOTION_DURATIONS.normal,
  ease: MOTION_EASINGS.snappy,
};

export const transitionSpring: Transition = MOTION_SPRINGS.spring;
export const transitionTabSpring: Transition = MOTION_SPRINGS.tab;

export const transitionReduced: Transition = {
  duration: MOTION_DURATIONS.instant,
  ease: MOTION_EASINGS.linear,
};

// ─── Page Transitions ────────────────────────────────────────────────────────

const pageTransitionSmooth: Transition = {
  duration: MOTION_DURATIONS.moderate,
  ease: MOTION_EASINGS.inOut,
};

export const pageVariants: Variants = {
  initial: { opacity: 0, x: 10 },
  animate: { opacity: 1, x: 0, transition: pageTransitionSmooth },
  exit: { opacity: 0, x: -10, transition: { duration: MOTION_DURATIONS.normal, ease: MOTION_EASINGS.inOut } },
};

export const reducedPageVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: transitionNormal },
  exit: { opacity: 0, transition: transitionQuick },
};

export const pageVariantsBack: Variants = {
  initial: { opacity: 0, x: -10 },
  animate: { opacity: 1, x: 0, transition: pageTransitionSmooth },
  exit: { opacity: 0, x: 10, transition: { duration: MOTION_DURATIONS.normal, ease: MOTION_EASINGS.inOut } },
};

export const reducedPageVariantsBack: Variants = reducedPageVariants;

export const pageFadeVariants: Variants = {
  initial: { opacity: 0, y: 4 },
  animate: { opacity: 1, y: 0, transition: pageTransitionSmooth },
  exit: { opacity: 0, y: -4, transition: { duration: MOTION_DURATIONS.normal, ease: MOTION_EASINGS.inOut } },
};

export const reducedPageFadeVariants: Variants = reducedPageVariants;

// ─── Modal & Sheet ───────────────────────────────────────────────────────────

export const modalBackdropVariants: Variants = {
  hidden: { opacity: 0, transition: transitionQuick },
  visible: { opacity: 1, transition: transitionQuick },
  exit: { opacity: 0, transition: transitionFast },
};

export const reducedModalBackdropVariants: Variants = modalBackdropVariants;

export const modalPanelVariants: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: 12 },
  visible: { opacity: 1, scale: 1, y: 0, transition: transitionSnappy },
  exit: { opacity: 0, scale: 0.96, y: 8, transition: transitionFast },
};

export const reducedModalPanelVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: transitionQuick },
  exit: { opacity: 0, transition: transitionFast },
};

export const bottomSheetVariants: Variants = {
  hidden: { opacity: 0, y: '100%' },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: MOTION_DURATIONS.moderate, ease: MOTION_EASINGS.out },
  },
  exit: {
    opacity: 0,
    y: '100%',
    transition: { duration: MOTION_DURATIONS.normal, ease: MOTION_EASINGS.in },
  },
};

export const reducedBottomSheetVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: transitionQuick },
  exit: { opacity: 0, transition: transitionFast },
};

// ─── Cards & Controls ────────────────────────────────────────────────────────

interface InteractionProps {
  whileHover: TargetAndTransition;
  whileTap: TargetAndTransition;
  transition: Transition;
}

export const reducedInteractionProps: InteractionProps = {
  whileHover: {},
  whileTap: {},
  transition: transitionReduced,
};

export const cardHoverProps = {
  whileHover: { y: -3 },
  transition: transitionNormal,
};

export const reducedCardHoverProps = { transition: transitionReduced };

export const buttonPressProps = {
  whileHover: { scale: 1.02 },
  whileTap: { scale: 0.97 },
  transition: transitionFast,
};

export const reducedButtonPressProps: InteractionProps = reducedInteractionProps;

// ─── Stagger Lists ───────────────────────────────────────────────────────────

export const staggerContainerVariants: Variants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: MOTION_DURATIONS.quick,
      delayChildren: MOTION_DURATIONS.fast,
    },
  },
};

export const reducedStaggerContainerVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0, delayChildren: 0 } },
};

export const staggerItemVariants: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: transitionModerate },
};

export const reducedStaggerItemVariants: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: transitionNormal },
};

export const staggerFastContainer: Variants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.04,
      delayChildren: 0.02,
    },
  },
};

export const reducedStaggerFastContainer: Variants = reducedStaggerContainerVariants;

export const staggerFastItem: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: transitionSnappy },
};

export const reducedStaggerFastItem: Variants = reducedStaggerItemVariants;

export const staggerFastContainerVariants = staggerFastContainer;
export const reducedStaggerFastContainerVariants = reducedStaggerFastContainer;
export const staggerFastItemVariants = staggerFastItem;
export const reducedStaggerFastItemVariants = reducedStaggerFastItem;

// ─── Sidebar ─────────────────────────────────────────────────────────────────

export const SIDEBAR_COLLAPSED_WIDTH = 72;
export const SIDEBAR_EXPANDED_WIDTH = 256;

export const sidebarTransition: Transition = {
  duration: MOTION_DURATIONS.moderate,
  ease: MOTION_EASINGS.snappy,
};

export const reducedSidebarTransition: Transition = transitionReduced;

// ─── Variant Registry & Selectors ────────────────────────────────────────────

export const motionVariants = {
  page: { full: pageVariants, reduced: reducedPageVariants },
  pageBack: { full: pageVariantsBack, reduced: reducedPageVariantsBack },
  pageFade: { full: pageFadeVariants, reduced: reducedPageFadeVariants },
  modalBackdrop: { full: modalBackdropVariants, reduced: reducedModalBackdropVariants },
  modalPanel: { full: modalPanelVariants, reduced: reducedModalPanelVariants },
  bottomSheet: { full: bottomSheetVariants, reduced: reducedBottomSheetVariants },
  cardHover: { full: cardHoverProps, reduced: reducedCardHoverProps },
  buttonPress: { full: buttonPressProps, reduced: reducedButtonPressProps },
  staggerContainer: { full: staggerContainerVariants, reduced: reducedStaggerContainerVariants },
  staggerItem: { full: staggerItemVariants, reduced: reducedStaggerItemVariants },
  staggerFastContainer: { full: staggerFastContainer, reduced: reducedStaggerFastContainer },
  staggerFastItem: { full: staggerFastItem, reduced: reducedStaggerFastItem },
  sidebar: { full: sidebarTransition, reduced: reducedSidebarTransition },
} as const;

export type MotionVariantName = keyof typeof motionVariants;

export function selectVariants<T>(shouldReduce: boolean, full: T, reduced: T): T {
  return shouldReduce ? reduced : full;
}

export function selectVariantsByName<K extends MotionVariantName>(
  shouldReduce: boolean,
  name: K,
): (typeof motionVariants)[K]['full'] | (typeof motionVariants)[K]['reduced'] {
  return selectVariants(shouldReduce, motionVariants[name].full, motionVariants[name].reduced);
}

export function usePageTransitionVariants(direction: 'forward' | 'back' | 'tab' = 'forward'): {
  variants: Variants;
  transition: Transition;
} {
  const shouldReduce = useReducedMotion();

  const variants = selectVariantsByName(
    shouldReduce,
    direction === 'tab' ? 'pageFade' : direction === 'back' ? 'pageBack' : 'page',
  );

  return {
    variants,
    transition: selectVariants(shouldReduce, pageTransitionSmooth, transitionReduced),
  };
}
