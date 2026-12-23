import type { Fridge } from '@/entities/fridge';

import { productsInScope } from '../scope';
import type { Product } from '../types';

jest.mock('@/entities/fridge', () => jest.requireActual('@/entities/fridge/model/owners'));

const fridges = [
  { id: 'home', isPersonal: true },
  { id: 'dorm', isPersonal: false },
] as Fridge[];
const product = (
  id: string,
  fridgeId: string | null,
  addedBy: string | null,
  updatedAt: string | null = 't',
) => ({ id, fridgeId, addedBy, updatedAt }) as Product;

const products = [
  product('особистий', 'home', null),
  product('мій спільний', 'dorm', 'me'),
  product('щойно доданий', 'dorm', null, null),
  product('чужий', 'dorm', 'olia'),
];
const ids = (list: Product[]) => list.map((p) => p.id);

describe('productsInScope', () => {
  it('усі → нічого не відкидає', () => {
    expect(ids(productsInScope(products, 'all', fridges, 'me'))).toEqual(ids(products));
  });

  it('лише мої → особистий холодильник і додане мною в спільному', () => {
    expect(ids(productsInScope(products, 'mine', fridges, 'me'))).toEqual([
      'особистий',
      'мій спільний',
      'щойно доданий',
    ]);
  });
});
