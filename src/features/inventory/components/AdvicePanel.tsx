import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeOut, Keyframe } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { space, useTheme } from '@/shared/theme';
import { AppText, Button, Glass, Tile } from '@/shared/ui';

import type { Advice } from '../hooks/useMoveProduct';

const enter = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 14 }, { scale: 0.98 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
}).duration(400);

/** .adv — «Курка: є краще місце» над нижньою панеллю. */
export function AdvicePanel({
  advice,
  onAccept,
  onDismiss,
  bottom = space.advBottom,
}: {
  advice: Advice;
  onAccept: () => void;
  onDismiss: () => void;
  bottom?: number;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Animated.View
      entering={enter}
      exiting={FadeOut.duration(150)}
      style={[styles.wrap, { bottom: bottom + insets.bottom }]}
      accessibilityLiveRegion="polite">
      <Glass blur background={colors.bar} style={styles.adv}>
        <View style={styles.head}>
          <Tile icon="spark" tone="py" solid />
          <View style={styles.text}>
            <AppText weight="bold">{advice.title}</AppText>
            <AppText variant="muted">{advice.text}</AppText>
          </View>
        </View>
        <View style={styles.btns}>
          <Button
            label={t('product.moveToShelf', { shelf: t(`shelves.${advice.best}`) })}
            height={46}
            textSize={14}
            onPress={onAccept}
          />
          <Button label={t('product.keep')} ghost height={46} textSize={14} onPress={onDismiss} />
        </View>
      </Glass>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 14, right: 14, zIndex: 4 },
  adv: { padding: 14, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1 },
  btns: { flexDirection: 'row', gap: 8 },
});
