/** Перемикачі фіч (SPEC §12). Список покупок — Could have, вимикається тут. */
export const featureFlags = {
  shoppingList: true,
  recipes: true,
  audioAssistant: false,
} as const;
