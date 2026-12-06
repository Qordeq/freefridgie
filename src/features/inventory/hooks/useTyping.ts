import { useEffect, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

const STEP_CHARS = 2;
const STEP_MS = 26;
const MAX_CHARS = 400;
const CURSOR = '▎';

/** Розкласти typed символів по абзацах; курсор ▎ — у місці друку. */
export function typeOut(texts: string[], typed: number): string[] {
  const out: string[] = [];
  let left = typed;
  for (const p of texts) {
    const k = Math.max(0, Math.min(p.length, left));
    left -= p.length;
    out.push(k > 0 && k < p.length ? p.slice(0, k) + CURSOR : p.slice(0, k));
  }
  return out;
}

/**
 * Ефект «друку» порад на екрані продукту (typed у прототипі: +2 символи кожні 26 мс, до 400).
 * Починається заново при монтуванні (екран продукту має key = id продукту).
 */
export function useTyping(texts: string[]): string[] {
  const reduce = useReducedMotion();
  const [typed, setTyped] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => {
      setTyped((n) => {
        if (n > MAX_CHARS) {
          clearInterval(id);
          return n;
        }
        return n + STEP_CHARS;
      });
    }, STEP_MS);
    return () => clearInterval(id);
  }, [reduce]);

  if (reduce || typed > MAX_CHARS) return texts;
  return typeOut(texts, typed);
}
