import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import {
  getProductRepository,
  ProductValidationError,
  useProduct,
  type ProductValidationIssue,
} from '@/entities/product';
import { toast } from '@/shared/ui';

import { ProductForm, type ProductFormValues } from '../components/ProductForm';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Редагування продукту (тап на назву на екрані продукту) — та сама форма, що й «Розпізнано». */
export function EditProductScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { product, loaded } = useProduct(id);
  if (!loaded || !product) return null;

  const submit = (v: ProductFormValues): ProductValidationIssue | null => {
    const fail = (issue: ProductValidationIssue, message: string) => {
      toast(message, { icon: 'alert', tone: 'er' });
      return issue;
    };
    if (!v.name) return fail('name', t('manual.nameRequired'));
    if (!v.expiresOn) return fail('expiresOn', t('manual.dateRequired'));
    try {
      getProductRepository().update(product.id, v);
      goBack();
      return null;
    } catch (e) {
      if (e instanceof ProductValidationError) return fail(e.issue, t('manual.saveFailed'));
      throw e;
    }
  };

  return (
    <ProductForm
      key={product.id}
      testID="edit-screen"
      title={t('manual.editTitle')}
      titleIcon="tag"
      lockedChoice
      initial={product}
      onBack={goBack}
      onSubmit={submit}
    />
  );
}
