import { useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

const ease = Easing.inOut(Easing.ease);

/**
 * Нескінченне плавне коливання 0 → 1 → 0 (CSS alternate, ease-in-out) для фонових анімацій.
 * Через нативний драйвер RN: кадри малює лише UI-потік, без перерахунку розмітки, —
 * постійна анімація майже не навантажує процесор. Лише для transform та opacity.
 * stepMs — як часто змінюється значення: повільному руху не потрібні 60 кадрів/с,
 * а кожна зміна перемальовує екран.
 * startAt — з якої частини руху почати (аналог від'ємного animation-delay).
 */
export function useSwing(duration: number, stepMs: number, startAt = 0): Animated.Value {
  const reduce = useReducedMotion();
  const [value] = useState(() => new Animated.Value(startAt));

  useEffect(() => {
    if (reduce) return;
    const leg = (toValue: number, ms: number) => {
      const steps = Math.round(ms / stepMs);
      return Animated.timing(value, {
        toValue,
        duration: ms,
        easing: (t) => ease(Math.round(t * steps) / steps),
        useNativeDriver: true,
        isInteraction: false,
      });
    };
    const swing = Animated.sequence([
      leg(1, duration * (1 - startAt)),
      Animated.loop(Animated.sequence([leg(0, duration), leg(1, duration)]), {
        iterations: -1,
        resetBeforeIteration: false,
      }),
    ]);
    swing.start();
    return () => swing.stop();
  }, [duration, reduce, startAt, stepMs, value]);

  return value;
}
