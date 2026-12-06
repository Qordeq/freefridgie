import { storage } from '@/services/storage/mmkv';

import {
  allCachedRecipes,
  CACHE_LIMIT,
  clearRecipeCache,
  readCache,
  readLatestCache,
  writeCache,
} from '../model/recipeCache';
import { recipe } from '../__fixtures__/recipes';

beforeEach(() => clearRecipeCache());

describe('кеш рецептів у MMKV', () => {
  it('зберігає й читає за ключем', () => {
    writeCache('k1', [recipe('a')], 1000);
    expect(readCache('k1')).toEqual({ key: 'k1', recipes: [recipe('a')], savedAt: 1000 });
    expect(readCache('nope')).toBeNull();
  });

  it(`тримає лише останні ${CACHE_LIMIT} ключів`, () => {
    for (let i = 1; i <= CACHE_LIMIT + 2; i++) writeCache(`k${i}`, [recipe(`r${i}`)]);
    expect(readCache('k1')).toBeNull();
    expect(readCache('k2')).toBeNull();
    expect(storage.getString('recipes:k1')).toBeUndefined();
    expect(readCache(`k${CACHE_LIMIT + 2}`)).not.toBeNull();
    expect(allCachedRecipes()).toHaveLength(CACHE_LIMIT);
  });

  it('readLatestCache — найсвіжіший запис (offline)', () => {
    writeCache('k1', [recipe('a')]);
    writeCache('k2', [recipe('b')]);
    writeCache('k1', [recipe('c')]);
    expect(readLatestCache()?.recipes.map((r) => r.id)).toEqual(['c']);
  });

  it('пошкоджений JSON не ламає застосунок', () => {
    storage.set('recipes:keys', '{oops');
    expect(readLatestCache()).toBeNull();
    writeCache('k1', [recipe('a')]);
    expect(readLatestCache()?.key).toBe('k1');
  });
});
