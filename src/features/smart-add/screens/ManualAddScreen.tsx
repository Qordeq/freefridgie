import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import {
  CATEGORIES,
  getProductRepository,
  ProductValidationError,
  type Category,
  type ProductValidationIssue,
} from '@/entities/product';
import { useInventoryUi } from '@/features/inventory';
import { afterProductAdded } from '@/features/notifications';
import { normalizeBarcode, parseIsoDate } from '@/shared/lib';
import { toast } from '@/shared/ui';

import { ProductForm, type ProductFormValues } from '../components/ProductForm';

/**
 * Ручне додавання (SPEC §6 add/manual): без інтернету, працює завжди.
 * З камери (offline / «Вручну») приходить чернетка: barcode, name, category, expiresOn.
 */
export function ManualAddScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{
    barcode?: string;
    name?: string;
    category?: string;
    expiresOn?: string;
  }>();
  const { barcode } = params;
  const showAdded = useInventoryUi((s) => s.showAdded);
  const code = normalizeBarcode(barcode);
  // Якщо штрихкод уже є в історії — підставити назву й категорію (SPEC §7.3).
  const known = code ? getProductRepository().findLatestByBarcode(code) : null;

  const submit = (v: ProductFormValues): ProductValidationIssue | null => {
    if (!v.name) return failed('name', t('manual.nameRequired'));
    if (!v.expiresOn) return failed('expiresOn', t('manual.dateRequired'));
    try {
      const p = getProductRepository().add({
        ...v,
        barcode: code,
        source: known ? 'local' : 'manual',
        expiryKind: 'manual',
      });
      showAdded(p.id, p.zone);
      toast(t('product.added', { name: p.name }));
      router.dismissTo('/');
      void afterProductAdded(p).catch((e: unknown) => console.error('[notifications] after add', e));
      return null;
    } catch (e) {
      if (e instanceof ProductValidationError) return failed(e.issue, t('manual.saveFailed'));
      throw e;
    }
  };

  return (
    <ProductForm
      testID="manual-screen"
      title={t('manual.title')}
      titleIcon="plus"
      initial={{
        name: params.name ?? known?.name,
        category: asCategory(params.category) ?? known?.category,
        expiresOn: parseIsoDate(params.expiresOn) ? params.expiresOn : undefined,
      }}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      onSubmit={submit}
    />
  );
}

function failed(issue: ProductValidationIssue, message: string): ProductValidationIssue {
  toast(message, { icon: 'alert', tone: 'er' });
  return issue;
}

const asCategory = (v: string | undefined): Category | undefined => CATEGORIES.find((c) => c === v);
