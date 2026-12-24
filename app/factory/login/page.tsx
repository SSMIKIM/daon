"use client"

import { FactoryShell } from "@/components/factory-shell"
import { SocialLogin } from "@/components/social-login"

export default function LoginPage() {
  return (
    <FactoryShell title="로그인 · 회원가입">
      <SocialLogin />
    </FactoryShell>
  )
}
