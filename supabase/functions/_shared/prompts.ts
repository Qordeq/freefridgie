/** Промпти Gemini (SPEC §8.4), українською. */
export function photoPrompt(todayIso: string, needName: boolean): string {
  const date = `Сьогодні ${todayIso}. На фото — пакування харчового продукту (ймовірно, український ринок).

ДАТА ПРИДАТНОСТІ (обов'язково):
- Шукай по ВСЬОМУ пакуванню: збоку, на шві, на кришці, витиснену, дрібним шрифтом.
- Позначення: "вжити до", "придатний до", "ВЖ", "кінцевий термін", "best before", "use by", "EXP", "BB".
- Якщо є лише дата виготовлення + термін зберігання ("зберігати 30 діб") — обчисли кінцеву дату, expiryKind = "calculated".
- Якщо вказано лише місяць і рік — візьми останній день місяця, expiryKind = "month_only".
- НЕ плутай дату виготовлення з датою "вжити до".
- Дворічний рік "26" означає 2026.
- Якщо дати не видно або вона нечитабельна — expiresOn = null. НЕ ВГАДУЙ.
- expiresOn у форматі YYYY-MM-DD. expiryRawText — текст дати точно як на пакуванні.
- confidence — твоя впевненість у даті від 0 до 1.`;
  if (!needName) return date;
  return `${date}

НАЗВА:
- name — коротка назва українською: бренд + тип ("Йогурт Галичина 2.2%"). Шукай у назві, складі, тексті виробника. Якщо неможливо визначити — null.
- category — одна з: dairy, meat, vegetables, fruits, bakery, drinks, grocery, frozen, ready, other.
- barcodeDigits — цифри під штрихкодом, якщо видно (лише цифри), інакше null.`;
}

export function webPrompt(barcode: string): string {
  return `Знайди в інтернеті, який харчовий продукт має штрихкод ${barcode} (ймовірно, український ринок,
шукай на сайтах магазинів). Відповідай ЛИШЕ JSON без markdown:
{"name": "коротка назва українською: бренд + тип" | null, "category": "dairy|meat|vegetables|fruits|bakery|drinks|grocery|frozen|ready|other" | null}
Якщо не знайшов точного збігу за цим штрихкодом — {"name": null, "category": null}. НЕ ВГАДУЙ.`;
}
