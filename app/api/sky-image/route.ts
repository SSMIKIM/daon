// 기존 스카이특수미싱&로엔 홈페이지의 공장 사진을 옮겨 올 때만 쓰는 중계 주소
// (브라우저가 다른 사이트 사진을 바로 읽지 못해서, 우리 서버가 대신 받아 전달)
// 그 사이트의 /upload/ 아래 사진 파일만 허용해요.

const ORIGINS = ["https://skysewingloen.com", "https://www.skysewingloen.com", "http://skysewingloen.com"]

export async function GET(req: Request) {
  const path = new URL(req.url).searchParams.get("path") || ""
  if (!/^\/(upload|webeditor\/upload)\/[^?#]+\.(jpe?g|png|gif|webp)$/i.test(path) || path.includes("..")) {
    return new Response("허용되지 않는 주소예요", { status: 400 })
  }
  let res: Response | null = null
  const tried: string[] = []
  for (const o of ORIGINS) {
    try {
      res = await fetch(o + encodeURI(decodeURI(path)), {
        headers: {
          "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
          Referer: o + "/factory/fac_list",
          Accept: "image/avif,image/webp,image/*,*/*;q=0.8",
        },
      })
      tried.push(`${o} ${res.status}`)
      if (res.ok) break
    } catch (e) {
      tried.push(`${o} ${(e as Error).message}`)
      res = null
    }
  }
  if (!res || !res.ok) return new Response(`사진을 받지 못했어요 (${tried.join(", ")})`, { status: 502 })
  return new Response(res.body, {
    headers: {
      "Content-Type": res.headers.get("Content-Type") || "image/jpeg",
      "Cache-Control": "private, max-age=600",
    },
  })
}
