import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  getFridgeRepository,
  LAYOUT_LIMITS,
  parseLayout,
  shelvesForLayout,
  type FridgeLayout,
} from '@/entities/fridge';
import { AppText, FieldRow, SectionHeader, Stepper, Tile, Toggle } from '@/shared/ui';

/**
 * Налаштування полиць холодильника: кількість полиць, дверцята, шухляди морозилки.
 * Зберігається одразу (локально), на сервер іде синхронізацією — видно всім учасникам.
 */
export function LayoutEditor({ fridgeId, layout: raw }: { fridgeId: string; layout: string | null }) {
  const { t } = useTranslation();
  const layout = parseLayout(raw);
  const { shelves, drawers } = LAYOUT_LIMITS;
  const set = (patch: Partial<FridgeLayout>) =>
    getFridgeRepository().setLayout(fridgeId, { ...layout, ...patch });
  const zones = shelvesForLayout(layout);
  const preview = [...zones.fridge, ...zones.freezer].map((s) => t(`shelves.${s}`)).join(' · ');

  return (
    <View style={styles.wrap} testID="layout-editor">
      <SectionHeader icon="fridge">{t('fridges.layout')}</SectionHeader>
      <FieldRow>
        <Tile icon="fridge" />
        <View style={styles.flex}>
          <AppText variant="muted">{t('fridges.shelves')}</AppText>
          <AppText weight="bold" testID="layout-shelves">
            {layout.shelves}
          </AppText>
        </View>
        <Stepper
          lessLabel={t('settings.less')}
          moreLabel={t('settings.more')}
          onMinus={() => set({ shelves: Math.max(shelves.min, layout.shelves - 1) })}
          onPlus={() => set({ shelves: Math.min(shelves.max, layout.shelves + 1) })}
        />
      </FieldRow>
      <FieldRow>
        <Tile icon="box" />
        <AppText style={styles.flex}>{t('fridges.door')}</AppText>
        <Toggle value={layout.door} onChange={(door) => set({ door })} label={t('fridges.door')} />
      </FieldRow>
      <FieldRow>
        <Tile icon="snow" />
        <View style={styles.flex}>
          <AppText variant="muted">{t('fridges.drawers')}</AppText>
          <AppText weight="bold" testID="layout-drawers">
            {layout.drawers}
          </AppText>
        </View>
        <Stepper
          lessLabel={t('settings.less')}
          moreLabel={t('settings.more')}
          onMinus={() => set({ drawers: Math.max(drawers.min, layout.drawers - 1) })}
          onPlus={() => set({ drawers: Math.min(drawers.max, layout.drawers + 1) })}
        />
      </FieldRow>
      <AppText variant="muted">{preview}</AppText>
      <AppText variant="muted" size={12}>
        {t('fridges.layoutHint')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  flex: { flex: 1 },
});
