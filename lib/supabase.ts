// Supabase 연결 (별도 라이브러리 없이 fetch로 사용)
// 공개 키(publishable key)는 원래 브라우저에 공개되는 값이라 코드에 넣어도 됩니다.
// 쓰기 권한은 Supabase의 권한 규칙(RLS)으로 관리자(admins 표)에게만 열려 있습니다.
// 회원 토큰은 회원이 직접 바꿀 수 없고, 데이터베이스 함수(unlock_contact 등)로만 바뀝니다.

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
  /** 상세 페이지 아이콘 사양 (바늘크기, 가마 …) */
  specs: SpecItem[]
  /** 상세 이미지 (위에서부터 순서대로) */
  details: string[]
  /** 외형 치수 이미지 */
  dims: string
  /** 제품 사양 표 (모델명 : LE-3020G-CL …) */
  sheet: SheetRow[]
  /** 준비중이면 손님에게는 '준비중'으로만 보임 */
  preparing: boolean
  /** 영문 제품명 (제품명 밑에 작은 회색 글씨) */
  name_en: string
  /** 간단 스펙 (최대 6개, 유튜브 위) */
  highlights: SheetRow[]
  /** 제품 정보 갤러리 (사진 + 제목 + 설명, 옆으로 넘기기) */
  gallery: GalleryItem[]
  /** 외형 치수 그림: 정면·측면 사진 + 가로(w)·깊이(d)·높이(h) mm + 안내 문구 */
  dimfig: DimFig
  /** 제품 정보 맨 앞 유튜브 영상 카드의 제목·설명 */
  yt_title: string
  yt_text: string
  /** 상세 페이지 Q&A (질문·답변) */
  qna: QnaItem[]
}
export interface QnaItem { q: string; a: string }
export interface DimFig { front?: string; side?: string; w?: string; d?: string; h?: string; note?: string; bg?: string; lay?: DimLay; /** 상세 페이지 첫 사진 크기(%)·위치(% 이동) */ pic?: string; picx?: string; picy?: string }
/** 외형 치수 그림 직접 배치 (단위: 그림 폭의 1/100. 가로 0~100, 세로 0~50) */
export interface DimBox { x: number; y: number; w: number; h: number }
export interface DimLay { front?: DimBox; side?: DimBox; fl?: { x: number; y: number }; sl?: { x: number; y: number } }
export interface GalleryItem { img: string; title: string; text: string }
export interface SpecItem { icon: string; label: string; value: string }
export interface SheetRow { k: string; v: string }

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

/* ───────── 간편 로그인 (구글·카카오·네이버) ───────── */
export type SocialProvider = "google" | "kakao" | "custom:naver"

/** 간편 로그인 화면으로 보내는 주소. 로그인이 끝나면 /factory/login 으로 돌아와 로그인 정보를 저장한 뒤 next 로 이동 */
export function socialLoginUrl(provider: SocialProvider, next = "/factory") {
  const back = `${window.location.origin}/factory/login?next=${encodeURIComponent(next)}`
  const q = new URLSearchParams({ provider, redirect_to: back })
  return `${SUPABASE_URL}/auth/v1/authorize?${q}`
}

/** 간편 로그인에서 돌아왔을 때 주소에 붙은 오류 메시지 */
export function oauthErrorFromUrl(): string {
  if (typeof window === "undefined") return ""
  const h = new URLSearchParams(window.location.hash.replace(/^#/, "") || window.location.search.replace(/^\?/, ""))
  const e = h.get("error_description") || h.get("error") || ""
  return e ? decodeURIComponent(e.replace(/\+/g, " ")) : ""
}

/** 첫 로그인: 약관 동의 + 이름·연락처·회사 */
export const agreeTerms = (p: { name: string; company: string; phone: string; marketing: boolean }) =>
  rpc("agree_terms", { p_name: p.name, p_company: p.company, p_phone: p.phone, p_marketing: p.marketing })

/** 가입 확인 메일 링크를 누르고 돌아오면 주소 뒤(#access_token=…)에 붙은 로그인 정보를 저장 */
export function sessionFromUrl(): boolean {
  if (typeof window === "undefined") return false
  const h = new URLSearchParams(window.location.hash.replace(/^#/, ""))
  const access_token = h.get("access_token"), refresh_token = h.get("refresh_token")
  if (!access_token || !refresh_token) return false
  let email = ""
  try { email = JSON.parse(atob(access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).email || "" } catch {}
  saveSession({ access_token, refresh_token, expires_in: Number(h.get("expires_in")) || 3600 }, email)
  history.replaceState(null, "", window.location.pathname + window.location.search)
  return true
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
  if (/email not confirmed/i.test(msg)) msg = "메일함에서 가입 확인 메일의 링크를 먼저 눌러 주세요."
  if (/rate limit/i.test(msg)) msg = "요청이 너무 많아요. 잠시 후 다시 시도해 주세요."
  return new Error(msg)
}

/* 회원가입: 메일 인증을 켜 두면 session 없이 돌아와요 */
export async function signUp(email: string, password: string, meta: { name: string; company: string; phone: string; marketing: boolean }) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, data: meta }),
  // 가입 확인 메일의 링크는 Supabase 설정(Site URL)의 홈페이지 주소로 돌아와요
  })
  if (!res.ok) {
    const e = await authError(res)
    if (/already registered|already exists/i.test(e.message)) e.message = "이미 가입된 이메일이에요."
    if (/at least|password/i.test(e.message) && /characters/i.test(e.message)) e.message = "비밀번호는 6자 이상이어야 해요."
    throw e
  }
  const j = await res.json()
  if (j.access_token) return { session: saveSession(j, email), needsConfirm: false }
  return { session: null, needsConfirm: true }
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

export async function uploadImage(file: File, bucket: string = PRODUCT_BUCKET) {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "")
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  await adminFetch(`/storage/v1/object/${bucket}/${path}`, {
    method: "POST",
    headers: { "Content-Type": file.type || "application/octet-stream", "x-upsert": "false" },
    body: file,
  })
  return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`
}

/* ───────── 로그인한 사람 공통 ───────── */
export async function authGet<T>(path: string): Promise<T> {
  const res = await adminFetch(path, { cache: "no-store" })
  return res.json()
}

export async function rpc<T = unknown>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const res = await adminFetch(`/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(args),
  })
  const text = await res.text()
  return (text ? JSON.parse(text) : null) as T
}

/** 로그인한 사람의 회원 id (토큰 속 정보) */
export function currentUserId(): string {
  const s = getSession()
  if (!s) return ""
  try {
    const b = s.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")
    return JSON.parse(decodeURIComponent(escape(atob(b)))).sub || ""
  } catch {
    return ""
  }
}

export async function isAdmin() {
  const id = currentUserId()
  if (!id) return false
  const rows = await authGet<{ user_id: string }[]>(`/rest/v1/admins?select=user_id&user_id=eq.${id}`)
  return rows.length > 0
}

/* ───────── 봉제공장 ───────── */
export const FACTORY_BUCKET = "factories"

export interface Factory {
  id: number
  name: string
  /** 시도 짧은 이름 (서울, 경기 …) */
  sido: string
  /** 시군구 이름 (종로구, 수원시 …) */
  sigungu: string
  /** 업종 (다이마루, 직기 …) 여러 개 */
  categories: string[]
  /** 화면에 보이는 지역 글자 (예: 서울 종로구) */
  region: string
  /** 최소 수량 */
  min_qty: string
  /** 경력 */
  career: string
  /** 주 거래처 */
  clients: string
  /** 사진 여러 장 (첫 장이 대표 사진) */
  images: string[]
  items: string
  machines: string
  capacity: string
  description: string
  img: string
  sort_order: number
}
export type FactoryInput = Omit<Factory, "id">

export interface FactoryContact {
  factory_id: number
  /** 대표자 */
  manager: string
  phone: string
  email: string
  address: string
}

export interface Profile {
  id: string
  email: string
  name: string
  company: string
  phone: string
  tokens: number
  marketing: boolean
  created_at: string
  /** 약관 동의한 때 (간편 로그인은 첫 로그인 때 받음) */
  agreed_at: string | null
  provider: string
}

export interface TokenRequest {
  id: number
  user_id: string
  amount: number
  message: string
  status: "pending" | "approved" | "rejected"
  granted: number
  created_at: string
  decided_at: string | null
  manager: string
  company: string
  phone: string
  /** 관리자가 '기타 문의'를 확인했는지 */
  checked: boolean
}

export async function fetchFactories(): Promise<Factory[]> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/factories?select=*&order=sort_order.asc,id.asc`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
    cache: "no-store",
  })
  if (!res.ok) throw new Error(`공장 목록을 불러오지 못했어요 (${res.status})`)
  return res.json()
}

export async function getMyProfile(): Promise<Profile | null> {
  const id = currentUserId()
  if (!id) return null
  const rows = await authGet<Profile[]>(`/rest/v1/profiles?select=*&id=eq.${id}`)
  return rows[0] || null
}

/** 내가 이미 연 연락처들 (관리자는 전부) */
export const fetchMyContacts = () => authGet<FactoryContact[]>(`/rest/v1/factory_contacts?select=*`)

/** 토큰 1개로 연락처 열기 (이미 연 공장은 토큰을 안 써요) */
export const unlockContact = (factoryId: number) => rpc<FactoryContact>("unlock_contact", { p_factory_id: factoryId })

export const fetchMyRequests = () =>
  authGet<TokenRequest[]>(`/rest/v1/token_requests?select=*&user_id=eq.${currentUserId()}&order=created_at.desc`)

/** 토큰 신청 (하루 최대 3개). 돌려주는 값: 실제로 신청된 개수 */
export const requestTokens = (p: { amount: number; manager: string; company: string; phone: string; message: string }) =>
  rpc<number>("request_tokens", { p_amount: p.amount, p_manager: p.manager, p_company: p.company, p_phone: p.phone, p_message: p.message })

/** 신청하고 30초가 지난 토큰 받기. 돌려주는 값: 이번에 들어온 토큰 수 */
export const claimTokens = () => rpc<number>("claim_tokens")

/** 관리자: 문의 확인 표시 */
export const checkRequest = (id: number) => rpc("check_token_request", { p_id: id })

export const updateMyProfile = (name: string, company: string, phone: string) =>
  rpc("update_my_profile", { p_name: name, p_company: company, p_phone: phone })

/* 관리자 전용 */
export async function createFactory(f: FactoryInput) {
  const res = await adminFetch(`/rest/v1/factories`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify(f),
  })
  return ((await res.json()) as Factory[])[0]
}
export async function updateFactory(id: number, f: Partial<FactoryInput>) {
  await adminFetch(`/rest/v1/factories?id=eq.${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify(f),
  })
}
export async function deleteFactory(id: number) {
  await adminFetch(`/rest/v1/factories?id=eq.${id}`, { method: "DELETE" })
}
export async function saveFactoryContact(c: FactoryContact) {
  await adminFetch(`/rest/v1/factory_contacts?on_conflict=factory_id`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(c),
  })
}
/* ───────── 공장 등록 신청 ───────── */
export interface FactoryApplication {
  id: number
  user_id: string
  name: string
  manager: string
  phone: string
  email: string
  sido: string
  sigungu: string
  address: string
  items: string
  min_qty: string
  career: string
  clients: string
  description: string
  /** 신청 때 올린 사진들 */
  images: string[]
  status: "new" | "done"
  created_at: string
}
export type FactoryApplicationInput = Omit<FactoryApplication, "id" | "user_id" | "status" | "created_at">

/** 공장 쪽에서 등록 신청 (로그인 없이 누구나) */
export async function applyFactory(a: FactoryApplicationInput) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/factory_applications`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify(a),
  })
  if (!res.ok) {
    const t = await res.text()
    if (/row-level security/i.test(t)) throw new Error("지금 신청이 많아 잠시 후 다시 시도해 주세요.")
    throw new Error(`신청을 보내지 못했어요 (${res.status})`)
  }
}
/** 신청 사진 올리기 (로그인 없이, 5MB 이하 이미지) */
export async function uploadApplicationImage(file: File) {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg"
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/applications/${path}`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, "Content-Type": file.type || "image/jpeg", "x-upsert": "false" },
    body: file,
  })
  if (!res.ok) throw new Error(res.status === 413 ? "사진이 너무 커요 (5MB 이하)" : `사진을 올리지 못했어요 (${res.status})`)
  return `${SUPABASE_URL}/storage/v1/object/public/applications/${path}`
}
/** 관리자: 등록 신청 목록 / 처리 완료 */
export const fetchApplications = () => authGet<FactoryApplication[]>(`/rest/v1/factory_applications?select=*&order=created_at.desc&limit=200`)
export async function markApplicationDone(id: number) {
  await adminFetch(`/rest/v1/factory_applications?id=eq.${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify({ status: "done" }),
  })
}

export const fetchAllProfiles = () => authGet<Profile[]>(`/rest/v1/profiles?select=*&order=created_at.desc`)
export const fetchAllRequests = () => authGet<TokenRequest[]>(`/rest/v1/token_requests?select=*&order=created_at.desc&limit=200`)
export const decideRequest = (id: number, approve: boolean, amount: number) =>
  rpc("decide_token_request", { p_id: id, p_approve: approve, p_amount: amount })
export const setTokens = (userId: string, tokens: number) => rpc("admin_set_tokens", { p_user: userId, p_tokens: tokens })
/** 관리자가 회원 탈퇴시키기 (회원 정보·토큰·열람 기록 모두 삭제) */
export const adminDeleteUser = (userId: string) => rpc("admin_delete_user", { p_user: userId })
/** 회원 스스로 탈퇴 (탈퇴 후 로그아웃) */
export async function deleteMyAccount() {
  await rpc("delete_my_account")
  signOut()
}

/* ───────── 유튜브 주소 → 영상 ID ───────── */
export function youtubeId(v: string) {
  const s = (v || "").trim()
  if (!s) return ""
  const m = s.match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/)
  if (m) return m[1]
  return /^[\w-]{11}$/.test(s) ? s : ""
}
