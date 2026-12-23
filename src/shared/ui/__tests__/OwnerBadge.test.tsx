import { render, screen } from '@testing-library/react-native';

import { initI18n } from '@/shared/i18n';

import { OwnerBadge } from '../OwnerBadge';

initI18n('uk');

describe('OwnerBadge', () => {
  it('мій продукт → «Я», чужий → літера імені, автор вийшов → «?»', async () => {
    await render(
      <>
        <OwnerBadge mine name="Роман" color="#111111" />
        <OwnerBadge mine={false} name="оля" color="#222222" />
        <OwnerBadge mine={false} name={null} color="#333333" />
      </>,
    );
    expect(screen.getByText('Я')).toBeOnTheScreen();
    expect(screen.getByText('О')).toBeOnTheScreen();
    expect(screen.getByLabelText('оля')).toBeOnTheScreen();
    expect(screen.getByText('?')).toBeOnTheScreen();
  });
});
