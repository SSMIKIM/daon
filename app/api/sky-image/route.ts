// 기존 스카이특수미싱&로엔 홈페이지의 공장 사진을 옮겨 올 때만 쓰는 중계 주소
// (브라우저가 다른 사이트 사진을 바로 읽지 못해서, 우리 서버가 대신 받아 전달)
// 그 사이트의 /upload/ 아래 사진 파일만 허용해요.

const ORIGIN = "https://www.skysewingloen.com"

export async function GET(req: Request) {
  const path = new URL(req.url).searchParams.get("path") || ""
  if (!/^\/(upload|webeditor\/upload)\/[^?#]+\.(jpe?g|png|gif|webp)$/i.test(path) || path.includes("..")) {
    return new Response("허용되지 않는 주소예요", { status: 400 })
  }
  const res = await fetch(ORIGIN + encodeURI(decodeURI(path)), { headers: { "User-Agent": "daonsewing-import" } })
  if (!res.ok) return new Response(`사진을 받지 못했어요 (${res.status})`, { status: 502 })
  return new Response(res.body, {
    headers: {
      "Content-Type": res.headers.get("Content-Type") || "image/jpeg",
      "Cache-Control": "private, max-age=600",
    },
  })
}
