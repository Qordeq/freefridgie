import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { useAllActiveProducts, type Product } from '@/entities/product';
import { useSettingsStore } from '@/features/settings';

import { syncReminders, type ReminderPrefs } from '../syncReminders';

const DEBOUNCE_MS = 400;

/**
 * Тримає заплановані нагадування в актуальному стані (SPEC §9): на старті,
 * після будь-якої зміни інвентарю чи налаштувань і при поверненні в foreground.
 * Нагадує про продукти всіх моїх холодильників, а не лише відкритого.
 */
export function useReminderSync() {
  const { products, loaded } = useAllActiveProducts();
  const prefs = useSettingsStore(
    useShallow((s): ReminderPrefs => ({
      notificationsEnabled: s.notificationsEnabled,
      remindersEnabled: s.remindersEnabled,
      reminderOffsets: s.reminderOffsets,
      reminderHour: s.reminderHour,
    })),
  );
  const language = useSettingsStore((s) => s.language);
  const latest = useRef<{ products: Product[]; prefs: ReminderPrefs } | null>(null);

  useEffect(() => {
    if (!loaded) return;
    latest.current = { products, prefs };
    const id = setTimeout(() => void run(products, prefs, false), DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [loaded, products, prefs, language]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      const l = latest.current;
      // Після повернення: могла змінитися дата або дозвіл в ОС — переплануємо повністю.
      if (state === 'active' && l) void run(l.products, l.prefs, true);
    });
    return () => sub.remove();
  }, []);

  /** Примусово перепланувати (напр., щойно дали дозвіл). */
  return () => {
    const l = latest.current;
    if (l) void run(l.products, l.prefs, true);
  };
}

async function run(products: Product[], prefs: ReminderPrefs, force: boolean) {
  try {
    await syncReminders(products, prefs, new Date(), { force });
  } catch (e) {
    console.error('[reminders] sync failed', e);
  }
}
