import { Analytics } from "@vercel/analytics/next"
import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import type React from "react"
import Script from "next/script"
import "./globals.css"

const _geist = Geist({ subsets: ["latin"] })
const _geistMono = Geist_Mono({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "다온쏘잉시스템",
  description: "자동 재봉기, 자동 재단기, 자동화 시스템 전문 daOn",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="ko">
      <head>
        {/* 글꼴: Noto Sans KR (눈누·구글 폰트) */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@300;400;500;600;700;800&display=swap" />
      </head>
      <body className={`font-sans antialiased`}>
        {children}
        <Analytics />
        <Script src="/track.js" strategy="afterInteractive" />
        {/* 우클릭·사진 끌어가기 막기 (관리자 페이지 /msg 는 제외, 글 입력 칸은 그대로) */}
        <Script id="no-rclick" strategy="afterInteractive">{`if(!location.pathname.startsWith('/msg')){document.addEventListener('contextmenu',function(e){if(!e.target.closest('input,textarea,[contenteditable="true"]'))e.preventDefault()});document.addEventListener('dragstart',function(e){if(e.target.tagName==='IMG')e.preventDefault()})}`}</Script>
      </body>
    </html>
  )
}
