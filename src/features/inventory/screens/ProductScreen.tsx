import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  getProductRepository,
  useProduct,
  useProductView,
  type Product,
  type Shelf,
} from '@/entities/product';
import { fitShelf, useFridgeLayout, useShelves } from '@/entities/fridge';
import { useToday } from '@/shared/lib';
import { fontSize, lineHeight, radius, size, useTheme } from '@/shared/theme';
import {
  AppText,
  Button,
  Chip,
  EmptyState,
  Glass,
  HeaderRow,
  HeroRing,
  Icon,
  IconButton,
  Pill,
  PressableScale,
  Screen,
  toast,
  useToneColors,
  type IconName,
} from '@/shared/ui';

import { AdvicePanel } from '../components/AdvicePanel';
import { TrashSheet } from '../components/TrashSheet';
import { useMoveProduct } from '../hooks/useMoveProduct';
import { useTyping } from '../hooks/useTyping';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Екран продукту (дизайн: isDetail). */
export function ProductScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { product, loaded } = useProduct(id);

  if (!loaded) return null;
  if (!product || product.status !== 'active') {
    return (
      <Screen noBar>
        <HeaderRow>
          <IconButton icon="back" label={t('product.back')} onPress={goBack} />
        </HeaderRow>
        <EmptyState icon="box" title={t('product.notFound')} />
      </Screen>
    );
  }
  return <ProductDetail key={product.id} product={product} />;
}

function ProductDetail({ product }: { product: Product }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const today = useToday();
  const view = useProductView()(product, today);
  const mover = useMoveProduct();
  const [trashOpen, setTrashOpen] = useState(false);
  const { tone, icon } = view.freshness;
  const layout = useFridgeLayout();
  const zoneShelves = useShelves();
  // Якщо полицю прибрали в налаштуваннях холодильника — показуємо, де продукт стоїть зараз.
  const shownShelf = fitShelf(product.shelf, layout);
  const shelfName = t(`shelves.${shownShelf}`);

  const ringColor =
    tone === 'pr' ? colors.er : tone === 'py' ? colors.wa : tone === 'ng' ? colors.pl : colors.ok;
  // frac у прототипі: без дати — 0.5, інакше days/14 у межах [0.06, 1]
  const fraction = view.days === null ? 0.5 : Math.max(0.06, Math.min(1, view.days / 14));

  const tipTexts = product.isForeign
    ? [shelfName, t('foreign.notTracked'), t('foreign.notYours')]
    : [
        t(`tips.${view.profile.tipsKey}.where`),
        t(`tips.${view.profile.tipsKey}.howLong`),
        t(`tips.${view.profile.tipsKey}.keepFresh`),
      ];
  const typed = useTyping(tipTexts);

  const repo = getProductRepository();
  const finish = (message: string) => {
    toast(message);
    goBack();
  };
  const used = () => {
    repo.markConsumed(product.id);
    finish(t('product.usedToast', { name: view.name }));
  };
  const discard = () => {
    setTrashOpen(false);
    repo.markDiscarded(product.id);
    finish(t('product.discardedToast', { name: view.name }));
  };
  const remove = () => {
    setTrashOpen(false);
    repo.remove(product.id);
    finish(t('product.removedToast', { name: view.name }));
  };
  const edit = () => router.push({ pathname: '/product/edit/[id]', params: { id: product.id } });

  return (
    <Screen noBar bottom={20} gap={10} testID="product-screen">
      <HeaderRow>
        <IconButton icon="back" label={t('product.back')} onPress={goBack} testID="product-back" />
        <IconButton
          icon="trash"
          label={t('product.delete')}
          onPress={() => setTrashOpen(true)}
          testID="product-trash"
        />
      </HeaderRow>

      <HeroRing
        icon={view.glyph}
        color={ringColor}
        fraction={fraction}
        diameter={size.heroSmall}
        iconSize={size.heroIcon}
        glow={12}
      />
      <PressableScale
        onPress={product.isForeign ? undefined : edit}
        disabled={product.isForeign}
        accessibilityLabel={product.isForeign ? view.name : `${view.name}. ${t('product.edit')}`}
        scaleTo={0.97}>
        <AppText variant="h1" style={styles.center} accessibilityRole="header">
          {view.name}
        </AppText>
      </PressableScale>
      <View style={styles.hs}>
        {view.label ? <Pill tone={tone} solid icon={icon} label={view.label} /> : null}
        <Chip glass icon={product.zone === 'freezer' ? 'snow' : 'fridge'} label={shelfName} />
      </View>

      <Glass style={styles.tips}>
        <ScrollView contentContainerStyle={styles.tipsContent} showsVerticalScrollIndicator={false}>
          <View style={styles.tipsHead}>
            <Icon name="spark" color={colors.ac} />
            <AppText weight="extrabold">{t('product.tips')}</AppText>
          </View>
          <Tip icon="pin" label={t('product.where')} text={typed[0] ?? ''} />
          <Tip icon="clock" label={t('product.howLong')} text={typed[1] ?? ''} />
          <Tip icon="leaf" label={t('product.keepFresh')} text={typed[2] ?? ''} />
          <AppText variant="muted" weight="bold">
            {t('product.moveTo')}
          </AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.mv}>
            {[...zoneShelves.fridge, ...zoneShelves.freezer].map((s) => (
              <MoveChip key={s} shelf={s} current={shownShelf === s} onPress={() => mover.move(product, s)} />
            ))}
          </ScrollView>
          <AppText variant="muted" size={fontSize.pill}>
            {t('product.hint')}
          </AppText>
        </ScrollView>
      </Glass>

      <View style={styles.btns}>
        <Button
          label={t('product.recipes')}
          icon="chef"
          onPress={() => router.navigate({ pathname: '/recipes', params: { focus: product.id } })}
        />
        <Button label={t('product.used')} icon="check" ghost onPress={used} testID="product-used" />
      </View>

      <TrashSheet
        visible={trashOpen}
        onClose={() => setTrashOpen(false)}
        onDiscard={discard}
        onRemove={remove}
      />
      {mover.advice ? (
        <AdvicePanel advice={mover.advice} onAccept={mover.accept} onDismiss={mover.dismiss} />
      ) : null}
    </Screen>
  );
}

/** .tp — рядок поради: іконка --ac, підпис .m і текст .tx (14/600, 1.35). */
function Tip({ icon, label, text }: { icon: IconName; label: string; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.tp}>
      <Icon name={icon} color={colors.ac} style={styles.tpIcon} />
      <View style={styles.flex}>
        <AppText variant="muted">{label}</AppText>
        <AppText weight="semibold" size={fontSize.tip} style={styles.tx}>
          {text}
        </AppText>
      </View>
    </View>
  );
}

/** .mv .ch — чип полиці: поточна — .pk, інші — .gl (без рамки, текст --t). */
function MoveChip({ shelf, current, onPress }: { shelf: Shelf; current: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const pk = useToneColors('pk');
  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={`${t('product.moveTo')} ${t(`shelves.${shelf}`)}`}
      hitSlop={6}
      style={[styles.ch, { backgroundColor: current ? pk.bg : colors.sf }]}>
      <AppText weight="bold" size={fontSize.pill}>
        {t(`shelves.${shelf}`)}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  hs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  tips: { flex: 1, overflow: 'hidden' },
  tipsContent: { padding: 14, gap: 6 },
  tipsHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tp: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', minHeight: 56 },
  tpIcon: { marginTop: 2 },
  tx: { lineHeight: fontSize.tip * lineHeight.tip },
  flex: { flex: 1 },
  mv: { gap: 6 },
  ch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radius.chip,
  },
  btns: { flexDirection: 'row', gap: 8 },
});
