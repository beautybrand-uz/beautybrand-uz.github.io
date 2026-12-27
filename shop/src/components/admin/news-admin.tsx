"use client";

import { useState } from "react";
import type { NewsRow } from "@/lib/site-data";
import { errorText, when, type Api } from "./data";
import { compressImage } from "./image";
import { LinkField, okLink } from "./link-field";
import { StaffBadge } from "./staff";

/**
 * Уведомления и акции: колокольчик в шапке сайта. Пока записей нет, колокольчика на сайте тоже нет.
 * Запись: метка, заголовок и текст (русский и узбекский), ссылка, фото; можно скрыть.
 */
const TAGS = ["Акция", "Новость", "Новинка"];
type Draft = { id?: string; tag: string; title: string; text: string; title_uz: string; text_uz: string; href: string; img: string | null; published: boolean };
const EMPTY: Draft = { tag: "Акция", title: "", text: "", title_uz: "", text_uz: "", href: "", img: null, published: true };

export function NewsAdmin({ api, news, onChange }: { api: Api; news: NewsRow[]; onChange: () => void }) {
  const [edit, setEdit] = useState<Draft | null>(null);
  const [error, setError] = useState("");

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-3xl font-medium sm:text-4xl">Уведомления</h1>
        {!edit ? (
          <button type="button" className="a-btn a-btn-gold" onClick={() => setEdit(EMPTY)}>
            + Новая запись
          </button>
        ) : null}
      </div>
      <p className="a-panel mb-5 px-4 py-3 text-sm text-[var(--a-muted)]">
        Записи появляются в колокольчике в шапке сайта, новые сверху. Скрытые записи покупатели не видят. Пока нет ни одной записи, колокольчика на сайте тоже нет.
      </p>

      {edit ? (
        <Editor
          api={api}
          draft={edit}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null);
            onChange();
          }}
        />
      ) : null}

      {error ? (
        <p className="a-panel mb-4 border-[var(--a-rose)]/40 px-4 py-3 text-sm text-[var(--a-rose)]" role="alert">
          {error}
        </p>
      ) : null}

      {news.length ? (
        <ul className="a-panel divide-y divide-[var(--a-line)]">
          {news.map((n) => (
            <li key={n.id} className={`flex flex-wrap items-center gap-4 px-5 py-4 ${n.published ? "" : "opacity-60"}`}>
              {n.img ? (
                // eslint-disable-next-line @next/next/no-img-element -- превью
                <img src={n.img} alt="" className="size-12 shrink-0 rounded-lg object-cover" />
              ) : (
                <span aria-hidden className="size-12 shrink-0 rounded-lg bg-[var(--a-raised)]" />
              )}
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="a-chip text-[var(--a-accent)]" style={{ background: "color-mix(in srgb, currentColor 13%, transparent)" }}>
                    {n.tag}
                  </span>
                  {!n.published ? <span className="text-[var(--a-muted)]">скрыто</span> : null}
                  <span className="text-[var(--a-muted)]">{when(n.created_at)}</span>
                  <StaffBadge name={n.updated_by} />
                </p>
                <p className="mt-1.5 truncate font-medium">{n.title}</p>
                {n.text ? <p className="truncate text-sm text-[var(--a-muted)]">{n.text}</p> : null}
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  className="a-btn a-btn-line"
                  onClick={() => setEdit({ id: n.id, tag: n.tag, title: n.title, text: n.text, title_uz: n.title_uz ?? "", text_uz: n.text_uz ?? "", href: n.href ?? "", img: n.img, published: n.published })}
                >
                  Изменить
                </button>
                <button
                  type="button"
                  className="a-btn a-btn-quiet hover:!text-[var(--a-rose)]"
                  onClick={async () => {
                    if (!confirm(`Удалить «${n.title}»?`)) return;
                    setError("");
                    try {
                      await api.deleteNews(n.id);
                      onChange();
                    } catch (e) {
                      setError(errorText(e, "Не удалилось."));
                    }
                  }}
                >
                  Удалить
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="a-panel px-5 py-10 text-center text-sm text-[var(--a-muted)]">Записей пока нет. Добавьте первую, и на сайте появится колокольчик.</p>
      )}
    </>
  );
}

function Editor({ api, draft, onClose, onSaved }: { api: Api; draft: Draft; onClose: () => void; onSaved: () => void }) {
  const [d, setD] = useState(draft);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!d.title.trim()) return setErr("Нужен заголовок.");
    const href = d.href.trim();
    if (!okLink(href)) return setErr("Ссылка должна быть страницей сайта (/catalog) или полным адресом https://…");
    setErr("");
    setBusy(true);
    try {
      const img = file ? await api.upload(await compressImage(file, 600), "news") : d.img;
      await api.saveNews({ ...(d.id ? { id: d.id } : {}), tag: d.tag, title: d.title.trim(), text: d.text.trim(), title_uz: d.title_uz.trim() || null, text_uz: d.text_uz.trim() || null, href: href || null, img, published: d.published });
      onSaved();
    } catch (e) {
      setErr(errorText(e, "Не сохранилось."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="a-panel mb-5 grid gap-4 border-[var(--a-line-strong)] p-5 sm:grid-cols-2 sm:p-6">
      <h2 className="font-display text-xl sm:col-span-2">{d.id ? "Изменить запись" : "Новая запись"}</h2>
      <fieldset className="sm:col-span-2">
        <legend className="mb-1.5 text-sm font-medium">Метка</legend>
        <div className="flex flex-wrap gap-1.5">
          {TAGS.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={d.tag === t}
              onClick={() => setD({ ...d, tag: t })}
              className="a-tab rounded-full border border-[var(--a-line)] px-3.5 py-1.5 text-sm text-[var(--a-muted)] hover:text-[var(--a-text)]"
            >
              {t}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="sm:col-span-2">
        <label htmlFor="n-title" className="mb-1.5 block text-sm font-medium">
          Заголовок
        </label>
        <input id="n-title" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} maxLength={120} className="a-input" placeholder="−10% на второй товар" />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="n-title-uz" className="mb-1.5 block text-sm font-medium">
          Заголовок по-узбекски (необязательно)
        </label>
        <input id="n-title-uz" value={d.title_uz} onChange={(e) => setD({ ...d, title_uz: e.target.value })} maxLength={120} className="a-input" placeholder="Пусто: покажем русский" />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="n-text" className="mb-1.5 block text-sm font-medium">
          Текст
        </label>
        <textarea id="n-text" value={d.text} onChange={(e) => setD({ ...d, text: e.target.value })} maxLength={600} rows={3} className="a-input min-h-24 resize-y" />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="n-text-uz" className="mb-1.5 block text-sm font-medium">
          Текст по-узбекски (необязательно)
        </label>
        <textarea id="n-text-uz" value={d.text_uz} onChange={(e) => setD({ ...d, text_uz: e.target.value })} maxLength={600} rows={3} className="a-input min-h-24 resize-y" />
      </div>
      <div>
        <LinkField id="n-href" label="Ссылка (необязательно)" value={d.href} onChange={(href) => setD({ ...d, href })} />
      </div>
      <div>
        <label htmlFor="n-img" className="mb-1.5 block text-sm font-medium">
          Фото (необязательно)
        </label>
        <input
          id="n-img"
          type="file"
          accept="image/*"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="block w-full text-sm text-[var(--a-muted)] file:mr-3 file:min-h-10 file:rounded-full file:border file:border-[var(--a-line-strong)] file:bg-transparent file:px-4 file:text-sm file:font-semibold file:text-[var(--a-text)]"
        />
      </div>
      <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm">
        <input type="checkbox" checked={d.published} onChange={(e) => setD({ ...d, published: e.target.checked })} className="size-4 accent-[var(--a-accent)]" />
        Показывать на сайте
      </label>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onClose} className="a-btn a-btn-line">
          Отмена
        </button>
        <button type="submit" disabled={busy} className="a-btn a-btn-gold">
          {busy ? "Сохраняем…" : "Сохранить"}
        </button>
      </div>
      {err ? (
        <p role="alert" className="text-sm text-[var(--a-rose)] sm:col-span-2">
          {err}
        </p>
      ) : null}
    </form>
  );
}
