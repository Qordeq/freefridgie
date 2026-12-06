import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  bestShelf,
  defaultZone,
  getProductRepository,
  productProfile,
  ProductValidationError,
  type ProductValidationIssue,
} from '@/entities/product';
import { useShelves } from '@/entities/fridge';
import { useInventoryUi } from '@/features/inventory';
import { afterProductAdded } from '@/features/notifications';
import { toast } from '@/shared/ui';

import { ProductForm, type ProductFormValues } from '../components/ProductForm';
import { useAddFlow, type ProductDraft } from '../model/addFlow';

/** Нижче цієї впевненості ШІ дату підсвічуємо (SPEC §7.4). */
const MIN_CONFIDENCE = 0.7;

/**
 * «Розпізнано» / «Перевірка даних» (дизайн: isConfirm, SPEC §6 add/review): чернетка з камери,
 * позначка джерела назви, «На пакуванні: …», підсвічена дата, якщо є сумнів.
 */
export function ReviewScreen() {
  const { t } = useTranslation();
  const dispatch = useAddFlow((s) => s.dispatch);
  const showAdded = useInventoryUi((s) => s.showAdded);
  const shelves = useShelves();
  // Чернетка фіксується при відкритті: після «Зберегти» стан автомата вже інший.
  const [draft] = useState<ProductDraft | null>(() => {
    const s = useAddFlow.getState().state;
    return s.step === 'review' ? s.draft : null;
  });

  if (!draft) return <Redirect href="/add/camera" />;

  const category = draft.category ?? 'other';
  const profile = productProfile(draft.name ?? '', category);
  const zone = defaultZone(profile);
  const source = draft.name && draft.source && draft.source !== 'manual' ? draft.source : null;

  const submit = (v: ProductFormValues): ProductValidationIssue | null => {
    if (!v.name) return failed('name', t('manual.nameRequired'));
    if (!v.expiresOn) return failed('expiresOn', t('manual.dateRequired'));
    const dateFromScan = v.expiresOn === draft.expiresOn && draft.expiryKind !== null;
    try {
      const p = getProductRepository().add({
        ...v,
        barcode: draft.barcode,
        source: v.name === draft.name && draft.source ? draft.source : 'manual',
        expiryKind: dateFromScan ? draft.expiryKind : 'manual',
      });
      dispatch({ type: 'saved' });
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
      testID="review-screen"
      title={t('review.title')}
      titleIcon="check"
      initial={{
        name: draft.name ?? '',
        category,
        expiresOn: draft.expiresOn,
        quantity: draft.quantity,
        zone,
        shelf: bestShelf(profile, zone, shelves[zone]),
      }}
      nameBadge={source ? { tone: 'pk', icon: 'check', label: t(`review.sources.${source}`) } : undefined}
      nameHint={draft.name ? undefined : t('review.noName')}
      dateNote={
        draft.expiryKind === 'estimated'
          ? t('review.estimated')
          : draft.expiryRawText
            ? t('review.onPackage', { text: draft.expiryRawText })
            : undefined
      }
      dateWarn={
        draft.expiryKind === 'estimated' ||
        draft.expiryCheck !== 'ok' ||
        (draft.confidence ?? 1) < MIN_CONFIDENCE
      }
      autoOpenDate={draft.name !== null && draft.expiresOn === null}
      onBack={() => {
        dispatch({ type: 'start' });
        if (router.canGoBack()) router.back();
        else router.replace('/add/camera');
      }}
      onSubmit={submit}
    />
  );
}

function failed(issue: ProductValidationIssue, message: string): ProductValidationIssue {
  toast(message, { icon: 'alert', tone: 'er' });
  return issue;
}
