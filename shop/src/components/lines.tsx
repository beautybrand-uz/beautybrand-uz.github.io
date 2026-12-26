import { splitLines } from "@/lib/lines";

/** Текст, где каждая мысль стоит на своей строке — так его легче читать с телефона. Класть внутрь <p>. */
export function Lines({ text }: { text: string }) {
  return splitLines(text).map((s, i) => (
    <span key={i} className="block not-first:mt-[0.35em]">
      {s}
    </span>
  ));
}
