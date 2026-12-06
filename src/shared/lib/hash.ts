/** FNV-1a (32 біт) у base36 — короткий стабільний хеш для id рецептів і ключів кешу. */
export function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (const ch of s) {
    h ^= ch.codePointAt(0) ?? 0;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}
