export { OnboardingStudioPage } from './pages/OnboardingStudioPage';
export { onboardingApi } from './api';
export { useOnboarding, type UseOnboardingReturn, type GithubSyncOutcome } from './hooks/useOnboarding';
export {
  useMascotState,
  deriveMascotState,
  getMascotGreeting,
  getIntentReaction,
  INACTIVITY_SLEEP_MS,
} from './hooks/useMascotState';
export * from './components';
export * from './types';
