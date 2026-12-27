/**
 * Минимальный клиент Supabase на fetch (REST, вход по паролю, загрузка фото и видео), без SDK.
 * Ключи при сборке: NEXT_PUBLIC_SUPABASE_URL и NEXT_PUBLIC_SUPABASE_ANON_KEY.
 * anon-ключ публичный по замыслу Supabase: доступ ограничивают правила RLS (supabase/*.sql).
 */
export const SB_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim().replace(/\/+$/, "");
export const SB_KEY = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
export const supabaseEnabled = Boolean(SB_URL && SB_KEY);

export type Session = { access_token: string; refresh_token: string; expires_at: number; email: string };

const SESSION_KEY = "bb-admin-session";
/** Папка файлов админки: фото товаров, уведомлений, истории */
const BUCKET = "product-images";

/** Старый anon-ключ — JWT («eyJ…»). Новый («sb_publishable_…») в Authorization не кладём: Supabase узнаёт его по apikey */
const KEY_IS_JWT = SB_KEY.startsWith("eyJ");

export function headers(token?: string): Record<string, string> {
  const bearer = token ?? (KEY_IS_JWT ? SB_KEY : "");
  return { apikey: SB_KEY, ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}), "Content-Type": "application/json" };
}

export async function rest<T = unknown>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const { token, ...rest } = init;
  const res = await fetch(`${SB_URL}/rest/v1/${path}`, { ...rest, headers: { ...headers(token), ...(rest.headers ?? {}) } });
  if (!res.ok) throw new Error(`${res.status} ${await res.text().catch(() => "")}`);
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** Supabase отдаёт не больше 1000 строк за раз — длинные списки забираем частями (в path нужен order) */
export async function restAll<T>(path: string, max: number, token?: string): Promise<T[]> {
  const PAGE = 1000;
  const out: T[] = [];
  while (out.length < max) {
    const part = await rest<T[]>(`${path}&limit=${Math.min(PAGE, max - out.length)}&offset=${out.length}`, { token });
    out.push(...part);
    if (part.length < PAGE) break;
  }
  return out;
}

function toSession(j: { access_token: string; refresh_token: string; expires_in: number; user?: { email?: string } }, email?: string): Session {
  return {
    access_token: j.access_token,
    refresh_token: j.refresh_token,
    expires_at: Date.now() + j.expires_in * 1000,
    email: j.user?.email ?? email ?? "",
  };
}

export async function signIn(email: string, password: string): Promise<Session> {
  const res = await fetch(`${SB_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(res.status === 400 ? "wrong" : String(res.status));
  const s = toSession(await res.json(), email);
  save(s);
  return s;
}

/** Обновление входа — одно на все запросы, которые его ждут: второй раз тот же refresh_token не примут */
let refreshing: Promise<Session | null> | null = null;
function refresh(s: Session): Promise<Session | null> {
  refreshing ??= fetch(`${SB_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ refresh_token: s.refresh_token }),
  })
    .then(async (res) => {
      if (!res.ok) return null;
      const n = toSession(await res.json(), s.email);
      save(n);
      return n;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

function save(s: Session | null) {
  try {
    if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* хранилище недоступно — сессия живёт до перезагрузки */
  }
}

/** Сохранённая сессия; за минуту до истечения обновляется */
export async function currentSession(): Promise<Session | null> {
  let s: Session | null = null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    s = raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    s = null;
  }
  if (!s) return null;
  if (s.expires_at - Date.now() < 60_000) s = await refresh(s);
  if (!s) save(null);
  return s;
}

export function signOut() {
  save(null);
}

export async function isAdmin(token: string): Promise<boolean> {
  return rest<boolean>("rpc/is_admin", { method: "POST", token, body: "{}" });
}

/**
 * Сменить свой пароль: сначала входим со старым (неверный → Error("wrong")), потом ставим новый.
 * Ошибки Supabase — коды error_code: same_password, weak_password, reauthentication_needed.
 */
export async function changePassword(email: string, current: string, next: string): Promise<void> {
  const s = await signIn(email, current);
  const res = await fetch(`${SB_URL}/auth/v1/user`, { method: "PUT", headers: headers(s.access_token), body: JSON.stringify({ password: next }) });
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { error_code?: string };
    throw new Error(j.error_code ?? String(res.status));
  }
}

/** «Забыли пароль?»: просьба администратору (на логины письма не приходят); для чужого имени база молча ничего не делает */
export const forgotPassword = (name: string) =>
  rest("rpc/forgot_password", { method: "POST", body: JSON.stringify({ p_name: name }), headers: { Prefer: "return=minimal" } });

/** Загрузить фото или видео; вернёт адрес файла. onProgress — доля 0…1 */
export function upload(file: File, token: string, folder: string, onProgress?: (part: number) => void, name?: string): Promise<string> {
  const ext = (file.name.split(".").pop() || "webp").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${folder}/${name ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`}.${ext}`;
  // XMLHttpRequest, а не fetch: только он сообщает, сколько уже отправлено
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("POST", `${SB_URL}/storage/v1/object/${BUCKET}/${path}`);
    x.setRequestHeader("apikey", SB_KEY);
    x.setRequestHeader("Authorization", `Bearer ${token}`);
    x.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    x.setRequestHeader("x-upsert", "true");
    // имя файла каждый раз новое — браузер покупателя хранит фото год и не скачивает его заново
    x.setRequestHeader("cache-control", "max-age=31536000");
    if (onProgress) x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    x.onload = () => (x.status < 300 ? resolve(`${SB_URL}/storage/v1/object/public/${BUCKET}/${path}`) : reject(new Error(`upload ${x.status}`)));
    x.onerror = () => reject(new Error("upload network"));
    x.send(file);
  });
}

/** Удалить загруженные файлы по их адресам; чужие адреса (фото с самого сайта) пропускаем */
export async function removeUploads(urls: string[], token: string): Promise<void> {
  const base = `${SB_URL}/storage/v1/object/public/${BUCKET}/`;
  const prefixes = urls.filter((u) => u.startsWith(base)).map((u) => u.slice(base.length));
  if (!prefixes.length) return;
  await fetch(`${SB_URL}/storage/v1/object/${BUCKET}`, { method: "DELETE", headers: headers(token), body: JSON.stringify({ prefixes }) }).catch(() => {});
}
