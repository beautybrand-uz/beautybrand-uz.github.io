import type { Story } from "@/lib/stories";

/** Обложка кружка: фото, а у готовых без фото — значок на спрессованных тенях */
export function StoryCover({ story }: { story: Story }) {
  if (story.icon)
    return (
      <span className="grid size-full place-items-center rounded-full text-white shadow-[inset_0_1px_2px_rgb(255_255_255/0.45),inset_0_-3px_6px_rgb(42_26_21/0.28)]" style={{ background: `radial-gradient(circle at 32% 26%, rgb(255 255 255 / 0.42), transparent 46%), ${story.tone}` }}>
        <svg viewBox="0 0 24 24" fill="none" aria-hidden className="size-[42%]" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
          <path d={story.icon} />
        </svg>
      </span>
    );
  return (
    <span className="relative grid size-full place-items-center overflow-hidden rounded-full bg-white">
      {story.cover ? (
        // eslint-disable-next-line @next/next/no-img-element -- обложка истории из админки или фото товара
        <img src={story.cover} alt="" decoding="async" className="absolute inset-0 size-full object-cover" />
      ) : (
        <span className="text-2xl font-medium text-rose-deep">{story.title.slice(0, 1)}</span>
      )}
    </span>
  );
}
