import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useFridges } from '@/entities/fridge';
import type { ProductScope } from '@/entities/product';
import { AccountRow } from '@/features/account';
import { useShoppingItems } from '@/features/shopping-list';
import { openAppSettings, requestNotificationPermission } from '@/services/permissions/permissions';
import { useNotificationPermission } from '@/services/permissions/useNotificationPermission';

import { featureFlags } from '@/shared/config';
import type { Language } from '@/shared/i18n';
import { fontSize, radius, themeOrder, themeSwatches, useTheme, type ThemeName } from '@/shared/theme';
import {
  AppText,
  FieldRow,
  Icon,
  ScreenTitle,
  Screen,
  SectionHeader,
  Segmented,
  Stepper,
  Tile,
  toast,
  Toggle,
  type IconName,
} from '@/shared/ui';

import { ReminderHourSheet } from '../components/ReminderHourSheet';

import { LEAD_MAX, LEAD_MIN, useSettingsStore } from '../model/settingsStore';

/** Профіль (дизайн: isSettings). */
export function SettingsScreen() {
  const { t } = useTranslation();
  const s = useSettingsStore();
  const hour = `${String(s.reminderHour).padStart(2, '0')}:00`;
  const [permission, recheck] = useNotificationPermission();
  const hasShared = useFridges().fridges.some((f) => !f.isPersonal);
  const [hourOpen, setHourOpen] = useState(false);

  // «Сповіщення» = майстер-перемикач + системний дозвіл (рішення 11).
  const setNotifications = async (on: boolean) => {
    if (!on) return s.setFlag('notificationsEnabled', false);
    s.setNotificationsAsked();
    const state = await requestNotificationPermission();
    recheck();
    if (state === 'granted') return s.setFlag('notificationsEnabled', true);
    toast(t('reminders.blocked'), { icon: 'alert', tone: 'er' });
    if (state === 'blocked') void openAppSettings();
  };
  const value = (key: (typeof toggles)[number]['key']) =>
    key === 'notificationsEnabled' ? s.notificationsEnabled && permission === 'granted' : s[key];
  const change = (key: (typeof toggles)[number]['key'], v: boolean) =>
    key === 'notificationsEnabled' ? void setNotifications(v) : s.setFlag(key, v);

  const toggles: {
    key: 'notificationsEnabled' | 'remindersEnabled';
    icon: IconName;
    label: string;
  }[] = [
    { key: 'notificationsEnabled', icon: 'bell', label: t('settings.notifications') },
    { key: 'remindersEnabled', icon: 'clock', label: t('settings.reminderAt', { time: hour }) },
  ];

  return (
    <Screen>
      <ScreenTitle icon="user" title={t('settings.title')} />
      <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        <AccountRow />

        {featureFlags.shoppingList ? <ShoppingRow /> : null}

        <View style={styles.sectionGap}>
          <SectionHeader>{t('settings.theme')}</SectionHeader>
        </View>
        <View style={styles.themes}>
          {themeOrder.map((name) => (
            <ThemeButton key={name} name={name} on={s.theme === name} onPress={() => s.setTheme(name)} />
          ))}
        </View>

        <View style={styles.sectionGap}>
          <SectionHeader>{t('settings.language')}</SectionHeader>
        </View>
        <Segmented<Language>
          value={s.language}
          onChange={s.setLanguage}
          options={[
            { value: 'uk', label: 'Українська', icon: 'globe' },
            { value: 'en', label: 'English', icon: 'globe' },
          ]}
        />

        {toggles.map((g) => (
          <FieldRow key={g.key}>
            {g.key === 'remindersEnabled' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('settings.hourTitle')}
                onPress={() => setHourOpen(true)}
                style={styles.pressRow}
                testID="reminder-hour">
                <Tile icon={g.icon} />
                <AppText style={styles.flex}>{g.label}</AppText>
              </Pressable>
            ) : (
              <>
                <Tile icon={g.icon} />
                <AppText style={styles.flex}>{g.label}</AppText>
              </>
            )}
            <Toggle value={value(g.key)} onChange={(v) => change(g.key, v)} label={g.label} />
          </FieldRow>
        ))}

        <FieldRow>
          <Tile icon="clock" />
          <View>
            <AppText variant="muted">{t('settings.lead')}</AppText>
            <AppText weight="bold">
              {s.leadDays} {t('settings.days')}
            </AppText>
          </View>
          <Stepper
            lessLabel={t('settings.less')}
            moreLabel={t('settings.more')}
            onMinus={() => s.setLeadDays(Math.max(LEAD_MIN, s.leadDays - 1))}
            onPlus={() => s.setLeadDays(Math.min(LEAD_MAX, s.leadDays + 1))}
          />
        </FieldRow>

        {/* Вибір має сенс, лише коли є спільний холодильник. */}
        {hasShared ? (
          <>
            <ScopePicker title={t('settings.scope')} value={s.reminderScope} onChange={s.setReminderScope} />
            <ScopePicker
              title={t('settings.recipeScope')}
              value={s.recipeScope}
              onChange={s.setRecipeScope}
            />
          </>
        ) : null}
      </ScrollView>
      <ReminderHourSheet
        visible={hourOpen}
        hour={s.reminderHour}
        onChange={s.setReminderHour}
        onClose={() => setHourOpen(false)}
      />
    </Screen>
  );
}

/** «Лише мої / Усі» для спільного холодильника. */
function ScopePicker({
  title,
  value,
  onChange,
}: {
  title: string;
  value: ProductScope;
  onChange: (scope: ProductScope) => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <View style={styles.sectionGap}>
        <SectionHeader>{title}</SectionHeader>
      </View>
      <Segmented<ProductScope>
        value={value}
        onChange={onChange}
        options={[
          { value: 'mine', label: t('settings.scopeMine'), icon: 'user' },
          { value: 'all', label: t('settings.scopeAll'), icon: 'users' },
        ]}
      />
    </>
  );
}

/** Вхід у список покупок (рішення 16) — доповнення в стилі рядка .fld. */
function ShoppingRow() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { items } = useShoppingItems();
  const open = items.filter((i) => !i.done).length;
  const hint = open > 0 ? t('settings.shoppingCount', { count: open }) : t('settings.shoppingEmpty');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('settings.shopping')}. ${hint}`}
      onPress={() => router.push('/shopping')}
      testID="settings-shopping">
      <FieldRow>
        <Tile icon="cart" />
        <View style={styles.flex}>
          <AppText weight="bold">{t('settings.shopping')}</AppText>
          <AppText variant="muted">{hint}</AppText>
        </View>
        <Icon name="back" color={colors.tm} style={styles.chevron} />
      </FieldRow>
    </Pressable>
  );
}

/** .th button — кнопка теми 64px з кружечком-зразком. */
function ThemeButton({ name, on, onPress }: { name: ThemeName; on: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [a, b] = themeSwatches[name];
  const label = t(`settings.themes.${name}`);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.themeBtn,
        { borderColor: on ? colors.ac : colors.ln, backgroundColor: colors.sf },
        on && { boxShadow: `0 0 14px ${colors.glow}` },
      ]}>
      <Swatch a={a} b={b} border={colors.ln} />
      <AppText weight="bold" size={fontSize.pill}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** linear-gradient(135deg, a 50%, b 50%) — діагональний поділ кружечка. */
function Swatch({ a, b, border }: { a: string; b: string; border: string }) {
  return (
    <View style={[styles.swatch, { borderColor: border, backgroundColor: b }]}>
      <View style={[styles.swatchHalf, { backgroundColor: a }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8, paddingBottom: 8 },
  flex: { flex: 1 },
  pressRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  sectionGap: { marginTop: 4 },
  chevron: { transform: [{ rotate: '180deg' }] },
  themes: { flexDirection: 'row', gap: 10 },
  themeBtn: {
    flex: 1,
    height: 64,
    borderRadius: radius.themeButton,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  swatch: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, overflow: 'hidden' },
  swatchHalf: {
    position: 'absolute',
    width: 32,
    height: 32,
    left: -16,
    top: -16,
    transform: [{ rotate: '45deg' }],
  },
});
