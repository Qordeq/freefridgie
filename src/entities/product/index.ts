export {
  bestShelf,
  defaultZone,
  detectKind,
  guessCategory,
  isGoodShelf,
  productProfile,
  PRODUCT_KINDS,
  type ProductGlyph,
  type ProductKind,
  type ProductProfile,
} from './model/catalog';
export {
  daysLeft,
  freshnessOfDays,
  freshnessView,
  getFreshness,
  needsAttention,
  type Freshness,
  type FreshnessLabel,
  type FreshnessTone,
  type FreshnessView,
} from './model/freshness';
export { productsInScope, type ProductScope } from './model/scope';
export * from './model/types';
export {
  createProductRepository,
  ProductValidationError,
  type FridgeScope,
  type NameSuggestion,
  type ProductRepository,
  type ProductValidationIssue,
} from './repository/createProductRepository';
export { getProductRepository } from './repository/productRepository';
export { useActiveProducts, useAllActiveProducts } from './hooks/useActiveProducts';
export { useProduct } from './hooks/useProduct';
export { ProductCard } from './ui/ProductCard';
export { ProductRow } from './ui/ProductRow';
export { useProductView, type ProductView } from './ui/useProductView';
