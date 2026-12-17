import { useSyncExternalStore } from 'react';

let notificationPollingPaused = false;
const listeners = new Set<() => void>();

function emitChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function pauseNotificationPolling(): void {
  if (notificationPollingPaused) return;
  notificationPollingPaused = true;
  emitChange();
}

export function resumeNotificationPolling(): void {
  if (!notificationPollingPaused) return;
  notificationPollingPaused = false;
  emitChange();
}

export function isNotificationPollingPaused(): boolean {
  return notificationPollingPaused;
}

export function subscribeNotificationPolling(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useIsNotificationPollingPaused(): boolean {
  return useSyncExternalStore(
    subscribeNotificationPolling,
    isNotificationPollingPaused,
    () => false,
  );
}

function subscribeVisibility(listener: () => void): () => void {
  if (typeof document === 'undefined') return () => {};
  document.addEventListener('visibilitychange', listener);
  return () => {
    document.removeEventListener('visibilitychange', listener);
  };
}

function getVisibilitySnapshot(): boolean {
  if (typeof document === 'undefined') return true;
  return document.visibilityState !== 'hidden';
}

export function useIsDocumentVisible(): boolean {
  return useSyncExternalStore(subscribeVisibility, getVisibilitySnapshot, () => true);
}
