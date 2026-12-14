// Supabase 연결 (별도 라이브러리 없이 fetch로 사용)
// 공개 키(publishable key)는 원래 브라우저에 공개되는 값이라 코드에 넣어도 됩니다.
// 쓰기 권한은 Supabase의 권한 규칙(RLS)으로 로그인한 관리자에게만 열려 있습니다.

export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://dqqubjjpasucjacloftr.supabase.co"
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_KEY || "sb_publishable_C-8TtZDflHrevptsQsb5pQ_2D-WpRyk"

export const PRODUCT_BUCKET = "products"

export interface DbProduct {
  id: number
  cat1: string
  cat2: string
  name: string
  model: string
  description: string
  img: string
  link: string
  youtube: string
  sort_order: number
}

export type ProductInput = Omit<DbProduct, "id">

/* ───────── 로그인 세션 ───────── */
const SESSION_KEY = "daon-admin-session"

interface Session {
  access_token: string
  refresh_token: string
  expires_at: number // 초 단위
  email: string
}

export function getSession(): Session | null {
  if (typeof window === "undefined") return null
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

function saveSession(data: { access_token: string; refresh_token: string; expires_in: number; user?: { email?: string } }, email?: string) {
  const s: Session = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
    email: data.user?.email || email || "",
  }
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(s))
  } catch {}
  return s
}

export function signOut() {
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {}
}

async function authError(res: Response) {
  let msg = `오류 (${res.status})`
  try {
    const j = await res.json()
    msg = j.error_description || j.msg || j.message || msg
  } catch {}
  if (/invalid login credentials/i.test(msg)) msg = "이메일 또는 비밀번호가 맞지 않아요."
  return new Error(msg)
}

export async function signIn(email: string, password: string) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  })
  if (!res.ok) throw await authError(res)
  return saveSession(await res.json(), email)
}

async function refresh(s: Session) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: s.refresh_token }),
  })
  if (!res.ok) {
    signOut()
    throw new Error("로그인이 만료됐어요. 다시 로그인해 주세요.")
  }
  return saveSession(await res.json(), s.email)
}

async function token() {
  let s = getSession()
  if (!s) throw new Error("로그인이 필요해요.")
  if (s.expires_at - 60 < Date.now() / 1000) s = await refresh(s)
  return s.access_token
}

/* ───────── 제품 읽기 (누구나) ───────── */
export async function fetchProducts(): Promise<DbProduct[]> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/products?select=*&order=sort_order.asc,id.asc`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
    cache: "no-store",
  })
  if (!res.ok) throw new Error(`제품을 불러오지 못했어요 (${res.status})`)
  return res.json()
}

/* ───────── 제품 쓰기 (관리자) ───────── */
async function adminFetch(path: string, init: RequestInit = {}) {
  const t = await token()
  const res = await fetch(`${SUPABASE_URL}${path}`, {
    ...init,
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${t}`, ...(init.headers || {}) },
  })
  if (!res.ok) {
    let msg = `저장하지 못했어요 (${res.status})`
    try {
      const j = await res.json()
      msg = j.message || j.error || msg
    } catch {}
    throw new Error(msg)
  }
  return res
}

export async function createProduct(p: ProductInput) {
  const res = await adminFetch(`/rest/v1/products`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify(p),
  })
  return ((await res.json()) as DbProduct[])[0]
}

export async function updateProduct(id: number, p: Partial<ProductInput>) {
  await adminFetch(`/rest/v1/products?id=eq.${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify(p),
  })
}

export async function deleteProduct(id: number) {
  await adminFetch(`/rest/v1/products?id=eq.${id}`, { method: "DELETE" })
}

export async function uploadImage(file: File) {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "")
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  await adminFetch(`/storage/v1/object/${PRODUCT_BUCKET}/${path}`, {
    method: "POST",
    headers: { "Content-Type": file.type || "application/octet-stream", "x-upsert": "false" },
    body: file,
  })
  return `${SUPABASE_URL}/storage/v1/object/public/${PRODUCT_BUCKET}/${path}`
}

/* ───────── 유튜브 주소 → 영상 ID ───────── */
export function youtubeId(v: string) {
  const s = (v || "").trim()
  if (!s) return ""
  const m = s.match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/)
  if (m) return m[1]
  return /^[\w-]{11}$/.test(s) ? s : ""
}
