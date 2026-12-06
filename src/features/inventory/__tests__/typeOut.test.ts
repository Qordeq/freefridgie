import { typeOut } from '../hooks/useTyping';

describe('typeOut', () => {
  const texts = ['Абв', 'Где'];

  it('друкує абзаци по черзі з курсором у місці друку', () => {
    expect(typeOut(texts, 0)).toEqual(['', '']);
    expect(typeOut(texts, 2)).toEqual(['Аб▎', '']);
    expect(typeOut(texts, 3)).toEqual(['Абв', '']);
    expect(typeOut(texts, 4)).toEqual(['Абв', 'Г▎']);
  });

  it('після кінця тексту — повні абзаци без курсора', () => {
    expect(typeOut(texts, 100)).toEqual(texts);
  });
});
