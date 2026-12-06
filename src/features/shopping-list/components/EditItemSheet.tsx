import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, SearchField, Sheet } from '@/shared/ui';

import type { ShoppingItem } from '../model/createShoppingRepository';

/**
 * Редагування пункту списку покупок (доповнення в стилі дизайну): назва, «скільки купити», видалення.
 * Монтується з key={item.id}, тож поля щоразу заповнюються з вибраного пункту.
 */
export function EditItemSheet({
  item,
  onSave,
  onDelete,
  onClose,
}: {
  item: ShoppingItem | null;
  onSave: (patch: { name: string; note: string }) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(item?.name ?? '');
  const [note, setNote] = useState(item?.note ?? '');
  const empty = name.trim().length === 0;

  return (
    <Sheet
      visible={item !== null}
      onClose={onClose}
      title={t('shopping.editTitle')}
      icon="pen"
      testID="shopping-edit">
      <View style={styles.field}>
        <AppText variant="muted" weight="bold">
          {t('shopping.name')}
        </AppText>
        <SearchField
          value={name}
          onChangeText={setName}
          placeholder={t('shopping.placeholder')}
          icon="cart"
          testID="shopping-edit-name"
        />
      </View>
      <View style={styles.field}>
        <AppText variant="muted" weight="bold">
          {t('shopping.note')}
        </AppText>
        <SearchField
          value={note}
          onChangeText={setNote}
          placeholder={t('shopping.notePlaceholder')}
          icon="tag"
          onSubmit={() => !empty && onSave({ name, note })}
          testID="shopping-edit-note"
        />
      </View>
      <View style={styles.btns}>
        <Button
          ghost
          icon="trash"
          height={48}
          textSize={15}
          label={t('shopping.delete')}
          onPress={onDelete}
          testID="shopping-edit-delete"
        />
        <Button
          icon="check"
          height={48}
          textSize={15}
          label={t('shopping.save')}
          disabled={empty}
          onPress={() => onSave({ name, note })}
          testID="shopping-edit-save"
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  btns: { flexDirection: 'row', gap: 8 },
});
