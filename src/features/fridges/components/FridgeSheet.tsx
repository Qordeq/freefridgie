import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useIsRegistered } from '@/features/account';
import {
  MAX_FRIDGE_NAME,
  useActiveFridge,
  useActiveFridgeStore,
  useFridges,
  type Fridge,
} from '@/entities/fridge';
import { useTheme } from '@/shared/theme';
import { AppText, Button, Glass, Icon, PressableScale, SearchField, Sheet, toast } from '@/shared/ui';

import { createSharedFridge } from '../model/fridgeApi';

/** Перемикання холодильників + створення спільного / приєднання за кодом (доповнення в стилі дизайну). */
export function FridgeSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const { fridges } = useFridges();
  const active = useActiveFridge();
  const setActive = useActiveFridgeStore((s) => s.setActive);
  const registered = useIsRegistered();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const close = () => {
    setCreating(false);
    setName('');
    onClose();
  };
  const go = (path: '/join' | '/auth') => {
    close();
    router.push(path);
  };
  const create = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    const res = await createSharedFridge(name);
    setBusy(false);
    if (!res.ok) {
      toast(t(`fridges.errors.${res.error}`), { icon: 'alert', tone: 'er' });
      return;
    }
    toast(t('fridges.created', { name: name.trim() }), { icon: 'users' });
    close();
    router.push({ pathname: '/fridge/[id]', params: { id: res.value } });
  };

  return (
    <Sheet visible={visible} onClose={close} title={t('fridges.title')} icon="fridge" testID="fridge-sheet">
      <View style={styles.list}>
        {fridges.map((f) => (
          <FridgeOption
            key={f.id}
            fridge={f}
            on={f.id === active?.id}
            onPress={() => {
              setActive(f.isPersonal ? null : f.id);
              close();
            }}
            onManage={
              f.isPersonal
                ? undefined
                : () => {
                    close();
                    router.push({ pathname: '/fridge/[id]', params: { id: f.id } });
                  }
            }
          />
        ))}
      </View>

      {!registered ? (
        <>
          <AppText variant="muted">{t('fridges.needAccount')}</AppText>
          <View style={styles.btns}>
            <Button icon="user" height={48} textSize={15} label={t('auth.cta')} onPress={() => go('/auth')} />
          </View>
        </>
      ) : creating ? (
        <>
          <SearchField
            value={name}
            onChangeText={setName}
            placeholder={t('fridges.namePlaceholder')}
            icon="fridge"
            maxLength={MAX_FRIDGE_NAME}
            autoFocus
            onSubmit={() => void create()}
            testID="fridge-new-name"
          />
          <View style={styles.btns}>
            <Button
              ghost
              height={48}
              textSize={15}
              label={t('fridges.cancel')}
              onPress={() => setCreating(false)}
            />
            <Button
              icon="check"
              height={48}
              textSize={15}
              label={t('fridges.create')}
              disabled={!name.trim() || busy}
              onPress={() => void create()}
              testID="fridge-create"
            />
          </View>
        </>
      ) : (
        <View style={styles.btns}>
          <Button
            ghost
            icon="qr"
            height={48}
            textSize={15}
            label={t('fridges.join')}
            onPress={() => go('/join')}
            testID="fridge-join"
          />
          <Button
            icon="plus"
            height={48}
            textSize={15}
            label={t('fridges.new')}
            onPress={() => setCreating(true)}
            testID="fridge-new"
          />
        </View>
      )}
    </Sheet>
  );
}

function FridgeOption({
  fridge,
  on,
  onPress,
  onManage,
}: {
  fridge: Fridge;
  on: boolean;
  onPress: () => void;
  onManage?: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Glass style={[styles.option, on && { borderColor: colors.ac }]}>
      <PressableScale
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        accessibilityLabel={fridge.name}
        scaleTo={0.97}
        style={styles.optionMain}
        testID={`fridge-option-${fridge.name}`}>
        <Icon name={fridge.isPersonal ? 'fridge' : 'users'} color={on ? colors.ac : colors.tm} />
        <View style={styles.flex}>
          <AppText weight="bold" numberOfLines={1}>
            {fridge.name}
          </AppText>
          <AppText variant="muted">{t(fridge.isPersonal ? 'fridges.personal' : 'fridges.shared')}</AppText>
        </View>
        {on ? <Icon name="check" color={colors.ac} /> : null}
      </PressableScale>
      {onManage ? (
        <PressableScale
          onPress={onManage}
          hitSlop={8}
          accessibilityLabel={`${t('fridges.manage')}: ${fridge.name}`}
          style={styles.manage}
          testID={`fridge-manage-${fridge.name}`}>
          <Icon name="gear" size={20} color={colors.tm} />
        </PressableScale>
      ) : null}
    </Glass>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: 8 },
  btns: { flexDirection: 'row', gap: 8 },
  option: { flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 6, borderWidth: 1 },
  optionMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  manage: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
