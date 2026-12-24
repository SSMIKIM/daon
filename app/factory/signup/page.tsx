"use client"

import { FactoryShell } from "@/components/factory-shell"
import { SocialLogin } from "@/components/social-login"

/* 회원가입도 간편 로그인으로 (처음 로그인하면 자동 가입) */
export default function SignupPage() {
  return (
    <FactoryShell title="로그인 · 회원가입">
      <SocialLogin />
    </FactoryShell>
  )
}
