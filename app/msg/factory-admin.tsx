"use client"

import { No, Pager, usePaged } from "./pager"
import { useCallback, useEffect, useMemo, useState } from "react"
import {
  type Factory,
  type FactoryContact,
  type FactoryInput,
  type Profile,
  type TokenRequest,
  FACTORY_BUCKET,
  createFactory,
  checkRequest,
  fetchApplications,
  markApplicationDone,
  type FactoryApplication,
  decideRequest,
  deleteFactory,
  fetchAllProfiles,
  fetchAllRequests,
  fetchFactories,
  fetchMyContacts,
  saveFactoryContact,
  setTokens,
  adminDeleteUser,
  updateFactory,
  uploadImage,
} from "@/lib/supabase"
import { shrink } from "@/lib/image"
import { CATEGORIES, COUNTRIES, OVERSEAS, SIDO, loadMap, sidoCode } from "@/lib/factory-meta"

const field = "mt-1 w-full rounded-lg bg-[#2a2a2a] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#396fb7]"

function useToast() {
  const [toast, setToast] = useState("")
  const say = useCallback((m: string) => { setToast(m); setTimeout(() => setToast(""), 2500) }, [])
  const view = toast ? <div className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black shadow-xl">{toast}</div> : null
  return { say, view }
}

/* ═════════ 봉제 공장 관리 ═════════ */
const EMPTY: FactoryInput = { name: "", sido: "", sigungu: "", categories: [], min_qty: "", career: "", clients: "", images: [], region: "", items: "", machines: "", capacity: "", description: "", img: "", sort_order: 0 }
const EMPTY_C = { manager: "", phone: "", email: "", address: "" }

export function FactoryAdmin({ onLogout }: { onLogout: () => void }) {
  const [items, setItems] = useState<Factory[]>([])
  const [contacts, setContacts] = useState<Record<number, FactoryContact>>({})
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<{ id: number | null; data: FactoryInput; c: typeof EMPTY_C; appId?: number } | null>(null)
  const [apps, setApps] = useState<FactoryApplication[]>([])
  const { say, view } = useToast()
  const fail = (e: unknown) => { const m = (e as Error).message; say(m); if (/로그인/.test(m)) onLogout() }

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [fs, cs, as] = await Promise.all([fetchFactories(), fetchMyContacts(), fetchApplications().catch(() => [] as FactoryApplication[])])
      setApps(as)
      setItems(fs); setContacts(Object.fromEntries(cs.map((c) => [c.factory_id, c])))
    } catch (e) { say((e as Error).message) } finally { setLoading(false) }
  }, [say])
  useEffect(() => { load() }, [load])

  const move = async (i: number, d: -1 | 1) => {
    const a = items[i], b = items[i + d]
    if (!a || !b) return
    const sa = a.sort_order, sb = b.sort_order === sa ? sa + d : b.sort_order
    try { await Promise.all([updateFactory(a.id, { sort_order: sb }), updateFactory(b.id, { sort_order: sa })]); load() } catch (e) { fail(e) }
  }
  const remove = async (f: Factory) => {
    if (!confirm(`'${f.name}' 공장을 삭제할까요?\n연락처와 회원 열람 기록도 함께 지워지고 되돌릴 수 없어요.`)) return
    try { await deleteFactory(f.id); say("삭제했어요"); load() } catch (e) { fail(e) }
  }
  const save = async (id: number | null, data: FactoryInput, c: typeof EMPTY_C) => {
    // id·created_at 같은 읽기 전용 칸은 빼고 보냄
    const { id: _id, created_at: _c, ...rest } = data as FactoryInput & { id?: number; created_at?: string }
    const clean = { ...rest, img: rest.images?.[0] || "", name: data.name.trim(), region: [data.sido, data.sigungu].filter(Boolean).join(" ") }
    let fid = id
    if (id === null) {
      const created = await createFactory({ ...clean, sort_order: Math.max(0, ...items.map((x) => x.sort_order)) + 1 })
      fid = created.id
    } else {
      await updateFactory(id, clean)
    }
    await saveFactoryContact({ factory_id: fid!, ...c })
    // 등록 신청에서 만든 공장이면 신청을 '처리 완료'로
    if (editing?.appId) await markApplicationDone(editing.appId).catch(() => {})
    say(id === null ? "추가했어요" : "저장했어요"); setEditing(null); load()
  }

  const newApps = apps.filter((a) => a.status === "new")
  const fromApp = (a: FactoryApplication) => setEditing({
    id: null,
    appId: a.id,
    data: { ...EMPTY, name: a.name, sido: a.sido, sigungu: a.sigungu, items: a.items, min_qty: a.min_qty, career: a.career, clients: a.clients, description: a.description, images: a.images || [] },
    c: { manager: a.manager, phone: a.phone, email: a.email, address: a.address },
  })
  const closeApp = async (a: FactoryApplication) => {
    if (!confirm(`'${a.name}' 신청을 공장으로 만들지 않고 처리 완료할까요?`)) return
    try { await markApplicationDone(a.id); say("처리 완료했어요"); load() } catch (e) { fail(e) }
  }

  const pgApps = usePaged(newApps, 10)
  const pgF = usePaged(items, 10)
  return (
    <>
      {newApps.length > 0 && (
        <>
          <h2 className="mt-6 text-sm font-semibold text-neutral-300">공장 등록 신청 <span className="text-red-400">{newApps.length}</span> <span className="ml-1 text-xs font-normal text-neutral-500">확인 후 '공장으로 만들기'를 누르면 내용이 채워진 수정 창이 열려요</span></h2>
          <ul className="mt-2 divide-y divide-[#262626] overflow-hidden rounded-2xl bg-[#1c1c1c]">
            {pgApps.items.map((a, j) => (
              <li key={a.id} className="flex flex-wrap items-start gap-3 p-4">
                <No n={pgApps.start + j + 1} />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-semibold">{a.name} <span className="font-normal text-neutral-400">{a.sido} {a.sigungu}</span></p>
                  <p className="mt-0.5 text-xs text-neutral-400">{a.manager} · <a href={`tel:${a.phone}`} className="text-[#6fa0e8]">{a.phone}</a>{a.email ? ` · ${a.email}` : ""} · {a.address} · {new Date(a.created_at).toLocaleString("ko-KR")}</p>
                  <p className="mt-1.5 text-xs text-neutral-300">주력 {a.items}{a.min_qty ? ` · 최소 ${a.min_qty}` : ""}{a.career ? ` · 경력 ${a.career}` : ""}{a.clients ? ` · 거래처 ${a.clients}` : ""}</p>
                  {a.description && <p className="mt-1.5 whitespace-pre-wrap rounded-lg bg-[#262626] px-3 py-2 text-xs text-neutral-300">{a.description}</p>}
                  {a.images?.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{a.images.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="" className="h-16 w-16 rounded-md object-cover" /></a>)}</div>}
                </div>
                <div className="flex gap-1.5">
                  <button onClick={() => fromApp(a)} className="rounded-lg bg-[#396fb7] px-3 py-1.5 text-xs font-semibold hover:bg-[#2f5f9f]">공장으로 만들기</button>
                  <button onClick={() => closeApp(a)} className="rounded-lg bg-[#2a2a2a] px-3 py-1.5 text-xs hover:bg-[#333]">처리 완료</button>
                </div>
              </li>
            ))}
          </ul>
          <Pager page={pgApps.page} pages={pgApps.pages} onPage={pgApps.setPage} />
        </>
      )}
      <div className="mt-6 flex items-center justify-between">
        <p className="text-sm text-neutral-400">{loading ? "불러오는 중…" : `${items.length}곳 · 연락처는 토큰을 쓴 회원에게만 보여요`}</p>
        <button onClick={() => setEditing({ id: null, data: EMPTY, c: EMPTY_C })} className="rounded-lg bg-[#396fb7] px-4 py-2 text-sm font-semibold hover:bg-[#2f5f9f]">+ 공장 추가</button>
      </div>
      <ul className="mt-3 divide-y divide-[#262626] overflow-hidden rounded-2xl bg-[#1c1c1c]">
        {pgF.items.map((f, j) => { const i = pgF.start + j; return (
          <li key={f.id} className="flex items-center gap-3 p-3">
            <No n={i + 1} />
            <div className="flex flex-col">
              <button aria-label="위로" disabled={i === 0} onClick={() => move(i, -1)} className="h-6 w-7 rounded text-neutral-400 hover:bg-[#2a2a2a] disabled:opacity-20">▲</button>
              <button aria-label="아래로" disabled={i === items.length - 1} onClick={() => move(i, 1)} className="h-6 w-7 rounded text-neutral-400 hover:bg-[#2a2a2a] disabled:opacity-20">▼</button>
            </div>
            <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-[#2a2a2a]"><img src={f.images?.[0] || f.img || "/factory-noimage.svg"} alt="" className="h-full w-full object-cover" />{f.images?.length > 1 && <span className="absolute bottom-0.5 right-0.5 rounded bg-black/70 px-1 text-[10px]">{f.images.length}</span>}</div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{f.name} <span className="font-normal text-neutral-400">{f.sido === OVERSEAS.name ? `해외 · ${f.sigungu}` : f.sido ? `${f.sido} ${f.sigungu}` : f.region}</span></p>
              <p className="mt-0.5 truncate text-[11px] text-neutral-500">{f.categories?.join(", ") || "업종 없음"} · 대표 {contacts[f.id]?.manager || "–"} · {contacts[f.id]?.phone || "연락처 없음"}</p>
            </div>
            <button onClick={() => setEditing({ id: f.id, data: { ...f }, c: { ...EMPTY_C, ...(contacts[f.id] || {}) } })} className="rounded-lg bg-[#2a2a2a] px-3 py-1.5 text-xs hover:bg-[#333]">수정</button>
            <button onClick={() => remove(f)} className="rounded-lg px-2 py-1.5 text-xs text-red-400 hover:bg-red-500/10">삭제</button>
          </li>
        ) })}
        {!loading && items.length === 0 && <li className="p-8 text-center text-sm text-neutral-500">등록된 공장이 없어요. 오른쪽 위 ‘+ 공장 추가’를 눌러 주세요.</li>}
      </ul>
      <Pager page={pgF.page} pages={pgF.pages} onPage={pgF.setPage} />
      {editing && <FactoryEditor initial={editing} onCancel={() => setEditing(null)} onSave={(d, c) => save(editing.id, d, c).catch(fail)} />}
      {view}
    </>
  )
}

function FactoryEditor({ initial, onCancel, onSave }: { initial: { id: number | null; data: FactoryInput; c: typeof EMPTY_C }; onCancel: () => void; onSave: (d: FactoryInput, c: typeof EMPTY_C) => Promise<void> }) {
  const [d, setD] = useState<FactoryInput>({ ...initial.data, images: initial.data.images?.length ? initial.data.images : initial.data.img ? [initial.data.img] : [] })
  const [c, setC] = useState(initial.c)
  const [busy, setBusy] = useState(false)
  const [up, setUp] = useState("")
  const set = (k: keyof FactoryInput, v: string) => setD((x) => ({ ...x, [k]: v }))
  // 시도를 고르면 그 시도의 시군구 목록을 지도 파일에서 가져옴
  const [sggs, setSggs] = useState<string[]>([])
  useEffect(() => {
    const code = sidoCode(d.sido)
    if (!code || code === OVERSEAS.code) { setSggs([]); return }
    loadMap(code).then((m) => setSggs(m.regions.map((r) => r.name).sort((a, b) => a.localeCompare(b, "ko")))).catch(() => setSggs([]))
  }, [d.sido])
  const toggleCat = (n: string) => setD((x) => ({ ...x, categories: x.categories?.includes(n) ? x.categories.filter((c) => c !== n) : [...(x.categories || []), n] }))
  const setc = (k: keyof typeof EMPTY_C, v: string) => setC((x) => ({ ...x, [k]: v }))
  // 사진 여러 장 올리기 (한 번에 여러 장 골라도 돼요)
  const onFiles = async (list?: FileList | null) => {
    const files = Array.from(list || []).filter((f) => f.type.startsWith("image/"))
    if (!files.length) return
    let done = 0
    setUp(`사진 올리는 중… (0/${files.length})`)
    try {
      for (const f of files) {
        const url = await uploadImage(await shrink(f), FACTORY_BUCKET)
        setD((x) => ({ ...x, images: [...(x.images || []), url] }))
        setUp(`사진 올리는 중… (${++done}/${files.length})`)
      }
      setUp("")
    } catch (e) { setUp((e as Error).message) }
  }
  const moveImg = (k: number, dir: -1 | 1) => setD((x) => {
    const a = [...x.images]; const j = k + dir
    if (j < 0 || j >= a.length) return x
    ;[a[k], a[j]] = [a[j], a[k]]
    return { ...x, images: a }
  })
  const removeImg = (k: number) => setD((x) => ({ ...x, images: x.images.filter((_, i) => i !== k) }))
  const submit = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); try { await onSave(d, c) } finally { setBusy(false) } }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4" onClick={onCancel}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-[#1e1e1e] p-6 sm:rounded-2xl">
        <h2 className="text-lg font-bold">{initial.id === null ? "공장 추가" : "공장 수정"}</h2>
        {/* 사진 여러 장 */}
        <div className="mt-4">
          <Label>사진 <span className="text-neutral-500">(여러 장 · 첫 번째가 대표 사진 · 화살표로 순서 바꾸기)</span></Label>
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); onFiles(e.dataTransfer.files) }}
            className="mt-1 grid grid-cols-3 gap-2 sm:grid-cols-4"
          >
            {d.images.map((src, k) => (
              <div key={src + k} className="group relative aspect-square overflow-hidden rounded-lg bg-[#2a2a2a]">
                <img src={src} alt="" className="h-full w-full object-cover" />
                {k === 0 && <span className="absolute left-1 top-1 rounded bg-[#396fb7] px-1.5 py-0.5 text-[10px] font-semibold">대표</span>}
                <button type="button" onClick={() => removeImg(k)} aria-label="사진 빼기" className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-xs hover:bg-red-600">✕</button>
                <div className="absolute inset-x-1 bottom-1 flex justify-between">
                  <button type="button" disabled={k === 0} onClick={() => moveImg(k, -1)} aria-label="앞으로" className="h-6 w-6 rounded-full bg-black/70 text-xs disabled:opacity-0">‹</button>
                  <button type="button" disabled={k === d.images.length - 1} onClick={() => moveImg(k, 1)} aria-label="뒤로" className="h-6 w-6 rounded-full bg-black/70 text-xs disabled:opacity-0">›</button>
                </div>
              </div>
            ))}
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[#3a3a3a] bg-[#232325] text-center text-xs text-neutral-400 hover:border-[#396fb7]">
              <span className="text-2xl">＋</span>사진 추가<span className="mt-0.5 text-[10px] text-neutral-500">여러 장 선택 가능</span>
              <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { onFiles(e.target.files); e.target.value = "" }} />
            </label>
          </div>
          {up && <p className="mt-1 text-xs text-amber-300">{up}</p>}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="col-span-2 text-xs text-neutral-400">업체명 *<input required value={d.name} onChange={(e) => set("name", e.target.value)} className={field} /></label>
          <label className="text-xs text-neutral-400">대표자 <Lock /><input value={c.manager} onChange={(e) => setc("manager", e.target.value)} className={field} /></label>
          <label className="text-xs text-neutral-400">연락처 <Lock /><input type="tel" placeholder="010-0000-0000" value={c.phone} onChange={(e) => setc("phone", e.target.value)} className={field} /></label>
          <label className="text-xs text-neutral-400">최소 수량<input placeholder="예: 300장" value={d.min_qty} onChange={(e) => set("min_qty", e.target.value)} className={field} /></label>
          <label className="text-xs text-neutral-400">경력<input placeholder="예: 25년" value={d.career} onChange={(e) => set("career", e.target.value)} className={field} /></label>
          <label className="col-span-2 text-xs text-neutral-400">주력 생산품<input placeholder="예: 티셔츠, 맨투맨, 후드" value={d.items} onChange={(e) => set("items", e.target.value)} className={field} /></label>
          <label className="col-span-2 text-xs text-neutral-400">주 거래처<input placeholder="예: 동대문 도매, 온라인 쇼핑몰" value={d.clients} onChange={(e) => set("clients", e.target.value)} className={field} /></label>
        </div>
        <label className="mt-3 block text-xs text-neutral-400">소개<textarea rows={4} value={d.description} onChange={(e) => set("description", e.target.value)} className={field} /></label>

        {/* 주소 */}
        <div className="mt-4">
          <Label>주소</Label>
          <div className="mt-1 grid grid-cols-2 gap-3">
            <select required aria-label="시도" value={d.sido} onChange={(e) => setD((x) => ({ ...x, sido: e.target.value, sigungu: "" }))} className={field}>
              <option value="">시도 선택</option>
              {SIDO.map((s) => <option key={s.code}>{s.name}</option>)}
              <option>{OVERSEAS.name}</option>
            </select>
            {d.sido === OVERSEAS.name ? (
              <>
                <input required aria-label="나라" list="countries" placeholder="나라 (예: 일본)" value={d.sigungu} onChange={(e) => set("sigungu", e.target.value)} className={field} />
                <datalist id="countries">{COUNTRIES.map((c) => <option key={c} value={c} />)}</datalist>
              </>
            ) : (
            <select required aria-label="시군구" value={d.sigungu} disabled={!sggs.length} onChange={(e) => set("sigungu", e.target.value)} className={`${field} disabled:opacity-40`}>
              <option value="">{d.sido ? "시군구 선택" : "시도를 먼저 고르세요"}</option>
              {sggs.map((n) => <option key={n}>{n}</option>)}
            </select>
            )}
            <input aria-label="나머지 주소" placeholder="나머지 주소 (예: 장한로 12, 3층)" value={c.address} onChange={(e) => setc("address", e.target.value)} className={`${field} col-span-2 !mt-0`} />
          </div>
          <p className="mt-1 text-[11px] text-neutral-500">시도·시군구는 누구나 보고, 나머지 주소는 <Lock /> 토큰을 쓴 회원에게만 보여요</p>
        </div>

        {/* 업종 */}
        <div className="mt-4">
          <Label>업종 <span className="text-neutral-500">(여러 개 고를 수 있어요)</span></Label>
          <div className="mt-1 grid grid-cols-4 gap-2 sm:grid-cols-7">
            {CATEGORIES.map((cat) => {
              const on = d.categories?.includes(cat.name)
              return (
                <button type="button" key={cat.name} onClick={() => toggleCat(cat.name)}
                  className={`flex flex-col items-center gap-1 rounded-xl py-2.5 text-xs ${on ? "bg-[#396fb7] text-white ring-2 ring-[#6fa0e8]" : "bg-[#2a2a2a] text-neutral-300 hover:bg-[#333]"}`}>
                  <span className="text-2xl">{cat.emoji}</span>{cat.name}
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="rounded-lg bg-[#2a2a2a] px-4 py-2 text-sm hover:bg-[#333]">취소</button>
          <button disabled={busy || up.startsWith("사진 올리는 중")} className="rounded-lg bg-[#396fb7] px-5 py-2 text-sm font-semibold hover:bg-[#2f5f9f] disabled:opacity-50">{busy ? "저장 중…" : "저장"}</button>
        </div>
      </form>
    </div>
  )
}

function Label({ children }: { children: React.ReactNode }) {
  return <div className="text-xs text-neutral-400">{children}</div>
}
function Lock() {
  return <span title="토큰을 쓴 회원에게만 보여요" className="text-[10px] text-amber-300/80">🔒</span>
}

/* ═════════ 회원 · 토큰 관리 ═════════ */
export function MemberAdmin({ onLogout }: { onLogout: () => void }) {
  const [members, setMembers] = useState<Profile[]>([])
  const [reqs, setReqs] = useState<TokenRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState("")
  const [grant, setGrant] = useState<Record<number, number>>({})
  const { say, view } = useToast()
  const fail = (e: unknown) => { const m = (e as Error).message; say(m); if (/로그인/.test(m)) onLogout() }

  const load = useCallback(async () => {
    setLoading(true)
    try { const [m, r] = await Promise.all([fetchAllProfiles(), fetchAllRequests()]); setMembers(m); setReqs(r) } catch (e) { say((e as Error).message) } finally { setLoading(false) }
  }, [say])
  useEffect(() => { load() }, [load])

  const byId = useMemo(() => Object.fromEntries(members.map((m) => [m.id, m])), [members])
  const pending = reqs.filter((r) => r.status === "pending")
  // 손님이 '기타 문의'를 남긴 신청 중 아직 확인 안 한 것
  const inquiries = reqs.filter((r) => r.message && !r.checked)
  const check = async (r: TokenRequest) => { try { await checkRequest(r.id); say("확인했어요"); load() } catch (e) { fail(e) } }
  const shown = members.filter((m) => !q.trim() || [m.name, m.company, m.email, m.phone].join(" ").toLowerCase().includes(q.trim().toLowerCase()))
  const done = reqs.filter((r) => r.status !== "pending")
  const pgI = usePaged(inquiries, 10), pgP = usePaged(pending, 10), pgM = usePaged(shown, 10, q), pgH = usePaged(done, 10)

  const decide = async (r: TokenRequest, approve: boolean) => {
    const n = grant[r.id] ?? r.amount
    if (approve && !confirm(`${byId[r.user_id]?.name || "회원"}님께 토큰 ${n}개를 줄까요?`)) return
    try { await decideRequest(r.id, approve, n); say(approve ? `토큰 ${n}개를 줬어요` : "거절했어요"); load() } catch (e) { fail(e) }
  }
  const edit = async (m: Profile) => {
    const v = prompt(`${m.name || m.email}님의 토큰 개수를 몇 개로 바꿀까요? (지금 ${m.tokens}개)`, String(m.tokens))
    if (v === null) return
    const n = Number(v)
    if (!Number.isInteger(n) || n < 0) return say("0 이상의 숫자로 넣어 주세요")
    try { await setTokens(m.id, n); say("바꿨어요"); load() } catch (e) { fail(e) }
  }

  const remove = async (m: Profile) => {
    if (!confirm(`${m.name || m.email}님을 탈퇴시킬까요?\n\n회원 정보, 남은 토큰, 연락처 열람 기록, 토큰 신청 기록이 모두 지워지고 되돌릴 수 없어요.`)) return
    try { await adminDeleteUser(m.id); say("탈퇴시켰어요"); load() } catch (e) { fail(e) }
  }

  return (
    <>
      <h2 className="mt-6 text-sm font-semibold text-neutral-300">새 문의 <span className="text-red-400">{inquiries.length}</span> <span className="ml-1 text-xs font-normal text-neutral-500">토큰 신청 때 남긴 '기타 문의'</span></h2>
      <ul className="mt-2 divide-y divide-[#262626] overflow-hidden rounded-2xl bg-[#1c1c1c]">
        {pgI.items.map((r, j) => (
          <li key={r.id} className="flex flex-wrap items-start gap-3 p-4">
            <No n={pgI.start + j + 1} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{r.manager || byId[r.user_id]?.name || "(이름 없음)"} <span className="font-normal text-neutral-400">{r.company} · <a href={`tel:${r.phone}`} className="text-[#6fa0e8]">{r.phone}</a> · {byId[r.user_id]?.email}</span></p>
              <p className="mt-1.5 whitespace-pre-wrap rounded-lg bg-[#262626] px-3 py-2 text-sm text-neutral-200">{r.message}</p>
              <p className="mt-1 text-xs text-neutral-500">{new Date(r.created_at).toLocaleString("ko-KR")} · 토큰 {r.amount}개 신청 ({r.status === "approved" ? `${r.granted}개 자동 지급됨` : r.status === "pending" ? "지급 대기" : "거절"})</p>
            </div>
            <button onClick={() => check(r)} className="rounded-lg bg-[#2a2a2a] px-3 py-1.5 text-xs hover:bg-[#333]">확인 완료</button>
          </li>
        ))}
        {!loading && inquiries.length === 0 && <li className="p-6 text-center text-sm text-neutral-500">새 문의가 없어요</li>}
      </ul>
      <Pager page={pgI.page} pages={pgI.pages} onPage={pgI.setPage} />

      <h2 className="mt-8 text-sm font-semibold text-neutral-300">지급 대기 <span className="text-[#6fa0e8]">{pending.length}</span> <span className="ml-1 text-xs font-normal text-neutral-500">보통 30초 뒤 자동 지급돼요</span></h2>
      <ul className="mt-2 divide-y divide-[#262626] overflow-hidden rounded-2xl bg-[#1c1c1c]">
        {pgP.items.map((r, j) => {
          const m = byId[r.user_id]
          return (
            <li key={r.id} className="flex flex-wrap items-center gap-3 p-3">
              <No n={pgP.start + j + 1} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{r.manager || m?.name || "(이름 없음)"} <span className="font-normal text-neutral-400">{r.company || m?.company} · {r.phone || m?.phone} · {m?.email}</span></p>
                <p className="mt-0.5 text-xs text-neutral-400">{new Date(r.created_at).toLocaleString("ko-KR")} · {r.amount}개 요청 · 지금 {m?.tokens ?? 0}개{r.message ? ` · “${r.message}”` : ""}</p>
              </div>
              <input type="number" min={1} max={1000} value={grant[r.id] ?? r.amount} onChange={(e) => setGrant((g) => ({ ...g, [r.id]: Math.max(1, Number(e.target.value) || 1) }))} className="w-20 rounded-lg bg-[#2a2a2a] px-2 py-1.5 text-sm" aria-label="지급 개수" />
              <button onClick={() => decide(r, true)} className="rounded-lg bg-[#396fb7] px-3 py-1.5 text-xs font-semibold hover:bg-[#2f5f9f]">지급</button>
              <button onClick={() => decide(r, false)} className="rounded-lg px-2 py-1.5 text-xs text-red-400 hover:bg-red-500/10">거절</button>
            </li>
          )
        })}
        {!loading && pending.length === 0 && <li className="p-6 text-center text-sm text-neutral-500">지급을 기다리는 신청이 없어요</li>}
      </ul>
      <Pager page={pgP.page} pages={pgP.pages} onPage={pgP.setPage} />

      <div className="mt-8 flex items-center gap-3">
        <h2 className="text-sm font-semibold text-neutral-300">회원 <span className="text-neutral-500">{members.length}명</span></h2>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름, 회사, 이메일 검색" className="ml-auto w-56 rounded-lg bg-[#1c1c1c] px-3 py-1.5 text-sm outline-none" />
      </div>
      <ul className="mt-2 divide-y divide-[#262626] overflow-hidden rounded-2xl bg-[#1c1c1c]">
        {pgM.items.map((m, j) => (
          <li key={m.id} className="flex items-center gap-3 p-3">
            <No n={pgM.start + j + 1} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{m.name || "(이름 없음)"} <span className="font-normal text-neutral-400">{m.company}</span></p>
              <p className="mt-0.5 truncate text-xs text-neutral-500">{m.email} · {m.phone} · {new Date(m.created_at).toLocaleDateString("ko-KR")} 가입</p>
            </div>
            <span className="text-sm">토큰 <b className="text-[#6fa0e8]">{m.tokens}</b></span>
            <button onClick={() => edit(m)} className="rounded-lg bg-[#2a2a2a] px-3 py-1.5 text-xs hover:bg-[#333]">토큰 바꾸기</button>
            <button onClick={() => remove(m)} className="rounded-lg bg-red-500/10 px-3 py-1.5 text-xs text-red-300 hover:bg-red-500/20">탈퇴</button>
          </li>
        ))}
      </ul>
      <Pager page={pgM.page} pages={pgM.pages} onPage={pgM.setPage} />

      {done.length > 0 && (
        <>
          <h2 className="mt-8 text-sm font-semibold text-neutral-300">지급 기록</h2>
          <ul className="mt-2 divide-y divide-[#262626] overflow-hidden rounded-2xl bg-[#1c1c1c] text-xs">
            {pgH.items.map((r, j) => (
              <li key={r.id} className="flex items-center gap-3 p-3 text-neutral-400">
                <No n={pgH.start + j + 1} />
                <span className="min-w-0 flex-1">{r.manager || byId[r.user_id]?.name || byId[r.user_id]?.email || "회원"}{r.company ? ` (${r.company})` : ""} · {r.amount}개 신청{r.message ? " · 문의 있음" : ""}</span>
                <span className={r.status === "approved" ? "text-emerald-400" : "text-red-400"}>{r.status === "approved" ? `${r.granted}개 지급` : "거절"} · {r.decided_at ? new Date(r.decided_at).toLocaleDateString("ko-KR") : ""}</span>
              </li>
            ))}
          </ul>
          <Pager page={pgH.page} pages={pgH.pages} onPage={pgH.setPage} />
        </>
      )}
      {view}
    </>
  )
}
