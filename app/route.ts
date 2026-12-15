// 메인 홈페이지 (/)
// Claude에서 만든 시안을 그대로 보여줘요. 원본: scripts/home/source.html → python3 scripts/home/build.py 로 app/home-html.ts 생성
import { HOME_HTML } from "./home-html"

export const dynamic = "force-static"

export function GET() {
  return new Response(HOME_HTML, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=0, must-revalidate" },
  })
}
