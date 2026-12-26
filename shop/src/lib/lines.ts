/**
 * Каждая мысль — с новой строки: режем после конца предложения и после «;» (перечисление разного).
 * Уже расставленные переносы (описания из админки) сохраняются.
 */
export function splitLines(text: string): string[] {
  return text
    .replace(/([.!?…]»?)[ \t]+(?=[«@\p{Lu}])/gu, "$1\n")
    .replace(/;[ \t]+/g, ".\n")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => s[0].toUpperCase() + s.slice(1));
}
