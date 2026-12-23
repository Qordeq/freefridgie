import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import {
  bestShelf,
  CATEGORIES,
  daysLeft,
  defaultZone,
  freshnessView,
  getProductRepository,
  guessCategory,
  NAME_MAX,
  productProfile,
  QUANTITY_MAX,
  QUANTITY_MIN,
  type Category,
  type NameSuggestion,
  type ProductValidationIssue,
  type Shelf,
  type Zone,
} from '@/entities/product';
import { useShelves } from '@/entities/fridge';
import { useToday, validateExpiry } from '@/shared/lib';
import { fonts, fontSize, radius, useTheme } from '@/shared/theme';
import {
  AppText,
  Button,
  FieldRow,
  HeaderRow,
  HeaderSpacer,
  IconButton,
  Pill,
  PressableScale,
  Screen,
  ScreenTitle,
  Segmented,
  Stepper,
  Tile,
  type IconName,
  type Tone,
} from '@/shared/ui';

import { DateValue } from './DateField';

export type ProductFormValues = {
  name: string;
  category: Category;
  expiresOn: string | null;
  quantity: number;
  zone: Zone;
  shelf: Shelf;
};

type Picker = 'category' | 'shelf' | null;

/**
 * Форма продукту в стилі «Розпізнано» (дизайн: isConfirm): назва, кількість, дата,
 * зона й полиця. Доповнення: категорія, підказки назв з історії, вибір дати й полиці.
 * Використовується для ручного додавання й редагування (і для «Перевірки даних» на етапі 5).
 */
export function ProductForm({
  title,
  titleIcon,
  initial,
  lockedChoice,
  nameBadge,
  nameHint,
  dateNote,
  dateWarn,
  autoOpenDate,
  onBack,
  onSubmit,
  testID,
}: {
  title: string;
  titleIcon: IconName;
  initial: Partial<ProductFormValues>;
  /** Позначка джерела назви (рішення 14: «з упаковки», «Open Food Facts», …). */
  nameBadge?: { tone: Tone; icon: IconName; label: string };
  /** Підказка під назвою (напр. «Не вдалося визначити продукт — введіть назву»); фокус на полі. */
  nameHint?: string;
  /** Текст дати з упаковки («На пакуванні: ВЖ 25.12.26»). */
  dateNote?: string;
  /** Підсвітити дату й показати «Перевірте дату» (низька впевненість ШІ). */
  dateWarn?: boolean;
  /** Відкрити вибір дати одразу (дату не знайдено). */
  autoOpenDate?: boolean;
  /** Не підбирати категорію/полицю автоматично (редагування наявного продукту). */
  lockedChoice?: boolean;
  onBack: () => void;
  /** Повертає поле з помилкою, якщо зберегти не вдалося. */
  onSubmit: (values: ProductFormValues) => ProductValidationIssue | null;
  testID?: string;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const today = useToday();
  // Полиці відкритого холодильника (його розкладка з налаштувань).
  const shelves = useShelves();

  const [name, setName] = useState(initial.name ?? '');
  const [category, setCategory] = useState<Category>(initial.category ?? 'other');
  const [expiresOn, setExpiresOn] = useState<string | null>(initial.expiresOn ?? null);
  const [quantity, setQuantity] = useState(initial.quantity ?? 1);
  // Зона й полиця за замовчуванням — з початкової назви/категорії (напр. чернетка з камери).
  const [zone, setZoneState] = useState<Zone>(
    () => initial.zone ?? defaultZone(productProfile(initial.name ?? '', initial.category ?? 'other')),
  );
  const [shelf, setShelf] = useState<Shelf>(() => {
    if (initial.shelf) return initial.shelf;
    const profile = productProfile(initial.name ?? '', initial.category ?? 'other');
    const z = initial.zone ?? defaultZone(profile);
    return bestShelf(profile, z, shelves[z]);
  });
  // Що людина обрала сама — автоматика (категорія/зона/полиця з назви) цього не чіпає.
  const [touched, setTouched] = useState({
    category: lockedChoice ?? false,
    zone: lockedChoice ?? false,
    shelf: lockedChoice ?? false,
  });
  const [picker, setPicker] = useState<Picker>(null);
  const [errors, setErrors] = useState<Partial<Record<ProductValidationIssue, boolean>>>({});
  const [suggestions, setSuggestions] = useState<NameSuggestion[]>([]);

  /** Підібрати категорію, зону й полицю з назви (якщо їх не обрано вручну). */
  const applyAuto = (nextName: string, nextCategory: Category, zoneOverride?: Zone) => {
    const profile = productProfile(nextName, nextCategory);
    const z = zoneOverride ?? (touched.zone ? zone : defaultZone(profile));
    if (!touched.zone && !zoneOverride) setZoneState(z);
    if (!touched.shelf || zoneOverride) setShelf(bestShelf(profile, z, shelves[z]));
  };

  const onName = (v: string) => {
    setName(v);
    setErrors((e) => ({ ...e, name: false }));
    setSuggestions(getProductRepository().suggestNames(v));
    const guessed = touched.category ? category : (guessCategory(v) ?? initial.category ?? 'other');
    if (!touched.category) setCategory(guessed);
    applyAuto(v, guessed);
  };

  const pickSuggestion = (s: NameSuggestion) => {
    setName(s.name);
    setSuggestions([]);
    if (!touched.category) setCategory(s.category);
    applyAuto(s.name, touched.category ? category : s.category);
  };

  const onCategory = (c: Category) => {
    setCategory(c);
    setTouched((x) => ({ ...x, category: true }));
    setPicker(null);
    applyAuto(name, c);
  };

  const onZone = (z: Zone) => {
    setZoneState(z);
    setTouched((x) => ({ ...x, zone: true }));
    applyAuto(name, category, z);
  };

  const onShelf = (s: Shelf) => {
    setShelf(s);
    setTouched((x) => ({ ...x, shelf: true }));
    setPicker(null);
  };

  const submit = () => {
    const issue = onSubmit({ name: name.trim(), category, expiresOn, quantity, zone, shelf });
    if (issue) setErrors({ [issue]: true });
  };

  const [dateEdited, setDateEdited] = useState(false);
  const check = validateExpiry(expiresOn, today);
  // Попередження ШІ знімається, щойно людина сама обрала дату.
  const warnDate = check === 'suspicious' || (dateWarn === true && !dateEdited && expiresOn !== null);
  const days = daysLeft(expiresOn, today);
  const fresh = days === null ? null : freshnessView(days);
  const dateLabel =
    fresh?.label?.key === 'expired'
      ? t('freshness.expired')
      : fresh?.label?.key === 'today'
        ? t('freshness.today')
        : fresh?.label
          ? t(`freshness.${fresh.label.key}`, { count: fresh.label.count })
          : '';
  const profile = productProfile(name, category);
  const errBorder = { borderColor: colors.er };
  const warnBorder = { borderColor: colors.wa };

  return (
    <Screen noBar testID={testID}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <HeaderRow>
            <IconButton icon="back" label={t('review.back')} onPress={onBack} testID="form-back" />
            <ScreenTitle icon={titleIcon} title={title} small />
            <HeaderSpacer />
          </HeaderRow>

          {/* Назва */}
          <FieldRow style={errors.name ? errBorder : nameHint && !name ? warnBorder : null}>
            <Tile icon="tag" />
            <View style={styles.flex}>
              <AppText variant="muted">{t('camera.name')}</AppText>
              <TextInput
                testID="form-name"
                value={name}
                onChangeText={onName}
                placeholder={t('manual.namePlaceholder')}
                placeholderTextColor={colors.tm}
                accessibilityLabel={t('camera.name')}
                autoCapitalize="sentences"
                maxLength={NAME_MAX}
                returnKeyType="done"
                autoFocus={nameHint !== undefined && !name}
                style={[styles.input, { color: colors.t }]}
              />
            </View>
            {nameBadge && name === initial.name ? (
              <Pill tone={nameBadge.tone} icon={nameBadge.icon} label={nameBadge.label} />
            ) : null}
          </FieldRow>
          {nameHint && !name ? (
            <AppText variant="muted" color={colors.wa} style={styles.center} testID="form-name-hint">
              {nameHint}
            </AppText>
          ) : null}
          {suggestions.length > 0 ? (
            <View style={styles.chips}>
              {suggestions.map((s) => (
                <OptionChip
                  key={s.name}
                  label={s.name}
                  hint={t('manual.fromHistory')}
                  onPress={() => pickSuggestion(s)}
                />
              ))}
            </View>
          ) : null}

          {/* Категорія (доповнення) */}
          <PressableScale
            scaleTo={0.98}
            onPress={() => setPicker(picker === 'category' ? null : 'category')}
            accessibilityLabel={`${t('manual.category')}: ${t(`categories.${category}`)}`}
            testID="form-category">
            <FieldRow>
              <Tile icon={profile.glyph} />
              <View style={styles.flex}>
                <AppText variant="muted">{t('manual.category')}</AppText>
                <AppText weight="bold">{t(`categories.${category}`)}</AppText>
              </View>
            </FieldRow>
          </PressableScale>
          {picker === 'category' ? (
            <View style={styles.chips}>
              {CATEGORIES.map((c) => (
                <OptionChip
                  key={c}
                  label={t(`categories.${c}`)}
                  on={c === category}
                  onPress={() => onCategory(c)}
                />
              ))}
            </View>
          ) : null}

          {/* Кількість */}
          <FieldRow>
            <Tile icon="box" />
            <View style={styles.flex}>
              <AppText variant="muted">{t('review.quantity')}</AppText>
              <AppText weight="bold" testID="form-qty">
                {quantity} {t('review.pcs')}
              </AppText>
            </View>
            <Stepper
              lessLabel={t('review.less')}
              moreLabel={t('review.more')}
              onMinus={() => setQuantity((q) => Math.max(QUANTITY_MIN, q - 1))}
              onPlus={() => setQuantity((q) => Math.min(QUANTITY_MAX, q + 1))}
            />
          </FieldRow>

          {/* Дата */}
          <FieldRow style={errors.expiresOn ? errBorder : warnDate ? warnBorder : null}>
            <Tile icon="cal" />
            <View style={styles.flex}>
              <AppText variant="muted">{t('review.bestBefore')}</AppText>
              <DateValue
                value={expiresOn}
                label={t('review.bestBefore')}
                testID="form-date"
                autoOpen={autoOpenDate}
                onChange={(iso) => {
                  setExpiresOn(iso);
                  setDateEdited(true);
                  setErrors((e) => ({ ...e, expiresOn: false }));
                }}
              />
              {dateNote ? (
                <AppText variant="muted" numberOfLines={2} testID="form-date-note">
                  {dateNote}
                </AppText>
              ) : null}
            </View>
            {warnDate ? (
              <Pill tone="py" icon="alert" label={t('manual.checkDate')} />
            ) : fresh ? (
              <Pill tone={fresh.tone} icon="clock" label={dateLabel} />
            ) : null}
          </FieldRow>

          {/* Зона */}
          <Segmented<Zone>
            value={zone}
            onChange={onZone}
            options={[
              { value: 'fridge', label: t('inventory.fridge'), icon: 'fridge' },
              { value: 'freezer', label: t('inventory.freezer'), icon: 'snow' },
            ]}
          />

          {/* Полиця */}
          <PressableScale
            scaleTo={0.98}
            onPress={() => setPicker(picker === 'shelf' ? null : 'shelf')}
            accessibilityLabel={`${t('review.shelf')}: ${t(`shelves.${shelf}`)}`}
            testID="form-shelf">
            <FieldRow>
              <Tile icon="pin" />
              <View style={styles.flex}>
                <AppText variant="muted">{t('review.shelf')}</AppText>
                <AppText weight="bold">{t(`shelves.${shelf}`)}</AppText>
              </View>
            </FieldRow>
          </PressableScale>
          {picker === 'shelf' ? (
            <View style={styles.chips}>
              {shelves[zone].map((s) => (
                <OptionChip key={s} label={t(`shelves.${s}`)} on={s === shelf} onPress={() => onShelf(s)} />
              ))}
            </View>
          ) : null}

          <AppText variant="muted" style={styles.center}>
            {t('review.checkPackage')}
          </AppText>
          <HeaderRow style={styles.saveRow}>
            <Button label={t('review.save')} icon="check" onPress={submit} testID="form-save" />
          </HeaderRow>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

/** Чип вибору (як .mv .ch на екрані продукту): обраний — .pk. */
function OptionChip({
  label,
  hint,
  on,
  onPress,
}: {
  label: string;
  hint?: string;
  on?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={hint ? `${label}, ${hint}` : label}
      hitSlop={4}
      style={[styles.ch, { backgroundColor: on ? colors.okb : colors.sf, borderColor: colors.ln }]}>
      <AppText weight="bold" size={fontSize.pill}>
        {label}
      </AppText>
      {hint ? (
        <AppText size={fontSize.pillSmall} color={colors.tm}>
          {hint}
        </AppText>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, gap: 12 },
  input: { fontFamily: fonts.bold, fontSize: fontSize.base, padding: 0, margin: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  ch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: radius.chip,
    borderWidth: 1,
  },
  center: { textAlign: 'center' },
  saveRow: { marginTop: 'auto' },
});
