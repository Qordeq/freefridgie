import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { Owner } from '@/entities/product';
import { fontSize, radius, size, useTheme } from '@/shared/theme';
import { AppText, Button, PressableScale, Sheet } from '@/shared/ui';

const OWNERS: Owner[] = [0, 1, 2, 3];

/** Шит «Чужий продукт»: вибір власника (.ow) + «Додати» / «Скасувати». */
export function ForeignSheet({
  visible,
  onClose,
  onAdd,
}: {
  visible: boolean;
  onClose: () => void;
  onAdd: (owner: Owner) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [owner, setOwner] = useState<Owner>(0);

  return (
    <Sheet visible={visible} onClose={onClose} title={t('foreign.title')} icon="user" testID="foreign-sheet">
      <AppText variant="muted">{t('foreign.description')}</AppText>
      <View style={styles.hs}>
        {OWNERS.map((o) => {
          const on = o === owner;
          return (
            <PressableScale
              key={o}
              onPress={() => setOwner(o)}
              accessibilityLabel={t(`foreign.owners.${o}`)}
              style={[
                styles.ow,
                on
                  ? { backgroundColor: colors.ac, borderColor: 'transparent' }
                  : { backgroundColor: colors.sf, borderColor: colors.ln },
              ]}>
              <AppText weight="bold" size={fontSize.seg} color={on ? colors.onb : colors.t}>
                {t(`foreign.owners.${o}`)}
              </AppText>
            </PressableScale>
          );
        })}
      </View>
      <View style={styles.btns}>
        <Button label={t('foreign.add')} height={48} textSize={15} onPress={() => onAdd(owner)} />
        <Button label={t('foreign.cancel')} ghost height={48} textSize={15} onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  hs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ow: {
    height: size.owner,
    paddingHorizontal: 14,
    borderRadius: radius.owner,
    borderWidth: 1,
    justifyContent: 'center',
  },
  btns: { flexDirection: 'row', gap: 8 },
});
