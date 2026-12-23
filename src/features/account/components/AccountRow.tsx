import { format } from 'date-fns/format';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/shared/theme';
import { AppText, Button, FieldRow, Icon, SearchField, Sheet, Tile, toast } from '@/shared/ui';

import { useAccount } from '../hooks/useAccount';
import { signOut, updateDisplayName } from '../model/auth';
import { syncNow, useSyncStore } from '../model/syncService';

const SIGN_OUT_SYNC_MS = 10_000;

/** Синхронізувати перед виходом; false — не вдалося або задовго. */
const syncBeforeSignOut = (): Promise<boolean> =>
  Promise.race([
    syncNow(),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), SIGN_OUT_SYNC_MS)),
  ]);

/** Перший рядок профілю: «Анонімно» → вхід, або ім'я / пошта → панель акаунта. */
export function AccountRow() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const account = useAccount();
  const [open, setOpen] = useState(false);
  const registered = account !== null && !account.isAnonymous;

  const title = registered ? (account.name ?? t('settings.account')) : t('settings.account');
  const hint = registered ? (account.email ?? '') : t('settings.anonymous');

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${hint}`}
        onPress={() => (registered ? setOpen(true) : router.push('/auth'))}
        testID="settings-account">
        <FieldRow>
          <Tile icon="user" size={52} rounded />
          <View style={styles.flex}>
            <AppText weight="bold">{title}</AppText>
            <AppText variant="muted" numberOfLines={1}>
              {hint}
            </AppText>
            {!registered ? (
              <AppText color={colors.ac} weight="bold">
                {t('auth.cta')}
              </AppText>
            ) : null}
          </View>
          <Icon name="back" color={colors.tm} style={styles.chevron} />
        </FieldRow>
      </Pressable>
      {registered && open ? (
        <AccountSheet name={account.name ?? ''} email={account.email} onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
}

function AccountSheet({
  name: initial,
  email,
  onClose,
}: {
  name: string;
  email: string | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(initial);
  const status = useSyncStore((s) => s.status);
  const last = useSyncStore((s) => s.lastSyncedAt);

  const syncLabel =
    status === 'syncing'
      ? t('account.syncing')
      : status === 'error'
        ? t('account.syncError')
        : last
          ? t('account.syncedAt', {
              time: format(new Date(last), 'HH:mm'),
            })
          : t('account.notSynced');

  const saveName = async () => {
    if (name.trim() === initial || !name.trim()) return;
    const ok = await updateDisplayName(name);
    toast(
      t(ok ? 'account.nameSaved' : 'account.nameError'),
      ok ? { icon: 'check' } : { icon: 'alert', tone: 'er' },
    );
    if (ok) void syncNow();
  };

  const leave = async () => {
    onClose();
    await signOut();
    toast(t('account.signedOut'), { icon: 'out' });
  };

  // Вихід стирає локальні дані, тож спершу відправляємо останні зміни на сервер.
  const logout = async () => {
    if (await syncBeforeSignOut()) return leave();
    Alert.alert(t('account.signOutUnsynced'), t('account.signOutUnsyncedText'), [
      { text: t('fridges.cancel'), style: 'cancel' },
      { text: t('account.signOut'), style: 'destructive', onPress: () => void leave() },
    ]);
  };

  return (
    <Sheet visible onClose={onClose} title={t('account.title')} icon="user" testID="account-sheet">
      {email ? <AppText variant="muted">{email}</AppText> : null}
      <View style={styles.field}>
        <AppText variant="muted" weight="bold">
          {t('account.name')}
        </AppText>
        <SearchField
          value={name}
          onChangeText={setName}
          placeholder={t('auth.name')}
          icon="user"
          maxLength={40}
          autoCapitalize="words"
          onSubmit={() => void saveName()}
          testID="account-name"
        />
      </View>
      <AppText variant="muted">{syncLabel}</AppText>
      <View style={styles.btns}>
        <Button
          ghost
          icon="out"
          height={48}
          textSize={15}
          label={t('account.signOut')}
          onPress={() => void logout()}
          testID="account-signout"
        />
        <Button
          icon="sync"
          height={48}
          textSize={15}
          label={name.trim() !== initial && name.trim() ? t('account.save') : t('account.syncNow')}
          disabled={status === 'syncing'}
          onPress={() => void (name.trim() !== initial && name.trim() ? saveName() : syncNow())}
          testID="account-primary"
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  chevron: { transform: [{ rotate: '180deg' }] },
  field: { gap: 6 },
  btns: { flexDirection: 'row', gap: 8 },
});
