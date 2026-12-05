import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Chip, EmptyState, HeaderRow, Screen, ScreenTitle, Segmented } from '@/shared/ui';

import { StatTile } from '../components/StatTile';

type Zone = 'fridge' | 'freezer';

/**
 * Головна «Продукти» (дизайн: isFridge).
 * Етап 1: каркас екрана (шапка, статистика, перемикач зон, порожній стан).
 * Полиці з реальними продуктами, пошук і перетягування — етап 3.
 */
export function InventoryScreen() {
  const { t } = useTranslation();
  const [zone, setZone] = useState<Zone>('fridge');
  const counts = { total: 0, expired: 0, soon: 0, fresh: 0, fridge: 0, freezer: 0 };

  return (
    <Screen testID="inventory-screen">
      <HeaderRow>
        <ScreenTitle icon="fridge" title={t('inventory.title')} />
        <Chip glass icon="box" label={String(counts.total)} />
      </HeaderRow>
      <View style={styles.stats}>
        <StatTile tone="pr" icon="alert" value={counts.expired} label={t('inventory.statExpired')} />
        <StatTile tone="py" icon="clock" value={counts.soon} label={t('inventory.statSoon')} />
        <StatTile tone="pk" icon="leaf" value={counts.fresh} label={t('inventory.statFresh')} />
      </View>
      <Segmented<Zone>
        value={zone}
        onChange={setZone}
        options={[
          { value: 'fridge', label: `${t('inventory.fridge')} ${counts.fridge}`, icon: 'fridge' },
          { value: 'freezer', label: `${t('inventory.freezer')} ${counts.freezer}`, icon: 'snow' },
        ]}
      />
      <EmptyState
        icon="cam"
        title={t('inventory.emptyTitle')}
        text={t('inventory.emptyText')}
        action={{ label: t('tabs.addPhoto'), icon: 'cam', onPress: () => router.push('/add/camera') }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: 8 },
});
