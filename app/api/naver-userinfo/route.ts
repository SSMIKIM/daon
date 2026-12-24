/**
 * 네이버 로그인용 '번역기'.
 * 수파베이스는 사용자 정보가 { sub, email, name } 처럼 바로 들어 있기를 기대하는데,
 * 네이버는 { resultcode, message, response: { id, email, name, ... } } 처럼 한 겹 감싸서 줘요.
 * 수파베이스가 이 주소를 부르면, 받은 네이버 토큰으로 네이버에 대신 물어보고 펼쳐서 돌려줘요.
 * 비밀 키는 여기 없어요(손님의 로그인 토큰을 그대로 네이버에 전달만 함).
 */
export async function GET(req: Request) {
  const auth = req.headers.get("authorization") || ""
  if (!/^bearer\s+\S+/i.test(auth)) return Response.json({ error: "missing token" }, { status: 401 })
  const r = await fetch("https://openapi.naver.com/v1/nid/me", { headers: { Authorization: auth }, cache: "no-store" })
  const j = (await r.json().catch(() => null)) as { resultcode?: string; message?: string; response?: Record<string, string> } | null
  const u = j?.response
  if (!r.ok || j?.resultcode !== "00" || !u?.id) {
    return Response.json({ error: j?.message || "naver userinfo failed" }, { status: r.status === 200 ? 401 : r.status })
  }
  return Response.json(
    {
      sub: u.id,
      id: u.id,
      email: u.email || undefined,
      email_verified: !!u.email,
      name: u.name || u.nickname || "",
      nickname: u.nickname || "",
      picture: u.profile_image || "",
      phone: u.mobile || "",
    },
    { headers: { "Cache-Control": "no-store" } },
  )
}
