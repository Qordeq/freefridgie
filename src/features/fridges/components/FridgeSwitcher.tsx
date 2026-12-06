import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useActiveFridge } from '@/entities/fridge';
import { Chip } from '@/shared/ui';

import { FridgeSheet } from './FridgeSheet';

/** Чіп на Головній: який холодильник відкрито; натиск — перемкнути / створити / приєднатися. */
export function FridgeSwitcher() {
  const { t } = useTranslation();
  const active = useActiveFridge();
  const [open, setOpen] = useState(false);
  const shared = active !== null && !active.isPersonal;
  return (
    <>
      <Chip
        glass
        icon={shared ? 'users' : 'fridge'}
        label={active?.name ?? t('fridges.personalName')}
        trailingIcon="users"
        onPress={() => setOpen(true)}
      />
      <FridgeSheet visible={open} onClose={() => setOpen(false)} />
    </>
  );
}
