import { gridColumns } from '../gridColumns';

describe('gridColumns', () => {
  it('ділить порівну, якщо вміст уміщується', () => {
    expect(gridColumns(350, [40, 40, 62, 40, 40])).toEqual([70, 70, 70, 70, 70]);
  });

  it('відтворює нижню панель дизайну: «Сповіщення» 73.1, решта ≈ 68.7', () => {
    const cols = gridColumns(348, [61.1, 55.1, 62, 73.1, 54.4]);
    expect(cols[3]).toBeCloseTo(73.1);
    for (const i of [0, 1, 2, 4]) expect(cols[i]).toBeCloseTo(68.725);
    expect(cols.reduce((a, b) => a + b, 0)).toBeCloseTo(348);
  });
});
