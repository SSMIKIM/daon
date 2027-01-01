/* 사진을 가볍게: WebP(투명 유지)로 바꾸고 가로·세로 중 긴 쪽을 max(기본 1600px) 이하로 줄여서 올림.
   WebP를 못 만드는 브라우저(옛 사파리)는 투명하면 PNG, 아니면 JPG로 */
export async function toBlobBest(c: HTMLCanvasElement, hasAlpha: boolean, q = 0.84): Promise<{ blob: Blob; ext: string } | null> {
  const webp = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/webp", q))
  if (webp && webp.type === "image/webp") return { blob: webp, ext: "webp" }
  const type = hasAlpha ? "image/png" : "image/jpeg"
  const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, type, 0.86))
  return b ? { blob: b, ext: hasAlpha ? "png" : "jpg" } : null
}
function alphaIn(c: HTMLCanvasElement) {
  const g = c.getContext("2d", { willReadFrequently: true })!
  const d = g.getImageData(0, 0, c.width, c.height).data
  for (let i = 3; i < d.length; i += 4 * 37) if (d[i] < 250) return true
  return false
}
export async function shrink(file: File, max = 1600, q = 0.84): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url })
    const big = Math.max(img.width, img.height)
    if (big <= max && file.size < 250e3) return file
    const k = Math.min(1, max / big)
    const c = document.createElement("canvas")
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height)
    const r = await toBlobBest(c, file.type !== "image/jpeg" && alphaIn(c), q)
    if (!r || r.blob.size >= file.size) return file
    return new File([r.blob], file.name.replace(/\.\w+$/, "") + "." + r.ext, { type: r.blob.type })
  } catch {
    return file
  } finally {
    URL.revokeObjectURL(url)
  }
}


/* 외형 치수용: 사진 가장자리의 빈 배경을 잘라 기계만 남김 (치수선이 기계 끝에 딱 맞도록)
   - 테두리 색(배경색)을 재서, 그 색과 다른 부분만 남기고 잘라 냄
   - 배경색(#rrggbb)도 같이 돌려줘서 홈페이지 그림 바탕을 사진과 같은 색으로 맞춤 */
export async function trimToObject(file: File, max = 1600): Promise<{ file: File; bg: string }> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url })
    const k = Math.min(1, max / Math.max(img.width, img.height))
    const W = Math.round(img.width * k), H = Math.round(img.height * k)
    const c = document.createElement("canvas")
    c.width = W; c.height = H
    const g = c.getContext("2d", { willReadFrequently: true })!
    g.drawImage(img, 0, 0, W, H)
    const px = g.getImageData(0, 0, W, H).data
    // 배경색: 테두리 3px 의 중앙값
    const rs: number[] = [], gs: number[] = [], bs: number[] = []
    const take = (x: number, y: number) => { const i = (y * W + x) * 4; rs.push(px[i]); gs.push(px[i + 1]); bs.push(px[i + 2]) }
    for (let x = 0; x < W; x += 2) for (let t = 0; t < 3; t++) { take(x, t); take(x, H - 1 - t) }
    for (let y = 0; y < H; y += 2) for (let t = 0; t < 3; t++) { take(t, y); take(W - 1 - t, y) }
    const med = (a: number[]) => a.sort((p, q) => p - q)[a.length >> 1]
    const br = med(rs), bgc = med(gs), bb = med(bs)
    // 배경을 지운(투명) 사진인지: 테두리가 대부분 투명하면 투명한 부분을 배경으로 봄
    let clear = 0, tot = 0
    for (let x = 0; x < W; x += 2) { tot += 2; if (px[(0 * W + x) * 4 + 3] < 16) clear++; if (px[((H - 1) * W + x) * 4 + 3] < 16) clear++ }
    for (let y = 0; y < H; y += 2) { tot += 2; if (px[(y * W) * 4 + 3] < 16) clear++; if (px[(y * W + W - 1) * 4 + 3] < 16) clear++ }
    const transparent = clear > tot * 0.5
    // 배경과 다른 칸 세기
    const rowN = new Array(H).fill(0), colN = new Array(W).fill(0)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4
      const on = transparent ? px[i + 3] > 40 : Math.abs(px[i] - br) + Math.abs(px[i + 1] - bgc) + Math.abs(px[i + 2] - bb) > 40
      if (on) { rowN[y]++; colN[x]++ }
    }
    const rMin = W * 0.004, cMin = H * 0.004
    let y0 = rowN.findIndex((n) => n > rMin), y1 = H - 1 - [...rowN].reverse().findIndex((n) => n > rMin)
    let x0 = colN.findIndex((n) => n > cMin), x1 = W - 1 - [...colN].reverse().findIndex((n) => n > cMin)
    if (y0 < 0 || x0 < 0 || x1 <= x0 || y1 <= y0) { y0 = 0; x0 = 0; x1 = W - 1; y1 = H - 1 }
    const o = document.createElement("canvas")
    o.width = x1 - x0 + 1; o.height = y1 - y0 + 1
    o.getContext("2d")!.drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height)
    // WebP로 가볍게 (투명 유지). WebP가 안 되면 투명은 PNG, 아니면 JPG
    const r = await toBlobBest(o, transparent)
    const hex = transparent ? "" : "#" + [br, bgc, bb].map((v) => v.toString(16).padStart(2, "0")).join("")
    return { file: r ? new File([r.blob], file.name.replace(/\.\w+$/, "") + "." + r.ext, { type: r.blob.type }) : file, bg: hex }
  } finally {
    URL.revokeObjectURL(url)
  }
}


/* 이미 올려 둔 무거운 사진(PNG·JPG)을 WebP로 바꿔서 다시 올릴 파일을 만들어 줌.
   200KB 미만이거나 줄어들지 않으면 null */
export async function slimRemote(url: string, max: number, q = 0.84): Promise<File | null> {
  const base = url.split("#")[0]
  const b = await fetch(base).then((r) => r.blob())
  if (b.size < 200e3) return null
  const bm = await createImageBitmap(b)
  const k = Math.min(1, max / Math.max(bm.width, bm.height))
  const c = document.createElement("canvas")
  c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k)
  c.getContext("2d")!.drawImage(bm, 0, 0, c.width, c.height)
  const w = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/webp", q))
  if (!w || w.type !== "image/webp" || w.size >= b.size * 0.9) return null
  return new File([w], "slim.webp", { type: "image/webp" })
}
