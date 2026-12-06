import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, Share, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { useAccount } from '@/features/account';
import { MAX_FRIDGE_NAME, useFridgeMembers, useFridges } from '@/entities/fridge';
import { fixed, useTheme } from '@/shared/theme';
import {
  AppText,
  Button,
  EmptyState,
  FieldRow,
  Glass,
  HeaderRow,
  HeaderSpacer,
  IconButton,
  Pill,
  Screen,
  ScreenTitle,
  SearchField,
  SectionHeader,
  Spinner,
  Tile,
  toast,
} from '@/shared/ui';

import { LayoutEditor } from '../components/LayoutEditor';
import { createInvite, leaveFridge, renameFridge } from '../model/fridgeApi';
import { inviteLink } from '../model/invite';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Спільний холодильник: назва, учасники, запрошення кодом / QR, вихід. */
export function FridgeScreen({ id }: { id: string }) {
  const { t } = useTranslation();
  const { fridges, loaded } = useFridges();
  const fridge = fridges.find((f) => f.id === id) ?? null;

  if (!fridge) {
    return (
      <Screen noBar bottom={20} testID="fridge-screen">
        <HeaderRow>
          <IconButton icon="back" label={t('fridges.back')} onPress={goBack} />
          <HeaderSpacer />
        </HeaderRow>
        {loaded ? <EmptyState icon="fridge" title={t('fridges.notFound')} /> : null}
      </Screen>
    );
  }
  return (
    <FridgeDetails id={fridge.id} name={fridge.name} personal={fridge.isPersonal} layout={fridge.layout} />
  );
}

function FridgeDetails({
  id,
  name: initial,
  personal,
  layout,
}: {
  id: string;
  name: string;
  personal: boolean;
  layout: string | null;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const account = useAccount();
  const members = useFridgeMembers(id);
  const [name, setName] = useState(initial);
  const [code, setCode] = useState<string | null>(null);
  const [codeError, setCodeError] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (personal) return;
    let alive = true;
    void createInvite(id).then((res) => {
      if (!alive) return;
      if (res.ok) setCode(res.value);
      else setCodeError(true);
    });
    return () => {
      alive = false;
    };
  }, [id, personal]);

  const changed = name.trim() !== initial && name.trim().length > 0;
  const rename = async () => {
    if (!changed || busy) return;
    setBusy(true);
    const res = await renameFridge(id, name);
    setBusy(false);
    toast(
      res.ok ? t('fridges.renamed') : t(`fridges.errors.${res.error}`),
      res.ok ? { icon: 'check' } : { icon: 'alert', tone: 'er' },
    );
  };

  const share = () => {
    if (!code) return;
    void Share.share({ message: t('fridges.shareMessage', { name: initial, code, link: inviteLink(code) }) });
  };

  const leave = () =>
    Alert.alert(t('fridges.leaveTitle', { name: initial }), t('fridges.leaveText'), [
      { text: t('fridges.cancel'), style: 'cancel' },
      {
        text: t('fridges.leave'),
        style: 'destructive',
        onPress: () => {
          void leaveFridge(id).then((res) => {
            if (!res.ok) return toast(t(`fridges.errors.${res.error}`), { icon: 'alert', tone: 'er' });
            toast(t('fridges.left', { name: initial }), { icon: 'out' });
            goBack();
          });
        },
      },
    ]);

  return (
    <Screen noBar bottom={20} testID="fridge-screen">
      <HeaderRow>
        <IconButton icon="back" label={t('fridges.back')} onPress={goBack} testID="fridge-back" />
        <HeaderSpacer />
      </HeaderRow>
      <ScreenTitle icon={personal ? 'fridge' : 'users'} title={initial} />
      <ScrollView
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <SearchField
              value={name}
              onChangeText={setName}
              placeholder={t('fridges.namePlaceholder')}
              icon="pen"
              maxLength={MAX_FRIDGE_NAME}
              onSubmit={() => void rename()}
              testID="fridge-name"
            />
          </View>
          {changed ? (
            <IconButton
              icon="check"
              label={t('fridges.rename')}
              onPress={() => void rename()}
              testID="fridge-rename"
            />
          ) : null}
        </View>

        <LayoutEditor fridgeId={id} layout={layout} />

        {!personal ? (
          <>
            <SectionHeader icon="qr">{t('fridges.invite')}</SectionHeader>
            <Glass style={styles.invite}>
              {code ? (
                <>
                  <View style={styles.qr}>
                    <QRCode
                      value={inviteLink(code)}
                      size={168}
                      color="#000000"
                      backgroundColor={fixed.white}
                    />
                  </View>
                  <AppText weight="bold" size={28} style={styles.code} selectable testID="fridge-code">
                    {code}
                  </AppText>
                  <AppText variant="muted" style={styles.center}>
                    {t('fridges.inviteHint')}
                  </AppText>
                  <View style={styles.btnRow}>
                    <Button
                      icon="share"
                      height={48}
                      textSize={15}
                      label={t('fridges.share')}
                      onPress={share}
                    />
                  </View>
                </>
              ) : codeError ? (
                <AppText variant="muted" style={styles.center}>
                  {t('fridges.inviteOffline')}
                </AppText>
              ) : (
                <Spinner color={colors.ac} />
              )}
            </Glass>
          </>
        ) : null}

        <SectionHeader icon="users">{t('fridges.members', { count: members.length })}</SectionHeader>
        {members.map((m) => (
          <FieldRow key={m.userId}>
            <Tile icon="user" rounded />
            <AppText weight="bold" style={styles.flex} numberOfLines={1}>
              {m.displayName}
              {m.userId === account?.id ? ` ${t('fridges.you')}` : ''}
            </AppText>
            {m.role === 'owner' ? <Pill tone="pk" small label={t('fridges.owner')} /> : null}
          </FieldRow>
        ))}

        {!personal ? (
          <View style={styles.btnRow}>
            <Button
              ghost
              icon="out"
              height={48}
              textSize={15}
              label={t('fridges.leave')}
              onPress={leave}
              testID="fridge-leave"
            />
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: 10, paddingBottom: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  invite: { padding: 16, gap: 10, alignItems: 'center' },
  qr: { padding: 12, borderRadius: 16, backgroundColor: fixed.white },
  code: { letterSpacing: 6 },
  center: { textAlign: 'center' },
  btnRow: { flexDirection: 'row', alignSelf: 'stretch' },
});
