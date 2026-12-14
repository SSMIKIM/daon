/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  // 관리자 주소: 대문자로 입력해도 /msg로 연결
  async redirects() {
    return [{ source: "/MSG", destination: "/msg", permanent: true }]
  },
}

export default nextConfig
