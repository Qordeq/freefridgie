import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useActiveFridge } from '@/entities/fridge';
import { size, useTheme } from '@/shared/theme';
import { Chip, Icon, PressableScale } from '@/shared/ui';

import { FridgeSheet } from './FridgeSheet';

/**
 * Чіп на Головній: який холодильник відкрито; натиск — перемкнути / створити / приєднатися.
 * Шестерня поруч — налаштування відкритого холодильника (полиці, учасники, запрошення).
 */
export function FridgeSwitcher() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const active = useActiveFridge();
  const [open, setOpen] = useState(false);
  const shared = active !== null && !active.isPersonal;
  return (
    <View style={styles.row}>
      <Chip
        glass
        icon={shared ? 'users' : 'fridge'}
        label={active?.name ?? t('fridges.personalName')}
        trailingIcon="users"
        onPress={() => setOpen(true)}
      />
      {active ? (
        <PressableScale
          testID="fridge-settings"
          hitSlop={8}
          onPress={() => router.push({ pathname: '/fridge/[id]', params: { id: active.id } })}
          accessibilityLabel={t('fridges.settings')}
          style={[styles.gear, { backgroundColor: colors.sf, borderColor: colors.ln }]}>
          <Icon name="gear" size={size.iconSmall} color={colors.t} />
        </PressableScale>
      ) : null}
      <FridgeSheet visible={open} onClose={() => setOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  gear: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
