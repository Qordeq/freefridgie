import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, Keyframe } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fontSize, size, useTheme } from '@/shared/theme';

import { AppText } from './AppText';
import { Glass } from './Glass';
import { Icon, type IconName } from './Icon';

// @keyframes in .35s
const enter = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 14 }, { scale: 0.98 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
}).duration(350);

/**
 * Нижня панель як «Чужий продукт» у дизайні: затемнення --sc + скляна панель
 * (left/right/bottom 14, padding 16, gap 12, фон --bar). Modal — щоб перекрити нижню панель вкладок.
 */
export function Sheet({
  visible,
  onClose,
  title,
  icon,
  children,
  testID,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  icon?: IconName;
  children: ReactNode;
  testID?: string;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}>
      {visible ? (
        <View style={styles.root} testID={testID}>
          <Animated.View entering={FadeIn.duration(200)} style={StyleSheet.absoluteFill}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={title}
              onPress={onClose}
              style={[StyleSheet.absoluteFill, { backgroundColor: colors.sc }]}
            />
          </Animated.View>
          <Animated.View
            entering={enter}
            style={[styles.wrap, { bottom: size.sheetInset + insets.bottom }]}
            accessibilityViewIsModal>
            <Glass blur background={colors.bar} style={styles.panel}>
              <View style={styles.ttl}>
                {icon ? <Icon name={icon} size={28} color={colors.ac} /> : null}
                <AppText weight="bold" size={fontSize.recipeTitle} accessibilityRole="header">
                  {title}
                </AppText>
              </View>
              {children}
            </Glass>
          </Animated.View>
        </View>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  wrap: { position: 'absolute', left: size.sheetInset, right: size.sheetInset },
  panel: { padding: 16, gap: 12 },
  ttl: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
