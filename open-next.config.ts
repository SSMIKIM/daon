import { defineCloudflareConfig } from "@opennextjs/cloudflare"

const config = defineCloudflareConfig({})

// "pnpm run build"는 OpenNext 빌드를 실행하고, OpenNext는 안에서 이 명령으로 Next.js를 빌드해요
config.buildCommand = "pnpm run build:next"

export default config
