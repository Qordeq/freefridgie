import type { Recipe, RecipeProduct } from '@/entities/recipe';

/** Запит до генерації (SPEC §8.5). */
export type RecipeRequest = {
  products: RecipeProduct[];
  pantry: string[];
  maxMissing: number;
  maxTimeMinutes: number;
  /** Назви вже показаних страв («Інші варіанти»). */
  exclude: string[];
};

/** SPEC §10.1. */
export interface RecipeProvider {
  suggest(input: RecipeRequest): Promise<Recipe[]>;
}

/** unavailable — бекенд не налаштовано; limit — денний ліміт (429); busy — ШІ перевантажений (503). */
export type RecipeFailure = 'unavailable' | 'limit' | 'busy' | 'server' | 'network';

export class RecipeError extends Error {
  constructor(readonly kind: RecipeFailure) {
    super(`recipes: ${kind}`);
    this.name = 'RecipeError';
  }
}

export const failureOf = (e: unknown): RecipeFailure => (e instanceof RecipeError ? e.kind : 'server');
