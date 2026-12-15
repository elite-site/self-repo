import { logger } from '../utils/logger';

const MUTATION_ACTIONS = new Set([
  'create',
  'createMany',
  'update',
  'updateMany',
  'upsert',
  'delete',
  'deleteMany',
]);

export type ModelMutationListener = (model: string, action: string) => void;
const modelMutationListeners = new Map<string, Set<ModelMutationListener>>();

/**
 * Registers a callback invoked after any successful Prisma write on the given
 * model names. Kept in its own module so infrastructure/module mocks of `prisma`
 * stay decoupled from cache-invalidation listeners.
 */
export function onPrismaModelMutation(
  models: string[],
  listener: ModelMutationListener,
): () => void {
  for (const model of models) {
    let set = modelMutationListeners.get(model);
    if (!set) {
      set = new Set();
      modelMutationListeners.set(model, set);
    }
    set.add(listener);
  }
  return () => {
    for (const model of models) {
      modelMutationListeners.get(model)?.delete(listener);
    }
  };
}

export function notifyModelMutation(model: string | undefined, action: string): void {
  if (!model || !MUTATION_ACTIONS.has(action)) return;
  const listeners = modelMutationListeners.get(model);
  if (!listeners || listeners.size === 0) return;
  for (const listener of listeners) {
    try {
      listener(model, action);
    } catch (err) {
      logger.warn('[Prisma MUTATION HOOK] Listener failed', { model, action, err });
    }
  }
}
