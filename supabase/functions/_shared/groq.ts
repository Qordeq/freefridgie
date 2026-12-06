import { parseRecipesJson } from './recipes.ts';

/** Запасний постачальник рецептів (SPEC §8.5): Groq, OpenAI-сумісний API. Не налаштовано → null. */
export function groqConfigured(): boolean {
  return Boolean(Deno.env.get('GROQ_API_KEY') && Deno.env.get('GROQ_RECIPES_MODEL'));
}

export async function groqRecipes(prompt: string): Promise<unknown[]> {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${Deno.env.get('GROQ_API_KEY') ?? ''}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: Deno.env.get('GROQ_RECIPES_MODEL'),
      temperature: 0.4,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'Відповідай лише JSON: {"recipes":[{"title":string,"usesProductIds":string[],"usesPantry":string[],"missing":string[],"timeMinutes":number,"servings":number,"steps":string[],"meal":"breakfast"|"lunch"|"dinner","vegetarian":boolean}]}',
        },
        { role: 'user', content: prompt },
      ],
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`groq ${res.status}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return parseRecipesJson(data.choices?.[0]?.message?.content) ?? [];
}
