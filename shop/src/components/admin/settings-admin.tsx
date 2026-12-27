"use client";

import { useContext, useState } from "react";
import { getDict, type Locale } from "@/lib/i18n";
import { PHONE, STORES, TELEGRAM } from "@/lib/site";
import type { Settings } from "@/lib/site-data";
import { errorText, when, type Api } from "./data";
import { GoodsContext } from "./goods";
import { StaffBadge } from "./staff";

const MAX_PICKS = 10;
const LANGS: [Locale, string][] = [
  ["ru", "По-русски"],
  ["uz", "По-узбекски"],
];

function Block({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <section className="a-panel p-5 sm:p-6">
      <h2 className="font-display text-xl">{title}</h2>
      <p className="mt-1 max-w-[70ch] text-sm leading-relaxed text-[var(--a-muted)]">{hint}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

/**
 * Настройки сайта: «Новинки недели», лента над шапкой, телефон, менеджер, адреса и часы магазинов.
 * Сохраняем только то, что отличается от исходного: пустое поле — как на сайте сейчас.
 */
export function SettingsAdmin({ api, settings, loading, onChange }: { api: Api; settings: Settings; loading: boolean; onChange: () => void }) {
  const goods = useContext(GoodsContext);
  const ribbonOf = (l: Locale) => Array.from({ length: 3 }, (_, i) => settings.ribbon?.[l]?.[i] ?? getDict(l).nav.ribbon[i] ?? "");
  const [picks, setPicks] = useState<string[]>(settings.arrivals ?? []);
  const [q, setQ] = useState("");
  const [ribbon, setRibbon] = useState<Record<Locale, string[]>>({ ru: ribbonOf("ru"), uz: ribbonOf("uz") });
  const [phone, setPhone] = useState(settings.phone ?? PHONE.display);
  const [manager, setManager] = useState(settings.manager ?? TELEGRAM.manager);
  const [stores, setStores] = useState(
    STORES.map((s) => {
      const e = settings.stores?.[s.id];
      return { id: s.id, name: s.name.ru, from: e?.hours?.[0] ?? s.hours[0], to: e?.hours?.[1] ?? s.hours[1], ru: e?.address?.ru ?? s.address.ru, uz: e?.address?.uz ?? s.address.uz };
    }),
  );
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);

  const by = new Map(goods.map((p) => [p.slug, p]));
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length ? goods.filter((p) => !p.hidden && !picks.includes(p.slug) && words.every((w) => `${p.brand} ${p.name}`.toLowerCase().includes(w))).slice(0, 6) : [];
  const move = (i: number, d: -1 | 1) =>
    setPicks((l) => {
      const n = [...l];
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });
  const setStore = (i: number, p: Partial<(typeof stores)[number]>) => setStores(stores.map((s, j) => (j === i ? { ...s, ...p } : s)));

  function check(): string {
    if (phone.replace(/\D/g, "").length < 9) return "Телефон слишком короткий.";
    if (!/^[A-Za-z][A-Za-z0-9_]{3,31}$/.test(manager.trim().replace(/^@/, ""))) return "Имя менеджера в Telegram пишется латиницей, без пробелов: beautybrandcosmetics.";
    for (const s of stores) {
      if (!s.from || !s.to || s.from >= s.to) return `${s.name}: время закрытия должно быть позже открытия.`;
      if (!s.ru.trim() || !s.uz.trim()) return `${s.name}: укажите адрес на двух языках.`;
    }
    return "";
  }

  async function save() {
    const bad = check();
    if (bad) return setNote({ text: bad, bad: true });
    setBusy(true);
    setNote(null);
    // кружки историй меняют в «Историях» — здесь их не теряем
    const next: Settings = settings.circlesOff?.length ? { circlesOff: settings.circlesOff } : {};
    const ph = phone.trim();
    const mg = manager.trim().replace(/^@/, "");
    if (ph !== PHONE.display) next.phone = ph;
    if (mg !== TELEGRAM.manager) next.manager = mg;
    const picked = picks.filter((s) => by.has(s));
    if (picked.length) next.arrivals = picked;
    for (const [l] of LANGS) {
      const lines = ribbon[l].map((x) => x.trim()).filter(Boolean);
      if (lines.length && lines.join("|") !== getDict(l).nav.ribbon.join("|")) next.ribbon = { ...next.ribbon, [l]: lines };
    }
    for (const s of stores) {
      const was = STORES.find((x) => x.id === s.id)!;
      const e: NonNullable<Settings["stores"]>[string] = {};
      if (s.from !== was.hours[0] || s.to !== was.hours[1]) e.hours = [s.from, s.to];
      if (s.ru.trim() !== was.address.ru || s.uz.trim() !== was.address.uz) e.address = { ru: s.ru.trim(), uz: s.uz.trim() };
      if (e.hours || e.address) next.stores = { ...next.stores, [s.id]: e };
    }
    try {
      await api.saveSettings(next);
      setNote({ text: "Сохранено и уже видно на сайте." });
      onChange();
    } catch (e) {
      setNote({ text: errorText(e, "Настройки не сохранились."), bad: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-medium sm:text-4xl">Настройки сайта</h1>
          <p className="mt-2 max-w-[70ch] text-sm leading-relaxed text-[var(--a-muted)]">Контакты и часы меняются сразу везде: в шапке, в подвале, в «Магазинах», в вопросах и в заказе.</p>
        </div>
        {settings.updated_by ? (
          <span className="flex items-center gap-2 text-xs text-[var(--a-muted)]">
            <StaffBadge name={settings.updated_by} action="изменила" />
            {settings.updated_at ? when(settings.updated_at) : null}
          </span>
        ) : null}
      </div>

      <div className="space-y-4">
        <Block title="Новинки недели" hint={`Товары в карусели на главной, до ${MAX_PICKS}. Если ничего не выбрать, сайт сам покажет последние новинки.`}>
          {picks.length ? (
            <ol className="mb-4 divide-y divide-[var(--a-line)] rounded-2xl border border-[var(--a-line)]">
              {picks.map((slug, i) => {
                const p = by.get(slug);
                return (
                  <li key={slug} className="flex items-center gap-3 px-3 py-2 text-sm">
                    <span className="a-num w-5 text-center text-[var(--a-muted)]">{i + 1}</span>
                    {p?.images[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element -- маленькое превью
                      <img src={p.images[0]} alt="" className="size-11 shrink-0 rounded-lg object-cover" />
                    ) : null}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs text-[var(--a-muted)]">{p?.brand ?? "Товара больше нет"}</span>
                      <span className="block truncate">{p?.name ?? slug}</span>
                      {p?.hidden ? <span className="block text-xs text-[var(--a-rose)]">Скрыт, на сайте не покажется</span> : null}
                    </span>
                    <span className="flex shrink-0">
                      <button type="button" className="a-btn a-btn-quiet size-10 px-0" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Выше: ${p?.name ?? slug}`}>
                        ↑
                      </button>
                      <button type="button" className="a-btn a-btn-quiet size-10 px-0" disabled={i === picks.length - 1} onClick={() => move(i, 1)} aria-label={`Ниже: ${p?.name ?? slug}`}>
                        ↓
                      </button>
                      <button type="button" className="a-btn a-btn-quiet size-10 px-0" onClick={() => setPicks(picks.filter((s) => s !== slug))} aria-label={`Убрать: ${p?.name ?? slug}`}>
                        ✕
                      </button>
                    </span>
                  </li>
                );
              })}
            </ol>
          ) : null}
          {picks.length < MAX_PICKS ? (
            <>
              <input className="a-input sm:max-w-md" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Найти товар и добавить" aria-label="Найти товар для новинок" />
              {found.length ? (
                <ul className="mt-2 overflow-hidden rounded-2xl border border-[var(--a-line)] sm:max-w-md">
                  {found.map((p) => (
                    <li key={p.slug}>
                      <button
                        type="button"
                        onClick={() => {
                          setPicks([...picks, p.slug]);
                          setQ("");
                        }}
                        className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-[var(--a-raised)]"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element -- маленькое превью */}
                        <img src={p.images[0]} alt="" className="size-10 shrink-0 rounded-md object-cover" />
                        <span className="min-w-0 flex-1 truncate">
                          <span className="text-[var(--a-muted)]">{p.brand}</span> {p.name}
                        </span>
                        <span aria-hidden className="text-[var(--a-accent)]">
                          +
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : q.trim() ? (
                <p className="mt-2 text-sm text-[var(--a-muted)]">Ничего не нашлось.</p>
              ) : null}
            </>
          ) : null}
        </Block>

        <Block title="Лента над шапкой" hint="Три коротких надписи на тёмной полосе в самом верху. На телефоне видна первая.">
          <div className="grid gap-5 md:grid-cols-2">
            {LANGS.map(([l, title]) => (
              <fieldset key={l} className="space-y-2">
                <legend className="mb-1.5 text-sm font-medium">{title}</legend>
                {ribbon[l].map((v, i) => (
                  <input
                    key={i}
                    className="a-input"
                    value={v}
                    maxLength={40}
                    onChange={(e) => setRibbon({ ...ribbon, [l]: ribbon[l].map((x, j) => (j === i ? e.target.value : x)) })}
                    aria-label={`${title}, надпись ${i + 1}`}
                  />
                ))}
              </fieldset>
            ))}
          </div>
        </Block>

        <Block title="Контакты" hint="Телефон для звонков и менеджер в Telegram, которому уходят заказы с сайта.">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="s-phone" className="mb-1.5 block text-sm font-medium">
                Телефон
              </label>
              <input id="s-phone" type="tel" className="a-input a-num" value={phone} maxLength={24} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div>
              <label htmlFor="s-manager" className="mb-1.5 block text-sm font-medium">
                Менеджер в Telegram
              </label>
              <input id="s-manager" className="a-input" value={manager} maxLength={33} onChange={(e) => setManager(e.target.value)} autoCapitalize="none" spellCheck={false} />
              <p className="mt-1.5 text-xs text-[var(--a-muted)]">
                Проверьте:{" "}
                <a href={`https://t.me/${manager.trim().replace(/^@/, "")}`} target="_blank" rel="noopener" className="underline underline-offset-4">
                  t.me/{manager.trim().replace(/^@/, "")}
                </a>
              </p>
            </div>
          </div>
        </Block>

        <Block title="Магазины" hint="Адрес и часы работы. По часам сайт сам пишет «Открыто» или «Закрыто».">
          <div className="grid gap-5 lg:grid-cols-2">
            {stores.map((s, i) => (
              <fieldset key={s.id} className="min-w-0 space-y-3 rounded-2xl border border-[var(--a-line)] p-4">
                <legend className="px-2 font-display text-lg">{s.name}</legend>
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-sm">
                    <span className="mb-1.5 block font-medium">Открытие</span>
                    <input type="time" className="a-input a-num" value={s.from} onChange={(e) => setStore(i, { from: e.target.value })} />
                  </label>
                  <label className="text-sm">
                    <span className="mb-1.5 block font-medium">Закрытие</span>
                    <input type="time" className="a-input a-num" value={s.to} onChange={(e) => setStore(i, { to: e.target.value })} />
                  </label>
                </div>
                {LANGS.map(([l, title]) => (
                  <label key={l} className="block text-sm">
                    <span className="mb-1.5 block font-medium">Адрес {title.toLowerCase()}</span>
                    <input className="a-input" value={s[l]} maxLength={120} onChange={(e) => setStore(i, { [l]: e.target.value })} />
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
          <p className="mt-3 text-xs text-[var(--a-muted)]">Кнопки «Карта» и «Маршрут» ведут на прежний адрес. Если магазин переедет, их нужно поменять в коде сайта.</p>
        </Block>
      </div>

      <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 mt-5 flex justify-center lg:bottom-5">
        <div className="a-float flex max-w-full flex-wrap items-center justify-center gap-3 rounded-3xl p-2 pl-5 text-sm">
          <span role="status" style={{ color: note ? (note.bad ? "var(--a-rose)" : "var(--a-green)") : "var(--a-muted)" }}>
            {note?.text ?? "Изменения появятся на сайте после сохранения."}
          </span>
          <button type="button" className="a-btn a-btn-gold" onClick={() => void save()} disabled={busy || loading}>
            {busy ? "Сохраняем…" : "Сохранить"}
          </button>
        </div>
      </div>
    </>
  );
}
