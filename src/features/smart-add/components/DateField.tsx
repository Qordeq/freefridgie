import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { format } from 'date-fns/format';
import { parse } from 'date-fns/parse';
import { isValid } from 'date-fns/isValid';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, TextInput, View } from 'react-native';

import { parseIsoDate, toIsoDate } from '@/shared/lib';
import { fonts, fontSize, useTheme } from '@/shared/theme';
import { AppText, Button, PressableScale, Sheet } from '@/shared/ui';

const SHOW_FORMAT = 'dd.MM.yyyy';

export function formatShowDate(iso: string | null): string | null {
  const d = parseIsoDate(iso);
  return d ? format(d, SHOW_FORMAT) : null;
}

/**
 * Значення дати в рядку поля: тап відкриває вибір дати — системний діалог на Android,
 * «барабан» у шиті на iOS (SPEC §2). У вебі (лише перегляд під час розробки) — введення ДД.ММ.РРРР.
 */
export function DateValue({
  value,
  onChange,
  label,
  autoOpen,
  testID,
}: {
  value: string | null;
  onChange: (iso: string) => void;
  label: string;
  /** Відкрити вибір дати одразу (дату не розпізнано — SPEC §7.3 «барабан»). */
  autoOpen?: boolean;
  testID?: string;
}) {
  const { t } = useTranslation();
  const { colors, isLight } = useTheme();
  const [iosOpen, setIosOpen] = useState(Platform.OS === 'ios' && autoOpen === true);
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });
  // Android: системний діалог відкривається імперативно — після монтування.
  useEffect(() => {
    if (!autoOpen || Platform.OS !== 'android') return;
    DateTimePickerAndroid.open({
      value: new Date(),
      mode: 'date',
      onChange: (e, d) => {
        if (e.type === 'set' && d) latest.current(toIsoDate(d));
      },
    });
    // Лише при монтуванні.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [draft, setDraft] = useState<Date>(() => parseIsoDate(value) ?? new Date());
  const shown = formatShowDate(value);

  if (Platform.OS === 'web') {
    return (
      <WebDateInput
        value={value}
        onChange={onChange}
        placeholder={t('manual.datePlaceholder')}
        testID={testID}
      />
    );
  }

  const open = () => {
    const current = parseIsoDate(value) ?? new Date();
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: current,
        mode: 'date',
        onChange: (e, d) => {
          if (e.type === 'set' && d) onChange(toIsoDate(d));
        },
      });
    } else {
      setDraft(current);
      setIosOpen(true);
    }
  };

  return (
    <>
      <PressableScale
        onPress={open}
        accessibilityLabel={`${label}: ${shown ?? t('manual.pickDate')}`}
        testID={testID}>
        <AppText weight="bold" color={shown ? colors.t : colors.tm}>
          {shown ?? t('manual.pickDate')}
        </AppText>
      </PressableScale>
      {Platform.OS === 'ios' ? (
        <Sheet visible={iosOpen} onClose={() => setIosOpen(false)} title={label} icon="cal">
          <DateTimePicker
            value={draft}
            mode="date"
            display="spinner"
            themeVariant={isLight ? 'light' : 'dark'}
            onChange={(_, d) => d && setDraft(d)}
          />
          <View style={styles.btns}>
            <Button
              label={t('manual.done')}
              height={48}
              textSize={15}
              onPress={() => {
                onChange(toIsoDate(draft));
                setIosOpen(false);
              }}
            />
          </View>
        </Sheet>
      ) : null}
    </>
  );
}

function WebDateInput({
  value,
  onChange,
  placeholder,
  testID,
}: {
  value: string | null;
  onChange: (iso: string) => void;
  placeholder: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  const [text, setText] = useState(() => formatShowDate(value) ?? '');
  return (
    <TextInput
      testID={testID}
      value={text}
      placeholder={placeholder}
      placeholderTextColor={colors.tm}
      inputMode="numeric"
      onChangeText={(s) => {
        setText(s);
        const d = parse(s, SHOW_FORMAT, new Date(0));
        if (/^\d{2}\.\d{2}\.\d{4}$/.test(s) && isValid(d)) onChange(toIsoDate(d));
      }}
      style={[styles.input, { color: colors.t }]}
    />
  );
}

const styles = StyleSheet.create({
  btns: { flexDirection: 'row' },
  input: { fontFamily: fonts.bold, fontSize: fontSize.base, padding: 0, minWidth: 120 },
});
