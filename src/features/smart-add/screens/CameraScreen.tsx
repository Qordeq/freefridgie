import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { getProductRepository } from '@/entities/product';
import { isOnline } from '@/services/network/useIsOnline';
import { normalizeScannedBarcode } from '@/shared/lib';
import { size, useTheme } from '@/shared/theme';
import { AppText, Chip, EmptyState, HeaderRow, IconButton, Screen, toast } from '@/shared/ui';

import { CameraBusy, CameraError } from '../components/CameraOverlays';
import { Viewfinder } from '../components/Viewfinder';
import { captureModeOf, useAddFlow, type ProductDraft } from '../model/addFlow';
import { analyzePhoto } from '../services/analyzePhoto';
import { capturePhoto } from '../services/capturePhoto';
import type { RecognizerFailure } from '../services/productRecognizer';
import { getProductRecognizer } from '../services/recognizerRegistry';

const BARCODE_TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e', 'qr'] as const;

/**
 * Камера (дизайн: isCamera; кольори поточної теми). SPEC §7.2–7.3:
 * живий пошук штрихкоду → «Штрихкод знайдено ✓», фото → аналіз → «Перевірка даних»;
 * немає дозволу / немає мережі / помилка — альтернативні гілки.
 */
export function CameraScreen() {
  const { t } = useTranslation();
  const [permission, requestPermission] = useCameraPermissions();
  const flow = useAddFlow((s) => s.state);
  const dispatch = useAddFlow((s) => s.dispatch);
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [mountError, setMountError] = useState(false);
  const [focused, setFocused] = useState(true);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      // Повернулися з «Розпізнано» (зокрема системною кнопкою «Назад») — знімаємо заново.
      if (useAddFlow.getState().state.step === 'review') dispatch({ type: 'start' });
      return () => setFocused(false);
    }, [dispatch]),
  );

  // Кожне відкриття камери — новий процес додавання. Камеру закрили під час розпізнавання —
  // процес скасовано: запізніла відповідь не має відкрити «Розпізнано» поверх іншого екрана.
  useEffect(() => {
    dispatch({ type: 'start' });
    return () => {
      dispatch({ type: 'cancel' });
    };
  }, [dispatch]);

  // Системний запит дозволу — один раз, якщо ще не питали.
  const asked = useRef(false);
  useEffect(() => {
    if (!permission || permission.granted || permission.status !== 'undetermined' || asked.current) return;
    asked.current = true;
    void requestPermission().then((r) => {
      if (!r.granted) dispatch({ type: 'permissionDenied' });
    });
  }, [permission, requestPermission, dispatch]);

  const close = () => {
    dispatch({ type: 'cancel' });
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const toManual = (draft?: Partial<ProductDraft>) => {
    const params: Record<string, string> = {};
    if (draft?.barcode) params.barcode = draft.barcode;
    if (draft?.name) params.name = draft.name;
    if (draft?.category) params.category = draft.category;
    if (draft?.expiresOn) params.expiresOn = draft.expiresOn;
    router.replace({ pathname: '/add/manual', params });
  };

  const onBarcode = ({ type, data }: BarcodeScanningResult) => {
    const code = normalizeScannedBarcode(type, data);
    if (code) dispatch({ type: 'barcode', code });
  };

  const shoot = async () => {
    const cam = camera.current;
    if (!cam || !ready) return;
    const s = dispatch({ type: 'shoot' });
    if (s.step !== 'analyzing') return;
    let image: string;
    try {
      image = await capturePhoto(cam);
    } catch (e) {
      console.error('[camera] capture failed', e);
      dispatch({ type: 'failed', message: 'server', draft: s.draft });
      return;
    }
    const event = await analyzePhoto(
      { imageBase64: image, mode: s.mode, barcode: s.barcode, draft: s.draft },
      {
        recognizer: getProductRecognizer(),
        isOnline,
        findLocal: (code) => getProductRepository().findLatestByBarcode(code),
        today: new Date(),
      },
    );
    const next = dispatch(event);
    if (next.step === 'offline') {
      toast(t('camera.offline'), { icon: 'alert', tone: 'wa' });
      toManual(next.draft);
    } else if (next.step === 'review') {
      router.push('/add/review');
    } else if (next.step === 'needDatePhoto') {
      toast(t('camera.dateNeeded'), { icon: 'cal' });
    }
  };

  const mode = captureModeOf(flow) ?? 'product';
  const barcode = flow.step === 'capturing' ? flow.barcode : undefined;
  const known = barcode ? getProductRepository().findLatestByBarcode(barcode) : null;
  const busy = flow.step === 'analyzing';
  const denied = permission !== null && !permission.granted && permission.status !== 'undetermined';

  return (
    <View style={styles.root}>
      <Screen noBar testID="camera-screen">
        <HeaderRow>
          <IconButton icon="x" label={t('camera.close')} onPress={close} testID="camera-close" />
          <AppText weight="bold" style={styles.title} numberOfLines={1}>
            {mode === 'date' ? t('camera.dateTitle') : t('camera.title')}
          </AppText>
          {/* Доповнення: «Ввести вручну» (SPEC §6) — на місці порожнього слота шапки. */}
          <IconButton
            icon="tag"
            label={t('inventory.manual')}
            onPress={() => toManual(flow.step === 'needDatePhoto' ? flow.draft : { barcode })}
            testID="camera-manual"
          />
        </HeaderRow>

        {denied || mountError ? (
          <EmptyState
            icon="cam"
            title={mountError ? t('camera.unavailable') : t('camera.permissionTitle')}
            text={mountError ? undefined : t('camera.permissionText')}
            action={
              mountError
                ? undefined
                : permission?.canAskAgain
                  ? { label: t('camera.allow'), icon: 'cam', onPress: () => void requestPermission() }
                  : { label: t('camera.openSettings'), onPress: () => void Linking.openSettings() }
            }
            secondary={{ label: t('inventory.manual'), icon: 'tag', onPress: () => toManual({ barcode }) }}
          />
        ) : (
          <>
            <Viewfinder>
              {permission?.granted ? (
                <CameraView
                  ref={camera}
                  style={StyleSheet.absoluteFill}
                  facing="back"
                  active={focused}
                  animateShutter={false}
                  barcodeScannerSettings={{ barcodeTypes: [...BARCODE_TYPES] }}
                  onBarcodeScanned={flow.step === 'capturing' && !barcode ? onBarcode : undefined}
                  onCameraReady={() => setReady(true)}
                  onMountError={() => setMountError(true)}
                />
              ) : null}
              {busy ? <CameraBusy /> : null}
              {flow.step === 'error' ? (
                <CameraError
                  message={failureText(flow.message, t)}
                  onRetry={() => dispatch({ type: 'retry' })}
                  onManual={() => toManual(flow.draft)}
                />
              ) : null}
            </Viewfinder>
            <View style={styles.chips}>
              {known ? (
                <Chip tone="pk" icon="check" label={known.name} />
              ) : (
                <Chip glass icon="tag" label={t('camera.name')} />
              )}
              <Chip glass icon="cal" label={t('camera.date')} />
              {barcode ? (
                <Chip tone="pk" icon="check" label={t('camera.barcodeFound')} />
              ) : (
                <Chip glass icon="box" label={t('camera.barcode')} />
              )}
            </View>
            <Shutter
              label={t('camera.shoot')}
              disabled={!ready || busy || flow.step === 'error'}
              onPress={() => void shoot()}
            />
          </>
        )}
      </Screen>
    </View>
  );
}

function failureText(
  kind: string,
  t: (k: 'camera.failed' | 'camera.failedLimit' | 'camera.failedUnavailable') => string,
) {
  const k = kind as RecognizerFailure;
  if (k === 'limit') return t('camera.failedLimit');
  if (k === 'unavailable') return t('camera.failedUnavailable');
  return t('camera.failed');
}

/** .shut — затвор 76px: кільце 4px + ядро 54px зі світінням (кольори теми). */
function Shutter({ label, onPress, disabled }: { label: string; onPress?: () => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID="camera-shutter"
      style={({ pressed }) => [
        styles.shut,
        { borderColor: colors.t },
        pressed && { transform: [{ scale: 0.9 }] },
        disabled && styles.disabled,
      ]}>
      <View style={[styles.shutIn, { backgroundColor: colors.t, boxShadow: `0 0 24px ${colors.glow}` }]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  title: { flex: 1, textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  shut: {
    width: size.shutter,
    height: size.shutter,
    borderRadius: size.shutter / 2,
    borderWidth: 4,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutIn: {
    width: size.shutterInner,
    height: size.shutterInner,
    borderRadius: size.shutterInner / 2,
  },
  disabled: { opacity: 0.5 },
});
