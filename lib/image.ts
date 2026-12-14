/* 큰 사진은 올리기 전에 가로 1600px로 줄여서 용량을 아낌 */
export async function shrink(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url })
    const max = 1600
    if (img.width <= max && file.size < 1.5e6) return file
    const k = Math.min(1, max / img.width)
    const c = document.createElement("canvas")
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height)
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, file.type, 0.88))
    return blob ? new File([blob], file.name, { type: file.type }) : file
  } catch {
    return file
  } finally {
    URL.revokeObjectURL(url)
  }
}

