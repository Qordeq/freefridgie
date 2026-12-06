import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useIsRegistered } from '@/features/account';
import { useTheme } from '@/shared/theme';
import {
  AppText,
  Button,
  HeaderRow,
  HeaderSpacer,
  IconButton,
  Screen,
  ScreenTitle,
  SearchField,
  toast,
} from '@/shared/ui';

import { joinFridge } from '../model/fridgeApi';
import { INVITE_CODE_LENGTH, normalizeCode, parseInviteCode } from '../model/invite';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Приєднання до спільного холодильника: код із 6 символів або QR (також відкривається з посилання). */
export function JoinScreen({ initialCode }: { initialCode?: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const registered = useIsRegistered();
  const [code, setCode] = useState(initialCode ? normalizeCode(initialCode) : '');
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const scanned = useRef(false);

  const join = async (raw: string) => {
    const parsed = parseInviteCode(raw);
    if (!parsed) return setError(t('fridges.errors.invalid_code'));
    if (busy) return;
    setBusy(true);
    setError(null);
    const res = await joinFridge(parsed);
    setBusy(false);
    if (!res.ok) return setError(t(`fridges.errors.${res.error}`));
    toast(t('fridges.joined'), { icon: 'users' });
    router.replace('/');
  };

  const startScan = async () => {
    if (!permission?.granted) {
      const p = await requestPermission();
      if (!p.granted) return toast(t('fridges.cameraBlocked'), { icon: 'alert', tone: 'er' });
    }
    scanned.current = false;
    setScanning(true);
  };

  const onScan = ({ data }: BarcodeScanningResult) => {
    if (scanned.current) return;
    const parsed = parseInviteCode(data);
    if (!parsed) return;
    scanned.current = true;
    setScanning(false);
    setCode(parsed);
    void join(parsed);
  };

  return (
    <Screen noBar bottom={20} testID="join-screen">
      <HeaderRow>
        <IconButton icon="back" label={t('fridges.back')} onPress={goBack} testID="join-back" />
        <HeaderSpacer />
      </HeaderRow>
      <ScreenTitle icon="qr" title={t('fridges.joinTitle')} />
      <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
        {!registered ? (
          <>
            <AppText variant="muted">{t('fridges.needAccount')}</AppText>
            <View style={styles.row}>
              <Button icon="user" height={52} label={t('auth.cta')} onPress={() => router.push('/auth')} />
            </View>
          </>
        ) : (
          <>
            <AppText variant="muted">{t('fridges.joinHint')}</AppText>
            {scanning ? (
              <View style={[styles.camera, { borderColor: colors.ac }]}>
                <CameraView
                  style={StyleSheet.absoluteFill}
                  facing="back"
                  barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  onBarcodeScanned={onScan}
                />
              </View>
            ) : null}
            <SearchField
              value={code}
              onChangeText={(v) => setCode(normalizeCode(v))}
              placeholder={t('fridges.codePlaceholder')}
              icon="tag"
              autoCapitalize="characters"
              maxLength={INVITE_CODE_LENGTH + 1}
              onSubmit={(v) => void join(v)}
              testID="join-code"
            />
            {error ? (
              <AppText color={colors.er} testID="join-error">
                {error}
              </AppText>
            ) : null}
            <View style={styles.row}>
              <Button
                ghost
                icon={scanning ? 'x' : 'qr'}
                height={52}
                label={t(scanning ? 'fridges.scanStop' : 'fridges.scan')}
                onPress={() => (scanning ? setScanning(false) : void startScan())}
                testID="join-scan"
              />
              <Button
                icon="check"
                height={52}
                label={t('fridges.joinButton')}
                disabled={busy || code.length < INVITE_CODE_LENGTH}
                onPress={() => void join(code)}
                testID="join-submit"
              />
            </View>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10, paddingBottom: 20 },
  row: { flexDirection: 'row', gap: 8 },
  camera: { height: 260, borderRadius: 24, overflow: 'hidden', borderWidth: 2 },
});
