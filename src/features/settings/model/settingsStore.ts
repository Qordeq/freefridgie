import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { zustandStorage } from '@/services/storage/mmkv';
import type { Language } from '@/shared/i18n';
import type { ThemeName } from '@/shared/theme';

/** SPEC 4 «Налаштування» + рішення Кроку 0 (теми, мова, перемикачі, онбординг). */
export type Settings = {
  pantry: string[];
  /** Дні до кінця терміну. Похідне від leadDays: [N, …, 0] (рішення 12). */
  reminderOffsets: number[];
  reminderHour: number;
  maxMissing: 0 | 1 | 2;
  maxTimeMinutes: number;
  leadDays: number;
  notificationsEnabled: boolean;
  remindersEnabled: boolean;
  instantWarnings: boolean;
  theme: ThemeName;
  language: Language;
  onboarded: boolean;
};

type Actions = {
  setTheme: (theme: ThemeName) => void;
  setLanguage: (language: Language) => void;
  setLeadDays: (days: number) => void;
  setFlag: (key: 'notificationsEnabled' | 'remindersEnabled' | 'instantWarnings', value: boolean) => void;
  completeOnboarding: () => void;
};

export const LEAD_MIN = 1;
export const LEAD_MAX = 5;

export const offsetsFor = (lead: number): number[] => Array.from({ length: lead + 1 }, (_, i) => lead - i);

export const defaultSettings: Settings = {
  pantry: ['сіль', 'перець', 'олія', 'цукор', 'борошно', 'вода'],
  reminderOffsets: offsetsFor(2),
  reminderHour: 9,
  maxMissing: 2,
  maxTimeMinutes: 30,
  leadDays: 2,
  notificationsEnabled: true,
  remindersEnabled: true,
  instantWarnings: false,
  theme: 'chrome',
  language: 'uk',
  onboarded: false,
};

export const useSettingsStore = create<Settings & Actions>()(
  persist(
    (set) => ({
      ...defaultSettings,
      setTheme: (theme) => set({ theme }),
      setLanguage: (language) => set({ language }),
      setLeadDays: (days) => {
        const leadDays = Math.min(LEAD_MAX, Math.max(LEAD_MIN, days));
        set({ leadDays, reminderOffsets: offsetsFor(leadDays) });
      },
      setFlag: (key, value) => set({ [key]: value } as Pick<Settings, typeof key>),
      completeOnboarding: () => set({ onboarded: true }),
    }),
    {
      name: 'settings',
      version: 1,
      storage: createJSONStorage(() => zustandStorage),
    },
  ),
);
