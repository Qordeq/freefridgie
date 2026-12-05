/**
 * Ширини колонок CSS-сітки `grid-template-columns: repeat(n, 1fr)` (= minmax(auto, 1fr)).
 * Колонка не стискається вужче за свій мінімальний вміст: такі колонки фіксуються
 * на мінімумі, решта ділить залишок порівну. Так поводиться .bar у дизайні:
 * «Сповіщення» (підпис + 2×6px відступу <button>) ширша за інші.
 */
export function gridColumns(available: number, mins: number[]): number[] {
  const fixed = new Set<number>();
  for (;;) {
    const taken = [...fixed].reduce((s, i) => s + (mins[i] ?? 0), 0);
    const share = (available - taken) / (mins.length - fixed.size);
    const over = mins.findIndex((m, i) => !fixed.has(i) && m > share);
    if (over < 0 || fixed.size === mins.length - 1) {
      return mins.map((m, i) => (fixed.has(i) ? m : share));
    }
    fixed.add(over);
  }
}
