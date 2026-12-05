import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeOut, Keyframe } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { motion, useTheme } from '@/shared/theme';

import { AppText } from './AppText';
import { Glass } from './Glass';
import { Icon, type IconName } from './Icon';

type ToastState = {
  message: string | null;
  icon: IconName;
  tone: 'ok' | 'wa' | 'er';
  id: number;
  show: (message: string, opts?: { icon?: IconName; tone?: 'ok' | 'wa' | 'er' }) => void;
  hide: () => void;
};

export const useToastStore = create<ToastState>((set) => ({
  message: null,
  icon: 'check',
  tone: 'ok',
  id: 0,
  show: (message, opts) =>
    set((s) => ({ message, icon: opts?.icon ?? 'check', tone: opts?.tone ?? 'ok', id: s.id + 1 })),
  hide: () => set({ message: null }),
}));

/** Показати тост (як this.say() у прототипі: 2.2 с). */
export const toast = (message: string, opts?: { icon?: IconName; tone?: 'ok' | 'wa' | 'er' }) =>
  useToastStore.getState().show(message, opts);

// @keyframes in: opacity 0, translateY 14, scale .98 → норма; .4s
const enter = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 14 }, { scale: 0.98 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
}).duration(400);

/** .toast — скляна плашка вгорі (top 50, left/right 18) з іконкою --ok. */
export function ToastHost() {
  const { message, icon, tone, id, hide } = useToastStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(hide, motion.toast);
    return () => clearTimeout(t);
  }, [message, id, hide]);

  if (!message) return null;
  const iconColor = tone === 'er' ? colors.er : tone === 'wa' ? colors.wa : colors.ok;
  return (
    <Animated.View
      key={id}
      entering={enter}
      exiting={FadeOut.duration(200)}
      style={[styles.wrap, { top: Math.max(50, insets.top + 6) }]}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert">
      <Glass blur background={colors.bar} style={styles.toast}>
        <Icon name={icon} color={iconColor} />
        <AppText weight="bold" style={styles.text}>
          {message}
        </AppText>
      </Glass>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 18, right: 18, zIndex: 5 },
  toast: { paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  text: { flex: 1 },
});
