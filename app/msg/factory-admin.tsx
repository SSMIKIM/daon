"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import {
  type Factory,
  type FactoryContact,
  type FactoryInput,
  type Profile,
  type TokenRequest,
  FACTORY_BUCKET,
  createFactory,
  decideRequest,
  deleteFactory,
  fetchAllProfiles,
  fetchAllRequests,
  fetchFactories,
  fetchMyContacts,
  saveFactoryContact,
  setTokens,
  updateFactory,
  uploadImage,
} from "@/lib/supabase"
import { shrink } from "@/lib/image"
import { CATEGORIES, SIDO, loadMap, sidoCode } from "@/lib/factory-meta"

const field = "mt-1 w-full rounded-lg bg-[#2a2a2a] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#396fb7]"

function useToast() {
  const [toast, setToast] = useState("")
  const say = useCallback((m: string) => { setToast(m); setTimeout(() => setToast(""), 2500) }, [])
  const view = toast ? <div className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black shadow-xl">{toast}</div> : null
  return { say, view }
}

/* ═════════ 봉제 공장 관리 ═════════ */
const EMPTY: FactoryInput = { name: "", sido: "", sigungu: "", categories: [], region: "", items: "", machines: "", capacity: "", description: "", img: "", sort_order: 0 }
const EMPTY_C = { manager: "", phone: "", email: "", address: "" }

export function FactoryAdmin({ onLogout }: { onLogout: () => void }) {
  const [items, setItems] = useState<Factory[]>([])
  const [contacts, setContacts] = useState<Record<number, FactoryContact>>({})
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<{ id: number | null; data: FactoryInput; c: typeof EMPTY_C } | null>(null)
  const { say, view } = useToast()
  const fail = (e: unknown) => { const m = (e as Error).message; say(m); if (/로그인/.test(m)) onLogout() }

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [fs, cs] = await Promise.all([fetchFactories(), fetchMyContacts()])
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
    const clean = { ...rest, name: data.name.trim(), region: [data.sido, data.sigungu].filter(Boolean).join(" ") }
    let fid = id
    if (id === null) {
      const created = await createFactory({ ...clean, sort_order: Math.max(0, ...items.map((x) => x.sort_order)) + 1 })
      fid = created.id
    } else {
      await updateFactory(id, clean)
    }
    await saveFactoryContact({ factory_id: fid!, ...c })
    say(id === null ? "추가했어요" : "저장했어요"); setEditing(null); load()
  }

  return (
    <>
      <div className="mt-6 flex items-center justify-between">
        <p className="text-sm text-neutral-400">{loading ? "불러오는 중…" : `${items.length}곳 · 연락처는 토큰을 쓴 회원에게만 보여요`}</p>
        <button onClick={() => setEditing({ id: null, data: EMPTY, c: EMPTY_C })} className="rounded-lg bg-[#396fb7] px-4 py-2 text-sm font-semibold hover:bg-[#2f5f9f]">+ 공장 추가</button>
      </div>
      <ul className="mt-3 divide-y divide-[#262626] overflow-hidden rounded-2xl bg-[#1c1c1c]">
        {items.map((f, i) => (
          <li key={f.id} className="flex items-center gap-3 p-3">
            <div className="flex flex-col">
              <button aria-label="위로" disabled={i === 0} onClick={() => move(i, -1)} className="h-6 w-7 rounded text-neutral-400 hover:bg-[#2a2a2a] disabled:opacity-20">▲</button>
              <button aria-label="아래로" disabled={i === items.length - 1} onClick={() => move(i, 1)} className="h-6 w-7 rounded text-neutral-400 hover:bg-[#2a2a2a] disabled:opacity-20">▼</button>
            </div>
            <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-[#2a2a2a]">{f.img && <img src={f.img} alt="" className="h-full w-full object-cover" />}</div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{f.name} <span className="font-normal text-neutral-400">{f.sido ? `${f.sido} ${f.sigungu}` : f.region}</span></p>
              <p className="mt-0.5 truncate text-[11px] text-neutral-500">{f.categories?.join(", ") || "업종 없음"} · {f.items || "주력 품목 없음"} · 연락처 {contacts[f.id]?.phone || contacts[f.id]?.email ? "✓" : "없음"}</p>
            </div>
            <button onClick={() => setEditing({ id: f.id, data: { ...f }, c: { ...EMPTY_C, ...(contacts[f.id] || {}) } })} className="rounded-lg bg-[#2a2a2a] px-3 py-1.5 text-xs hover:bg-[#333]">수정</button>
            <button onClick={() => remove(f)} className="rounded-lg px-2 py-1.5 text-xs text-red-400 hover:bg-red-500/10">삭제</button>
          </li>
        ))}
        {!loading && items.length === 0 && <li className="p-8 text-center text-sm text-neutral-500">등록된 공장이 없어요. 오른쪽 위 ‘+ 공장 추가’를 눌러 주세요.</li>}
      </ul>
      {editing && <FactoryEditor initial={editing} onCancel={() => setEditing(null)} onSave={(d, c) => save(editing.id, d, c).catch(fail)} />}
      {view}
    </>
  )
}

function FactoryEditor({ initial, onCancel, onSave }: { initial: { id: number | null; data: FactoryInput; c: typeof EMPTY_C }; onCancel: () => void; onSave: (d: FactoryInput, c: typeof EMPTY_C) => Promise<void> }) {
  const [d, setD] = useState(initial.data)
  const [c, setC] = useState(initial.c)
  const [busy, setBusy] = useState(false)
  const [up, setUp] = useState("")
  const set = (k: keyof FactoryInput, v: string) => setD((x) => ({ ...x, [k]: v }))
  // 시도를 고르면 그 시도의 시군구 목록을 지도 파일에서 가져옴
  const [sggs, setSggs] = useState<string[]>([])
  useEffect(() => {
    const code = sidoCode(d.sido)
    if (!code) { setSggs([]); return }
    loadMap(code).then((m) => setSggs(m.regions.map((r) => r.name).sort((a, b) => a.localeCompare(b, "ko")))).catch(() => setSggs([]))
  }, [d.sido])
  const toggleCat = (n: string) => setD((x) => ({ ...x, categories: x.categories?.includes(n) ? x.categories.filter((c) => c !== n) : [...(x.categories || []), n] }))
  const setc = (k: keyof typeof EMPTY_C, v: string) => setC((x) => ({ ...x, [k]: v }))
  const onFile = async (f?: File) => {
    if (!f) return
    setUp("사진 올리는 중…")
    try { set("img", await uploadImage(await shrink(f), FACTORY_BUCKET)); setUp("") } catch (e) { setUp((e as Error).message) }
  }
  const submit = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); try { await onSave(d, c) } finally { setBusy(false) } }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4" onClick={onCancel}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-[#1e1e1e] p-6 sm:rounded-2xl">
        <h2 className="text-lg font-bold">{initial.id === null ? "공장 추가" : "공장 수정"}</h2>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="text-xs text-neutral-400">공장명 *<input required value={d.name} onChange={(e) => set("name", e.target.value)} className={field} /></label>
          <label className="text-xs text-neutral-400">시도 *
            <select required value={d.sido} onChange={(e) => setD((x) => ({ ...x, sido: e.target.value, sigungu: "" }))} className={field}>
              <option value="">선택</option>
              {SIDO.map((s) => <option key={s.code}>{s.name}</option>)}
            </select>
          </label>
          <label className="text-xs text-neutral-400">시군구 *
            <select required value={d.sigungu} disabled={!sggs.length} onChange={(e) => set("sigungu", e.target.value)} className={`${field} disabled:opacity-40`}>
              <option value="">{d.sido ? "선택" : "시도를 먼저 고르세요"}</option>
              {sggs.map((n) => <option key={n}>{n}</option>)}
            </select>
          </label>
          <label className="text-xs text-neutral-400">주력 품목<input placeholder="예: 티셔츠, 맨투맨" value={d.items} onChange={(e) => set("items", e.target.value)} className={field} /></label>
          <label className="text-xs text-neutral-400">생산 규모<input placeholder="예: 월 5,000장" value={d.capacity} onChange={(e) => set("capacity", e.target.value)} className={field} /></label>
        </div>
        <div className="mt-3 text-xs text-neutral-400">업종 (여러 개 고를 수 있어요)</div>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => {
            const on = d.categories?.includes(c.name)
            return <button type="button" key={c.name} onClick={() => toggleCat(c.name)} className={`rounded-full px-3 py-1.5 text-xs ${on ? "bg-[#396fb7] text-white" : "bg-[#2a2a2a] text-neutral-300 hover:bg-[#333]"}`}>{c.emoji} {c.name}</button>
          })}
        </div>
        <label className="mt-3 block text-xs text-neutral-400">보유 기계<input placeholder="예: 오버록 4대, 본봉 10대" value={d.machines} onChange={(e) => set("machines", e.target.value)} className={field} /></label>
        <label className="mt-3 block text-xs text-neutral-400">소개<textarea rows={3} value={d.description} onChange={(e) => set("description", e.target.value)} className={field} /></label>

        <div className="mt-3 text-xs text-neutral-400">사진</div>
        <div className="mt-1 flex items-center gap-3">
          <div className="h-20 w-28 shrink-0 overflow-hidden rounded-lg bg-[#2a2a2a]">{d.img && <img src={d.img} alt="" className="h-full w-full object-cover" />}</div>
          <div>
            <label className="inline-block cursor-pointer rounded-lg bg-[#396fb7] px-3 py-2 text-xs font-semibold hover:bg-[#2f5f9f]">사진 올리기<input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} /></label>
            {d.img && <button type="button" onClick={() => set("img", "")} className="ml-2 rounded-lg px-2 py-2 text-xs text-neutral-400 hover:bg-[#2a2a2a]">사진 빼기</button>}
            {up && <p className="mt-1 text-xs text-amber-300">{up}</p>}
          </div>
        </div>

        <div className="mt-5 rounded-xl bg-[#262626] p-4">
          <p className="text-xs font-semibold text-neutral-300">🔒 연락처 <span className="font-normal text-neutral-500">— 토큰을 쓴 회원에게만 보여요</span></p>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <label className="text-xs text-neutral-400">담당자<input value={c.manager} onChange={(e) => setc("manager", e.target.value)} className={field} /></label>
            <label className="text-xs text-neutral-400">전화<input type="tel" value={c.phone} onChange={(e) => setc("phone", e.target.value)} className={field} /></label>
            <label className="col-span-2 text-xs text-neutral-400">이메일<input type="email" value={c.email} onChange={(e) => setc("email", e.target.value)} className={field} /></label>
            <label className="col-span-2 text-xs text-neutral-400">주소<input value={c.address} onChange={(e) => setc("address", e.target.value)} className={field} /></label>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="rounded-lg bg-[#2a2a2a] px-4 py-2 text-sm hover:bg-[#333]">취소</button>
          <button disabled={busy || up === "사진 올리는 중…"} className="rounded-lg bg-[#396fb7] px-5 py-2 text-sm font-semibold hover:bg-[#2f5f9f] disabled:opacity-50">{busy ? "저장 중…" : "저장"}</button>
        </div>
      </form>
    </div>
  )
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
  const shown = members.filter((m) => !q.trim() || [m.name, m.company, m.email, m.phone].join(" ").toLowerCase().includes(q.trim().toLowerCase()))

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

  return (
    <>
      <h2 className="mt-6 text-sm font-semibold text-neutral-300">토큰 요청 <span className="text-[#6fa0e8]">{pending.length}</span></h2>
      <ul className="mt-2 divide-y divide-[#262626] overflow-hidden rounded-2xl bg-[#1c1c1c]">
        {pending.map((r) => {
          const m = byId[r.user_id]
          return (
            <li key={r.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{m?.name || "(이름 없음)"} <span className="font-normal text-neutral-400">{m?.company} · {m?.email}</span></p>
                <p className="mt-0.5 text-xs text-neutral-400">{new Date(r.created_at).toLocaleString("ko-KR")} · {r.amount}개 요청 · 지금 {m?.tokens ?? 0}개{r.message ? ` · “${r.message}”` : ""}</p>
              </div>
              <input type="number" min={1} max={1000} value={grant[r.id] ?? r.amount} onChange={(e) => setGrant((g) => ({ ...g, [r.id]: Math.max(1, Number(e.target.value) || 1) }))} className="w-20 rounded-lg bg-[#2a2a2a] px-2 py-1.5 text-sm" aria-label="지급 개수" />
              <button onClick={() => decide(r, true)} className="rounded-lg bg-[#396fb7] px-3 py-1.5 text-xs font-semibold hover:bg-[#2f5f9f]">지급</button>
              <button onClick={() => decide(r, false)} className="rounded-lg px-2 py-1.5 text-xs text-red-400 hover:bg-red-500/10">거절</button>
            </li>
          )
        })}
        {!loading && pending.length === 0 && <li className="p-6 text-center text-sm text-neutral-500">기다리는 요청이 없어요</li>}
      </ul>

      <div className="mt-8 flex items-center gap-3">
        <h2 className="text-sm font-semibold text-neutral-300">회원 <span className="text-neutral-500">{members.length}명</span></h2>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름, 회사, 이메일 검색" className="ml-auto w-56 rounded-lg bg-[#1c1c1c] px-3 py-1.5 text-sm outline-none" />
      </div>
      <ul className="mt-2 divide-y divide-[#262626] overflow-hidden rounded-2xl bg-[#1c1c1c]">
        {shown.map((m) => (
          <li key={m.id} className="flex items-center gap-3 p-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{m.name || "(이름 없음)"} <span className="font-normal text-neutral-400">{m.company}</span></p>
              <p className="mt-0.5 truncate text-xs text-neutral-500">{m.email} · {m.phone} · {new Date(m.created_at).toLocaleDateString("ko-KR")} 가입</p>
            </div>
            <span className="text-sm">토큰 <b className="text-[#6fa0e8]">{m.tokens}</b></span>
            <button onClick={() => edit(m)} className="rounded-lg bg-[#2a2a2a] px-3 py-1.5 text-xs hover:bg-[#333]">토큰 바꾸기</button>
          </li>
        ))}
      </ul>

      {reqs.some((r) => r.status !== "pending") && (
        <>
          <h2 className="mt-8 text-sm font-semibold text-neutral-300">처리한 요청</h2>
          <ul className="mt-2 divide-y divide-[#262626] overflow-hidden rounded-2xl bg-[#1c1c1c] text-xs">
            {reqs.filter((r) => r.status !== "pending").slice(0, 30).map((r) => (
              <li key={r.id} className="flex justify-between p-3 text-neutral-400">
                <span>{byId[r.user_id]?.name || byId[r.user_id]?.email || "회원"} · {r.amount}개 요청</span>
                <span className={r.status === "approved" ? "text-emerald-400" : "text-red-400"}>{r.status === "approved" ? `${r.granted}개 지급` : "거절"} · {r.decided_at ? new Date(r.decided_at).toLocaleDateString("ko-KR") : ""}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {view}
    </>
  )
}
