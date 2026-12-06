import { DEFAULT_LAYOUT, fitShelf, parseLayout, shelvesForLayout } from '../layout';

describe('fridge layout', () => {
  it('за замовчуванням — як у дизайні', () => {
    expect(shelvesForLayout(DEFAULT_LAYOUT)).toEqual({
      fridge: ['top', 'mid', 'low', 'door'],
      freezer: ['ftop', 'flow'],
    });
  });

  it('parseLayout обмежує значення й відкидає сміття', () => {
    expect(parseLayout(null)).toEqual(DEFAULT_LAYOUT);
    expect(parseLayout('not json')).toEqual(DEFAULT_LAYOUT);
    expect(parseLayout('{"shelves":9,"door":false,"drawers":0}')).toEqual({
      shelves: 5,
      door: false,
      drawers: 1,
    });
    expect(parseLayout({ shelves: 4.4, door: 'yes' })).toEqual({ shelves: 4, door: true, drawers: 2 });
  });

  it('більше полиць і шухляд', () => {
    expect(shelvesForLayout({ shelves: 5, door: false, drawers: 3 })).toEqual({
      fridge: ['top', 'mid', 'mid2', 'mid3', 'low'],
      freezer: ['ftop', 'fmid', 'flow'],
    });
  });

  it('продукт із прибраної полиці показується на найближчій', () => {
    const two = { shelves: 2, door: false, drawers: 1 };
    expect(fitShelf('top', two)).toBe('top');
    expect(fitShelf('mid', two)).toBe('top');
    expect(fitShelf('door', two)).toBe('low');
    expect(fitShelf('flow', two)).toBe('ftop');
    expect(fitShelf('mid3', { shelves: 4, door: true, drawers: 2 })).toBe('low');
    expect(fitShelf('low', { shelves: 1, door: true, drawers: 2 })).toBe('mid');
  });
});
