"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ProductWithImages } from "@/data/products";
import { loadChannel } from "@/lib/channel";
import type { ShopProductRow } from "@/lib/extra-products";
import type { NewsRow, Settings, StoryRow } from "@/lib/site-data";
import { currentSession, forgotPassword, isAdmin, signIn, signOut, supabaseEnabled, type Session } from "@/lib/supabase";
import { Account } from "./account";
import { AddProduct } from "./add-product";
import { Analytics, BarList, Big, DailyColumns, dashboardData } from "./analytics";
import { Archive, archiveEntries } from "./archive";
import {
  ORDER_STATUS,
  REVIEW_STATUS,
  buildItems,
  errorText,
  liveApi,
  localApi,
  methodLabel,
  plural,
  productUrl,
  sum,
  when,
  type Api,
  type Event,
  type Names,
  type Order,
  type OrderPatch,
  type OrderStatus,
  type PasswordRequest,
  type Review,
  type ReviewStatus,
} from "./data";
import { GoodsContext } from "./goods";
import { NewsAdmin } from "./news-admin";
import { Products } from "./products-admin";
import { Receipts } from "./receipts";
import { SettingsAdmin } from "./settings-admin";
import { Avatar, MeContext, OWNER, STAFF, StaffBadge, myName, staffByName, useMe, type Staff } from "./staff";
import { StoriesAdmin, cleanupStories } from "./stories-admin";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

type Tab = "overview" | "analytics" | "orders" | "receipts" | "reviews" | "products" | "add" | "archive" | "stories" | "news" | "settings" | "account";
const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "overview", label: "Дашборд", icon: "M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6v-9h-6v9Zm0-16v5h6V4h-6Z" },
  { id: "analytics", label: "Аналитика", icon: "M4 20V10m6 10V4m6 16v-7m4 7H3" },
  { id: "orders", label: "Заказы", icon: "M5 8h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9L5 8Zm4 2V6.5a3 3 0 0 1 6 0V10" },
  { id: "receipts", label: "Чеки", icon: "M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6m-6 4h6m-6 4h3" },
  { id: "reviews", label: "Отзывы", icon: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9L12 3.5Z" },
  { id: "products", label: "Товары", icon: "M4 7l8-4 8 4-8 4-8-4Zm0 0v10l8 4m-8-14 8 4m0 10V11m0 10 8-4V7" },
  { id: "add", label: "Добавить товар", icon: "M12 5v14M5 12h14" },
  { id: "archive", label: "Архив", icon: "M4 5h16v4H4V5Zm1.5 4v10h13V9M10 13h4" },
  { id: "stories", label: "Истории", icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-2-12.2v6.4l5-3.2-5-3.2Z" },
  { id: "news", label: "Уведомления", icon: "M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Zm4 4.5a2 2 0 0 0 4 0" },
  { id: "settings", label: "Настройки сайта", icon: "M4 7h9m5 0h2M4 17h2m5 0h9M15.5 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm-7 10a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" },
  { id: "account", label: "Мой аккаунт", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7.5 8a7.5 7.5 0 0 1 15 0" },
];

function Icon({ d, size = 18 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d={d} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function Stars({ n }: { n: number }) {
  return (
    <span className="inline-flex gap-0.5 text-[var(--a-star)]" aria-label={`${n} из 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width="14" height="14" viewBox="0 0 24 24" aria-hidden>
          <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8L12 2.8z" fill={i <= n ? "currentColor" : "var(--a-line)"} />
        </svg>
      ))}
    </span>
  );
}

/** Логотип как в шапке сайта: подпись и золотая таблетка UZ */
function Logo({ className }: { className: string }) {
  return (
    <p className={`flex items-center gap-[0.12em] whitespace-nowrap font-script leading-none ${className}`}>
      Beautybrand
      <span className="pan mt-[0.12em] grid size-[0.72em] place-items-center rounded-full font-sans text-[#4a3214]" aria-hidden>
        <span className="text-[0.27em] font-bold leading-none">UZ</span>
      </span>
    </p>
  );
}

/* ——————————————————— вход ——————————————————— */

function Login({ onDone, demo }: { onDone: (s: Session, name: string) => void; demo: (name: string) => void }) {
  const [who, setWho] = useState<Staff | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** «Забыли пароль?»: спросить → просьба отправлена */
  const [forgot, setForgot] = useState<"off" | "ask" | "sent">("off");

  const pick = (s: Staff) => {
    setWho(s);
    setEmail(s.login);
    setPassword("");
    setError("");
    setForgot("off");
  };

  async function askReset() {
    if (!who) return;
    setError("");
    setBusy(true);
    try {
      await forgotPassword(who.name);
      setForgot("sent");
    } catch (e) {
      setError(errorText(e, "Не удалось отправить просьбу."));
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) return setError("Введите логин (почту) и пароль.");
    setBusy(true);
    try {
      const s = await signIn(email.trim(), password);
      if (!(await isAdmin(s.access_token).catch(() => false))) {
        signOut();
        setError("У этого аккаунта нет доступа к админке. Добавьте его в таблицу admins (см. supabase/admin.sql).");
      } else onDone(s, (await myName(s.access_token)) ?? who?.name ?? "");
    } catch (err) {
      setError(err instanceof Error && err.message === "wrong" ? "Неверный логин или пароль." : "База не отвечает. Проверьте интернет. Если он работает, база уснула: зайдите на supabase.com, откройте проект и нажмите «Restore project».");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-12">
      <div className="a-in w-full max-w-md">
        <Logo className="justify-center text-6xl" />
        <p className="mt-3 text-center text-sm text-[var(--a-muted)]">Админка магазина</p>

        {!who ? (
          <section className="a-panel mt-8 p-6" aria-labelledby="who-title">
            <h1 id="who-title" className="font-display text-center text-xl">
              Кто сегодня работает?
            </h1>
            <p className="mt-1 text-center text-sm text-[var(--a-muted)]">Выберите себя, и все ваши действия будут подписаны вашим именем.</p>
            <ul className="mt-6 grid gap-2.5">
              {STAFF.map((s) => (
                <li key={s.name}>
                  <button
                    type="button"
                    onClick={() => pick(s)}
                    className="group flex w-full items-center gap-4 rounded-2xl border border-[var(--a-line)] bg-[var(--a-bg)] px-4 py-3.5 text-left transition-colors hover:border-[var(--a-accent)]"
                  >
                    <Avatar name={s.name} size={44} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{s.name}</span>
                      <span className="block text-xs text-[var(--a-muted)]">{s.role}</span>
                    </span>
                    <span aria-hidden className="text-[var(--a-muted)] transition-transform group-hover:translate-x-1 group-hover:text-[var(--a-accent)]">
                      →
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <section className="a-panel mt-8 p-6" aria-labelledby="hello-title">
            <div className="flex items-center gap-3">
              <Avatar name={who.name} size={44} />
              <div className="min-w-0 flex-1">
                <h1 id="hello-title" className="font-display text-xl">
                  Здравствуйте, {who.name}!
                </h1>
                <p className="text-xs text-[var(--a-muted)]">{who.role}</p>
              </div>
              <button type="button" className="a-btn a-btn-quiet" onClick={() => setWho(null)}>
                Не я
              </button>
            </div>
            {!supabaseEnabled ? (
              <div className="mt-6 space-y-4 text-sm leading-relaxed">
                <p className="text-[var(--a-muted)]">
                  Это копия сайта на вашем компьютере, базы у неё нет, поэтому пароль не нужен. Заказы внутри для примера, а товары, истории и настройки можно менять: правки
                  сохранятся в этом браузере и сразу появятся на этой копии сайта.
                </p>
                <button type="button" className="a-btn a-btn-gold w-full" onClick={() => demo(who.name)}>
                  Войти как {who.name}
                </button>
              </div>
            ) : forgot !== "off" ? (
              <Forgot who={who} state={forgot} busy={busy} error={error} onAsk={askReset} onBack={() => (setForgot("off"), setError(""))} />
            ) : (
              <form onSubmit={submit} noValidate className="mt-6 space-y-4">
                <div>
                  <label htmlFor="a-email" className="mb-1.5 block text-sm font-medium">
                    Логин (почта)
                  </label>
                  <input id="a-email" type="email" autoComplete="username" className="a-input" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="a-pass" className="mb-1.5 block text-sm font-medium">
                    Пароль
                  </label>
                  <input id="a-pass" type="password" autoComplete="current-password" autoFocus className="a-input" value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
                {error ? (
                  <p className="text-sm text-[var(--a-rose)]" role="alert">
                    {error}
                  </p>
                ) : null}
                <button type="submit" className="a-btn a-btn-gold w-full" disabled={busy}>
                  {busy ? "Входим…" : "Войти"}
                </button>
                <button
                  type="button"
                  onClick={() => (setForgot("ask"), setError(""))}
                  className="mx-auto block min-h-11 px-3 text-sm text-[var(--a-muted)] underline-offset-4 hover:text-[var(--a-text)] hover:underline"
                >
                  Забыли пароль?
                </button>
              </form>
            )}
          </section>
        )}
        <p className="mt-6 text-center text-sm">
          <a href={`${BASE}/ru/`} className="text-[var(--a-muted)] underline-offset-4 hover:text-[var(--a-text)] hover:underline">
            ← На сайт
          </a>
        </p>
      </div>
    </main>
  );
}

/** «Забыли пароль?»: на логины письма не приходят — просьба уходит администратору, она ставит новый пароль */
function Forgot({ who, state, busy, error, onAsk, onBack }: { who: Staff; state: "ask" | "sent"; busy: boolean; error: string; onAsk: () => void; onBack: () => void }) {
  const isOwner = who.name === OWNER?.name;
  const owner = OWNER?.name ?? "Администратор";
  return (
    <div className="mt-6 space-y-4 text-sm leading-relaxed" aria-live="polite">
      <h2 className="font-display text-lg">Забыли пароль?</h2>
      {state === "sent" ? (
        <p className="text-[var(--a-green)]" role="status">
          Просьба отправлена. {owner} увидит её в админке и передаст вам новый пароль. Потом его можно сменить в разделе «Мой аккаунт».
        </p>
      ) : isOwner ? (
        <p className="text-[var(--a-muted)]">
          Вы администратор, поэтому новый пароль вам ставят в Supabase → SQL Editor (готовая строка есть в файле <code>supabase/dashboard.sql</code>).
        </p>
      ) : (
        <p className="text-[var(--a-muted)]">
          Письма на логин не приходят, поэтому новый пароль ставит администратор, {owner}. Отправьте просьбу: она увидит её в админке и передаст вам новый
          пароль лично.
        </p>
      )}
      {error ? (
        <p className="text-[var(--a-rose)]" role="alert">
          {error}
        </p>
      ) : null}
      {state === "ask" && !isOwner ? (
        <button type="button" className="a-btn a-btn-gold w-full" disabled={busy} onClick={onAsk}>
          {busy ? "Отправляем…" : "Попросить новый пароль"}
        </button>
      ) : null}
      <button type="button" className="a-btn a-btn-line w-full" onClick={onBack}>
        Назад ко входу
      </button>
    </div>
  );
}

/* ——————————————————— приложение ——————————————————— */

export function AdminApp() {
  const [api, setApi] = useState<Api | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabaseEnabled);
  const [me, setMe] = useState("");

  // уже входили в этом браузере — сразу внутрь
  useEffect(() => {
    if (!supabaseEnabled) return;
    let off = false;
    currentSession()
      .then(async (s) => {
        if (s && (await isAdmin(s.access_token).catch(() => false)) && !off) {
          setMe((await myName(s.access_token)) ?? "");
          setSession(s);
          setApi(liveApi(s.email));
        }
      })
      .finally(() => !off && setReady(true));
    return () => {
      off = true;
    };
  }, []);

  if (!ready) return <div className="min-h-dvh" aria-busy="true" />;
  if (!api)
    return (
        <Login
          onDone={(s, name) => {
            setMe(name);
            setSession(s);
            setApi(liveApi(s.email));
          }}
          demo={(name) => {
            setMe(name);
            setApi(localApi(name));
          }}
        />
    );
  return (
      <MeContext.Provider value={me}>
        <Dashboard
          api={api}
          email={session?.email}
          onExit={() => {
            signOut();
            setSession(null);
            setApi(null);
            setMe("");
          }}
        />
      </MeContext.Provider>
  );
}

function Dashboard({ api, email, onExit }: { api: Api; email?: string; onExit: () => void }) {
  const [tab, setTab] = useState<Tab>("overview");
  const [orders, setOrders] = useState<Order[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [rows, setRows] = useState<ShopProductRow[]>([]);
  const [channel, setChannel] = useState<ProductWithImages[]>([]);
  const [settings, setSettings] = useState<Settings>({});
  const [news, setNews] = useState<NewsRow[]>([]);
  const [stories, setStories] = useState<StoryRow[]>([]);
  const [owner, setOwner] = useState(false);
  const [pwRequests, setPwRequests] = useState<PasswordRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const me = useMe();
  const demo = api.demo;

  // вкладка в адресе (#orders), чтобы можно было сохранить ссылку
  useEffect(() => {
    const read = () => {
      const h = location.hash.slice(1) as Tab;
      if (TABS.some((t) => t.id === h)) setTab(h);
    };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);
  const go = (t: Tab) => {
    setTab(t);
    history.replaceState(null, "", `#${t}`);
    window.scrollTo({ top: 0 });
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const since = new Date(Date.now() - 91 * 86400_000).toISOString();
      const [o, r, e, a, n, st, c, se] = await Promise.all([api.orders(since), api.reviews(), api.events(since), api.products(), api.news(), api.stories(), loadChannel(), api.settings()]);
      setOrders(o);
      setReviews(r);
      setEvents(e);
      setRows(a);
      setNews(n);
      setChannel(c);
      setSettings(se);
      // истории, срок которых вышел больше недели назад, удаляются вместе с фото и видео
      setStories(await cleanupStories(api, st));
      // администратор видит просьбы «Забыли пароль?» (значок у «Мой аккаунт»)
      const own = await api.isOwner();
      setOwner(own);
      setPwRequests(own ? await api.passwordRequests() : []);
    } catch (e) {
      setError(errorText(e, "Не удалось загрузить данные."));
    } finally {
      setLoading(false);
    }
  }, [api]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- загрузка данных при входе
    void load();
  }, [load]);

  // после правок товаров, уведомлений, историй и настроек
  const changed = useCallback(() => {
    void Promise.all([api.products(), api.news(), api.stories(), api.settings()])
      .then(([a, n, st, se]) => {
        setRows(a);
        setNews(n);
        setStories(st);
        setSettings(se);
      })
      .catch(() => setError("Не удалось обновить список. Нажмите «Обновить»."));
  }, [api]);

  const goods = useMemo(() => buildItems(channel, rows), [channel, rows]);
  // названия и для товаров из архива: они остались в старых заказах и отзывах
  const names = useMemo<Names>(() => new Map(goods.all.map((p) => [p.slug, { brand: p.brand, name: p.name, category: p.category }])), [goods]);

  async function patchOrder(id: number, patch: OrderPatch) {
    const now = new Date().toISOString();
    const signed: Partial<Order> = {
      ...patch,
      updated_by: me || null,
      updated_at: now,
      ...("after_sale" in patch ? { after_sale_by: patch.after_sale ? me || null : null } : {}),
      // время и автор заметки: в базе их ставит триггер orders_staff, здесь — сразу на экране
      ...("note" in patch ? { note_at: patch.note ? now : null, note_by: patch.note ? me || null : null } : {}),
    };
    setOrders((list) => list.map((o) => (o.id === id ? { ...o, ...signed } : o)));
    try {
      await api.updateOrder(id, patch);
    } catch (e) {
      setError(errorText(e, "Изменение заказа не сохранилось."));
    }
  }
  async function moderate(id: string, status: ReviewStatus | "delete") {
    setReviews((list) => (status === "delete" ? list.filter((r) => r.id !== id) : list.map((r) => (r.id === id ? { ...r, status, moderated_by: me || null } : r))));
    try {
      await api.moderate(id, status);
    } catch (e) {
      setError(errorText(e, "Изменение отзыва не сохранилось."));
    }
  }

  const newOrders = orders.filter((o) => o.status === "new").length;
  const pending = reviews.filter((r) => r.status === "pending").length;
  const counts: Partial<Record<Tab, number>> = { orders: newOrders, reviews: pending, account: pwRequests.length, archive: 0 };

  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      {/* боковое меню на компьютере; на телефоне и планшете — шапка сверху и панель вкладок снизу (MobileNav) */}
      {/* на компьютере: логотип, меню и нижний блок — столбиком; меню не помещается по высоте — прокручивается само, на нижний блок не наезжает */}
      <aside className="sticky top-0 z-20 border-b border-[var(--a-line)] bg-[var(--a-bg)]/95 backdrop-blur lg:flex lg:h-dvh lg:flex-col lg:border-b-0 lg:border-r lg:bg-transparent">
        <div className="flex items-center justify-between gap-3 px-4 py-3 lg:block lg:shrink-0 lg:px-5 lg:py-7 lg:[@media(max-height:820px)]:py-5">
          <div>
            <Logo className="text-3xl lg:text-[2.1rem]" />
            <p className="mt-1.5 hidden text-xs text-[var(--a-muted)] lg:block">Админка магазина</p>
          </div>
          {me ? (
            <button type="button" onClick={() => go("account")} aria-label={`Мой аккаунт: ${me}`} className="grid size-11 place-items-center rounded-full lg:hidden">
              <Avatar name={me} size={32} />
            </button>
          ) : null}
        </div>
        <nav aria-label="Разделы админки" className="hidden flex-col gap-1 px-3 py-1 [scrollbar-width:thin] lg:flex lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain lg:[@media(max-height:820px)]:gap-0.5">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => go(t.id)}
              aria-current={tab === t.id ? "page" : undefined}
              className="a-tab group flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[var(--a-muted)] transition-colors hover:text-[var(--a-text)] lg:[@media(max-height:820px)]:py-2"
            >
              <span className="a-tab-mark hidden h-5 w-0.5 rounded-full bg-transparent lg:block" aria-hidden />
              <Icon d={t.icon} />
              {t.label}
              {counts[t.id] ? <span className="a-num ml-auto rounded-full bg-[var(--a-accent)] px-1.5 text-[0.7rem] font-bold leading-5 text-[var(--a-on-accent)]">{counts[t.id]}</span> : null}
            </button>
          ))}
        </nav>
        <div className="hidden shrink-0 space-y-2 border-t border-[var(--a-line)] p-5 text-sm lg:block lg:[@media(max-height:820px)]:py-4">
          <ThemeToggle wide />
          {me ? (
            <div className="flex items-center gap-2.5 pt-1">
              <Avatar name={me} size={30} />
              <div className="min-w-0 leading-tight">
                <p className="truncate font-medium">{me}</p>
                <p className="truncate text-xs text-[var(--a-muted)]">{staffByName(me)?.role ?? email}</p>
              </div>
            </div>
          ) : (
            <p className="truncate pt-1 text-xs text-[var(--a-muted)]">{email}</p>
          )}
          <div className="flex gap-2">
            <a href={`${BASE}/ru/`} className="a-btn a-btn-line flex-1" target="_blank" rel="noopener">
              Сайт
            </a>
            <button type="button" onClick={onExit} className="a-btn a-btn-quiet flex-1">
              Выйти
            </button>
          </div>
        </div>
      </aside>

      <main id="main" className="min-w-0 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-6 sm:px-8 lg:px-10 lg:pb-16 lg:pt-9">
        {error ? (
          <p className="a-panel mb-6 border-[var(--a-rose)]/40 px-4 py-3 text-sm text-[var(--a-rose)]" role="alert">
            {error}
          </p>
        ) : null}

        {demo ? (
          <p className="a-panel mb-6 border-[var(--a-line-strong)] px-4 py-3 text-sm text-[var(--a-muted)]">
            <span className="font-semibold text-[var(--a-accent)]">Копия на вашем компьютере.</span> Старые заказы и отзывы здесь для примера. Товары, истории, уведомления и настройки меняются
            по-настоящему, но только в этом браузере.
          </p>
        ) : null}

        <GoodsContext.Provider value={goods.live}>
        <div key={tab} className="a-in">
          {tab === "overview" ? (
            <Overview orders={orders} reviews={reviews} names={names} loading={loading} go={go} onReload={load} />
          ) : tab === "analytics" ? (
            <Analytics orders={orders} events={events} reviews={reviews} names={names} demo={demo} />
          ) : tab === "orders" ? (
            <Orders orders={orders} loading={loading} onPatch={patchOrder} onReload={load} />
          ) : tab === "receipts" ? (
            <Receipts orders={orders} onPatch={patchOrder} />
          ) : tab === "reviews" ? (
            <Reviews reviews={reviews} names={names} loading={loading} onModerate={moderate} />
          ) : tab === "add" ? (
            <AddProduct api={api} items={goods.all} onSaved={changed} />
          ) : tab === "archive" ? (
            <Archive api={api} items={goods.archive} onChange={changed} onBack={() => go("products")} />
          ) : tab === "stories" ? (
            <StoriesAdmin api={api} stories={stories} settings={settings} onChange={changed} />
          ) : tab === "news" ? (
            <NewsAdmin api={api} news={news} onChange={changed} />
          ) : tab === "settings" ? (
            <SettingsAdmin key={loading && !settings.updated_at ? "wait" : "ready"} api={api} settings={settings} loading={loading} onChange={changed} />
          ) : tab === "account" ? (
            <Account api={api} owner={owner} requests={pwRequests} onRequests={setPwRequests} />
          ) : (
            <Products api={api} items={goods.live} archived={archiveEntries(goods.archive).length} loading={loading} onAdd={() => go("add")} onArchive={() => go("archive")} onChange={changed} />
          )}
        </div>
        </GoodsContext.Provider>
      </main>
      <MobileNav tab={tab} go={go} counts={counts} me={me} email={email} onExit={onExit} />
    </div>
  );
}

/* ——————————————————— телефон и планшет: панель вкладок снизу ——————————————————— */

/** под большим пальцем — четыре раздела, которые открывают чаще всего; остальное — в «Ещё» */
const BAR: Tab[] = ["overview", "orders", "products", "receipts"];
const MORE_ICON = "M5 7h14M5 12h14M5 17h14";

function Count({ n }: { n?: number }) {
  return n ? (
    <span className="a-num absolute -right-2.5 -top-1.5 min-w-[1.1rem] rounded-full bg-[var(--a-accent)] px-1 text-center text-[0.65rem] font-bold leading-[1.1rem] text-[var(--a-on-accent)]">
      {n}
    </span>
  ) : null;
}

function MobileNav({
  tab,
  go,
  counts,
  me,
  email,
  onExit,
}: {
  tab: Tab;
  go: (t: Tab) => void;
  counts: Partial<Record<Tab, number>>;
  me: string;
  email?: string;
  onExit: () => void;
}) {
  const [more, setMore] = useState(false);
  const reduce = useReducedMotion();
  const rest = TABS.filter((t) => !BAR.includes(t.id));
  const inMore = !BAR.includes(tab);
  const moreCount = rest.reduce((n, t) => n + (counts[t.id] ?? 0), 0);

  useEffect(() => {
    if (!more) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMore(false);
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [more]);

  const pick = (t: Tab) => {
    setMore(false);
    go(t);
  };
  const line = (
    <motion.span
      layoutId="a-bar-line"
      aria-hidden
      className="absolute inset-x-[30%] top-0 h-[2px] rounded-full bg-[var(--a-accent)]"
      transition={reduce ? { duration: 0 } : { type: "spring", bounce: 0.2, duration: 0.5 }}
    />
  );
  const item = (on: boolean) =>
    `relative flex h-full w-full flex-col items-center justify-center gap-1 text-[0.68rem] font-medium transition-colors ${on ? "text-[var(--a-accent)]" : "text-[var(--a-muted)] active:text-[var(--a-text)]"}`;

  return (
    <>
      <nav
        aria-label="Разделы админки"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--a-line)] bg-[var(--a-bg)]/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-18px_40px_-28px_rgba(0,0,0,0.6)] backdrop-blur-md lg:hidden"
      >
        <ul className="mx-auto grid h-16 max-w-xl grid-cols-5">
          {BAR.map((id) => {
            const t = TABS.find((x) => x.id === id)!;
            const on = tab === id;
            return (
              <li key={id}>
                <button type="button" onClick={() => pick(id)} aria-current={on ? "page" : undefined} className={item(on)}>
                  {on ? line : null}
                  <span className="relative">
                    <Icon d={t.icon} size={22} />
                    <Count n={counts[id]} />
                  </span>
                  {t.label}
                </button>
              </li>
            );
          })}
          <li>
            <button type="button" onClick={() => setMore(true)} aria-haspopup="dialog" aria-expanded={more} className={item(inMore)}>
              {inMore ? line : null}
              <span className="relative">
                <Icon d={MORE_ICON} size={22} />
                <Count n={moreCount} />
              </span>
              {inMore ? TABS.find((t) => t.id === tab)?.label.split(" ")[0] : "Ещё"}
            </button>
          </li>
        </ul>
      </nav>

      <AnimatePresence>
        {more ? (
          <>
            <motion.div
              key="shade"
              aria-hidden
              className="fixed inset-0 z-40 bg-black/55 lg:hidden"
              onClick={() => setMore(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            />
            <motion.div
              key="sheet"
              role="dialog"
              aria-modal="true"
              aria-label="Все разделы"
              className="fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-[1.75rem] border-t border-[var(--a-line-strong)] bg-[var(--a-panel)] px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2 lg:hidden"
              initial={reduce ? { opacity: 0 } : { y: "100%" }}
              animate={reduce ? { opacity: 1 } : { y: 0 }}
              exit={reduce ? { opacity: 0 } : { y: "100%" }}
              transition={{ type: "spring", bounce: 0, duration: 0.38 }}
              drag={reduce ? false : "y"}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.6 }}
              onDragEnd={(_, i) => (i.offset.y > 80 || i.velocity.y > 500) && setMore(false)}
            >
              {/* ручка: шторку можно смахнуть вниз */}
              <span aria-hidden className="mx-auto mb-3 block h-1 w-10 rounded-full bg-[var(--a-line-strong)]" />
              {me ? (
                <div className="mb-3 flex items-center gap-3 px-1">
                  <Avatar name={me} size={40} />
                  <div className="min-w-0 leading-tight">
                    <p className="truncate font-medium">{me}</p>
                    <p className="truncate text-xs text-[var(--a-muted)]">{staffByName(me)?.role ?? email}</p>
                  </div>
                </div>
              ) : null}
              <ul className="grid grid-cols-2 gap-2">
                {rest.map((t) => {
                  const on = tab === t.id;
                  return (
                    // нечётный последний раздел — на всю ширину, без пустого места рядом
                    <li key={t.id} className="odd:last:col-span-2">
                      <button
                        type="button"
                        onClick={() => pick(t.id)}
                        aria-current={on ? "page" : undefined}
                        className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border px-3.5 text-left text-sm transition-colors ${
                          on ? "border-[var(--a-accent)] text-[var(--a-accent)]" : "border-[var(--a-line)] bg-[var(--a-bg)] active:border-[var(--a-line-strong)]"
                        }`}
                      >
                        <Icon d={t.icon} size={20} />
                        <span className="min-w-0 flex-1">{t.label}</span>
                        {counts[t.id] ? (
                          <span className="a-num rounded-full bg-[var(--a-accent)] px-1.5 text-[0.7rem] font-bold leading-5 text-[var(--a-on-accent)]">{counts[t.id]}</span>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-3 flex gap-2">
                <div className="min-w-0 flex-1">
                  <ThemeToggle wide />
                </div>
                <a href={`${BASE}/ru/`} className="a-btn a-btn-line" target="_blank" rel="noopener">
                  Сайт
                </a>
                <button type="button" onClick={onExit} className="a-btn a-btn-quiet">
                  Выйти
                </button>
              </div>
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </>
  );
}

function Head({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <h1 className="font-display text-3xl font-medium sm:text-4xl">{title}</h1>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="a-panel px-5 py-10 text-center text-sm text-[var(--a-muted)]">{children}</p>;
}

function StatusChip({ s }: { s: { label: string; color: string } }) {
  return (
    <span className="a-chip" style={{ color: s.color, background: "color-mix(in srgb, currentColor 13%, transparent)" }}>
      {s.label}
    </span>
  );
}

/* ——————————————————— обзор ——————————————————— */

function Overview({ orders, reviews, names, loading, go, onReload }: { orders: Order[]; reviews: Review[]; names: Names; loading: boolean; go: (t: Tab) => void; onReload: () => void }) {
  const d = useMemo(() => dashboardData(orders, names), [orders, names]);
  const pending = reviews.filter((r) => r.status === "pending");
  const change = d.weekChange === null ? undefined : `${d.weekChange >= 0 ? "+" : "−"}${Math.abs(Math.round(d.weekChange * 100))}% к прошлой неделе`;
  const stats = [
    { label: "Сегодня", value: sum(d.todayRevenue), note: `${d.todayCount} ${plural(d.todayCount, "заказ", "заказа", "заказов")}`, tab: "orders" as Tab },
    { label: "За 7 дней", value: sum(d.weekRevenue), note: change, tab: "analytics" as Tab },
    { label: "Новые заказы", value: String(orders.filter((o) => o.status === "new").length), note: "ждут подтверждения", tab: "orders" as Tab },
    { label: "Отзывы на проверке", value: String(pending.length), note: "нужно опубликовать или отклонить", tab: "reviews" as Tab },
  ];
  return (
    <>
      <Head title="Дашборд">
        <button type="button" className="a-btn a-btn-line" onClick={() => go("analytics")}>
          Подробная аналитика
        </button>
        <button type="button" className="a-btn a-btn-line" onClick={onReload} disabled={loading}>
          {loading ? "Загружаем…" : "Обновить"}
        </button>
      </Head>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map((s) => (
          <button key={s.label} type="button" onClick={() => go(s.tab)} className="a-panel group min-w-0 p-4 text-left transition-colors hover:border-[var(--a-line-strong)] sm:p-5">
            <p className="text-xs text-[var(--a-muted)]">{s.label}</p>
            <Big value={s.value} className="mt-2" />
            {s.note ? <p className="mt-1 text-xs text-[var(--a-muted)]">{s.note}</p> : null}
          </button>
        ))}
      </div>
      <div className="mt-3 grid gap-3 xl:grid-cols-[1.5fr_1fr]">
        <section className="a-panel min-w-0 p-5">
          <h2 className="font-display text-lg">Выручка за 14 дней</h2>
          <div className="mt-4">
            <DailyColumns data={d.daily} height={190} />
          </div>
        </section>
        <section className="a-panel min-w-0 p-5">
          <h2 className="font-display text-lg">Топ товаров недели</h2>
          <div className="mt-4">{d.top.length ? <BarList data={d.top} /> : <p className="text-sm text-[var(--a-muted)]">Заказов за неделю пока нет.</p>}</div>
        </section>
      </div>
      <h2 className="font-display mb-3 mt-10 text-xl">Последние заказы</h2>
      {orders.length ? (
        <ul className="a-panel divide-y divide-[var(--a-line)]">
          {orders.slice(0, 5).map((o) => (
            <li key={o.id}>
              <button type="button" onClick={() => go("orders")} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 text-left text-sm hover:bg-[var(--a-raised)]/50">
                <span className="a-num font-semibold">№{o.id}</span>
                <span className="hidden text-[var(--a-muted)] sm:inline">{when(o.created_at)}</span>
                <span className="min-w-0 flex-1 truncate">{o.name}</span>
                <span className="a-num">{sum(o.total)}</span>
                <StatusChip s={ORDER_STATUS[o.status]} />
                <StaffBadge name={o.updated_by} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>{loading ? "Загружаем…" : "Заказов пока нет. Они появятся здесь, как только покупатель отправит корзину."}</Empty>
      )}
    </>
  );
}

/* ——————————————————— заказы ——————————————————— */

function Orders({ orders, loading, onPatch, onReload }: { orders: Order[]; loading: boolean; onPatch: (id: number, p: OrderPatch) => void; onReload: () => void }) {
  const [filter, setFilter] = useState<OrderStatus | "all">("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const digits = s.replace(/\D/g, "");
    return orders.filter(
      (o) =>
        (filter === "all" || o.status === filter) &&
        (!s || o.name.toLowerCase().includes(s) || (o.code ?? "").toLowerCase().includes(s) || (digits.length >= 3 && o.phone.replace(/\D/g, "").includes(digits))),
    );
  }, [orders, filter, q]);
  return (
    <>
      <Head title="Заказы">
        <button type="button" className="a-btn a-btn-line" onClick={onReload} disabled={loading}>
          {loading ? "Загружаем…" : "Обновить"}
        </button>
      </Head>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(["all", ...Object.keys(ORDER_STATUS)] as (OrderStatus | "all")[]).map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className="a-tab rounded-full px-3.5 py-1.5 text-sm text-[var(--a-muted)] hover:text-[var(--a-text)]">
              {f === "all" ? "Все" : ORDER_STATUS[f].label}
              <span className="a-num ml-1.5 opacity-60">{f === "all" ? orders.length : orders.filter((o) => o.status === f).length}</span>
            </button>
          ))}
        </div>
        <input className="a-input lg:max-w-xs" type="search" placeholder="Имя, телефон или номер" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Поиск заказа" />
      </div>
      {list.length ? (
        <ul className="space-y-2.5">
          {list.map((o) => (
            <li key={o.id} className="a-panel overflow-hidden">
              <button type="button" onClick={() => setOpen(open === o.id ? null : o.id)} aria-expanded={open === o.id} className="flex w-full flex-wrap items-center gap-x-5 gap-y-1.5 px-5 py-4 text-left">
                <span className="a-num font-semibold">№{o.id}</span>
                <span className="text-sm text-[var(--a-muted)]">{when(o.created_at)}</span>
                <span className="min-w-0 flex-1 truncate max-sm:order-last max-sm:basis-full">{o.name}</span>
                <span className="hidden font-mono text-xs text-[var(--a-muted)] xl:inline">{o.code}</span>
                <span className="hidden text-sm text-[var(--a-muted)] md:inline">{methodLabel(o.method)}</span>
                <span className="a-num font-semibold">{sum(o.total)}</span>
                <StatusChip s={ORDER_STATUS[o.status]} />
                <StaffBadge name={o.updated_by} title={o.updated_by ? `Последней меняла: ${o.updated_by}${o.updated_at ? `, ${when(o.updated_at)}` : ""}` : undefined} />
              </button>
              {open === o.id ? (
                <div className="grid gap-6 border-t border-[var(--a-line)] px-5 py-5 md:grid-cols-[1.2fr_1fr]">
                  <div>
                    <ul className="space-y-2 text-sm">
                      {o.items.map((it, i) => (
                        <li key={i} className="flex justify-between gap-4">
                          <span>
                            {it.name}
                            {it.variant ? <span className="text-[var(--a-muted)]">, {it.variant}</span> : null}
                            <span className="text-[var(--a-muted)]"> × {it.qty}</span>
                          </span>
                          <span className="a-num shrink-0">{sum(it.price * it.qty)}</span>
                        </li>
                      ))}
                    </ul>
                    <dl className="mt-5 space-y-1.5 border-t border-[var(--a-line)] pt-4 text-sm">
                      <div className="flex gap-2">
                        <dt className="w-24 shrink-0 text-[var(--a-muted)]">Телефон</dt>
                        <dd>
                          <a className="a-num select-all underline-offset-4 hover:underline" href={`tel:${o.phone.replace(/[^\d+]/g, "")}`}>
                            {o.phone}
                          </a>
                        </dd>
                      </div>
                      <div className="flex gap-2">
                        <dt className="w-24 shrink-0 text-[var(--a-muted)]">Получение</dt>
                        <dd>
                          {methodLabel(o.method)}
                          {o.address ? `, ${o.address}` : ""}
                        </dd>
                      </div>
                      <div className="flex gap-2">
                        <dt className="w-24 shrink-0 text-[var(--a-muted)]">Язык</dt>
                        <dd>{o.lang === "ru" ? "Русский" : "O‘zbekcha"}</dd>
                      </div>
                      {o.comment ? (
                        <div className="flex gap-2">
                          <dt className="w-24 shrink-0 text-[var(--a-muted)]">Комментарий</dt>
                          <dd>{o.comment}</dd>
                        </div>
                      ) : null}
                      {o.code ? (
                        <div className="flex gap-2">
                          <dt className="w-24 shrink-0 text-[var(--a-muted)]">Чек</dt>
                          <dd className="font-mono text-[0.82rem]">{o.code}</dd>
                        </div>
                      ) : null}
                      {o.note ? (
                        <div className="flex gap-2">
                          <dt className="w-24 shrink-0 text-[var(--a-muted)]">Заметка</dt>
                          <dd>
                            <span className="whitespace-pre-line">{o.note}</span>
                            {o.note_at ? (
                              <span className="mt-0.5 block text-xs text-[var(--a-muted)]">
                                {when(o.note_at)}
                                {o.note_by ? ` · ${o.note_by}` : ""}
                              </span>
                            ) : null}
                          </dd>
                        </div>
                      ) : null}
                    </dl>
                  </div>
                  <div className="space-y-4">
                    <fieldset>
                      <legend className="mb-2 text-sm font-medium">Статус</legend>
                      <div className="flex flex-wrap gap-1.5">
                        {(Object.keys(ORDER_STATUS) as OrderStatus[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            aria-pressed={o.status === st}
                            onClick={() => o.status !== st && onPatch(o.id, { status: st })}
                            className="a-tab rounded-full border border-[var(--a-line)] px-3 py-1.5 text-sm text-[var(--a-muted)] hover:text-[var(--a-text)]"
                          >
                            {ORDER_STATUS[st].label}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                    <NoteField id={o.id} value={o.note ?? ""} onSave={(note) => onPatch(o.id, { note: note || null })} />
                  </div>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <Empty>{loading ? "Загружаем…" : filter === "all" && !q ? "Заказов пока нет." : "Таких заказов нет."}</Empty>
      )}
    </>
  );
}

function NoteField({ id, value, onSave }: { id: number; value: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  const [saved, setSaved] = useState(false);
  // сохранённая заметка показана слева, под чеком; здесь поле открывается снова по кнопке
  const [editing, setEditing] = useState(!value);
  if (!editing)
    return (
      <button
        type="button"
        className="a-btn a-btn-line"
        onClick={() => {
          setV(value);
          setSaved(false);
          setEditing(true);
        }}
      >
        Изменить заметку
      </button>
    );
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium" htmlFor={`a-note-${id}`}>
        Заметка менеджера
      </label>
      <textarea
        id={`a-note-${id}`}
        className="a-input min-h-20 resize-y"
        value={v}
        onChange={(e) => {
          setV(e.target.value);
          setSaved(false);
        }}
        placeholder="Например: доставка в субботу после 18:00"
        maxLength={1000}
      />
      <button
        type="button"
        className="a-btn a-btn-line mt-2"
        disabled={saved || v.trim() === value}
        onClick={() => {
          onSave(v.trim());
          setSaved(true);
          setEditing(!v.trim());
        }}
      >
        {saved ? "Сохранено" : "Сохранить заметку"}
      </button>
    </div>
  );
}

/* ——————————————————— отзывы ——————————————————— */

function Reviews({ reviews, names, loading, onModerate }: { reviews: Review[]; names: Names; loading: boolean; onModerate: (id: string, s: ReviewStatus | "delete") => void }) {
  const [filter, setFilter] = useState<ReviewStatus>("pending");
  const list = reviews.filter((r) => r.status === filter);
  const title = (slug: string) => {
    const n = names.get(slug);
    return n ? `${n.brand} ${n.name}` : slug;
  };
  return (
    <>
      <Head title="Отзывы" />
      <div className="mb-4 flex flex-wrap gap-1.5">
        {(Object.keys(REVIEW_STATUS) as ReviewStatus[]).map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className="a-tab rounded-full px-3.5 py-1.5 text-sm text-[var(--a-muted)] hover:text-[var(--a-text)]">
            {REVIEW_STATUS[f].label}
            <span className="a-num ml-1.5 opacity-60">{reviews.filter((r) => r.status === f).length}</span>
          </button>
        ))}
      </div>
      {list.length ? (
        <ul className="grid gap-3 xl:grid-cols-2">
          {list.map((r) => (
            <li key={r.id} className="a-panel flex flex-col p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Stars n={r.rating} />
                <span className="text-xs text-[var(--a-muted)]">{when(r.created_at)}</span>
              </div>
              <p className="mt-3 flex-1 whitespace-pre-line leading-relaxed">{r.text}</p>
              <p className="mt-3 text-sm">
                <span className="font-semibold">{r.name}</span>
                <span className="text-[var(--a-muted)]"> · {title(r.product)} · {r.lang === "ru" ? "RU" : "UZ"}</span>
              </p>
              {r.moderated_by ? (
                <p className="mt-2">
                  <StaffBadge name={r.moderated_by} action={r.status === "approved" ? "опубликовала" : r.status === "rejected" ? "отклонила" : "проверила"} />
                </p>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--a-line)] pt-4">
                {r.status !== "approved" ? (
                  <button type="button" className="a-btn a-btn-gold" onClick={() => onModerate(r.id, "approved")}>
                    Опубликовать
                  </button>
                ) : null}
                {r.status !== "rejected" ? (
                  <button type="button" className="a-btn a-btn-line" onClick={() => onModerate(r.id, "rejected")}>
                    {r.status === "approved" ? "Снять с сайта" : "Отклонить"}
                  </button>
                ) : null}
                <a className="a-btn a-btn-quiet" href={productUrl(r.product)} target="_blank" rel="noopener">
                  Товар на сайте
                </a>
                {r.status === "rejected" ? (
                  <button type="button" className="a-btn a-btn-quiet ml-auto hover:!text-[var(--a-rose)]" onClick={() => onModerate(r.id, "delete")}>
                    Удалить
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>{loading ? "Загружаем…" : filter === "pending" ? "Новых отзывов нет, всё проверено." : "Здесь пока пусто."}</Empty>
      )}
    </>
  );
}

/** Переключатель темы админки: тёмная ↔ светлая, выбор запоминается в браузере */
function ThemeToggle({ wide }: { wide?: boolean }) {
  const [light, setLight] = useState(true);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- тема уже выставлена скриптом до отрисовки, здесь только читаем её
  useEffect(() => setLight(document.body.dataset.theme !== "dark"), []);
  const flip = () => {
    const next = !light;
    setLight(next);
    if (next) delete document.body.dataset.theme;
    else document.body.dataset.theme = "dark";
    try {
      localStorage.setItem("admin-theme", next ? "light" : "dark");
    } catch {}
  };
  const label = light ? "Тёмная тема" : "Светлая тема";
  return (
    <button type="button" onClick={flip} aria-label={label} title={label} className={`a-btn a-btn-line ${wide ? "w-full" : "size-10 px-0"}`}>
      <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        {light ? (
          <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
          </>
        )}
      </svg>
      {wide ? label : null}
    </button>
  );
}
