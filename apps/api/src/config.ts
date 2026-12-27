import { localUrl } from "./db/index.ts"

const env = process.env

const onThisComputer = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|[^/:]+\.(localhost|test))(:\d+)?(\/|$)/

export const sandboxOpen = ({ SANDBOX, PUBLIC_URL }: { readonly SANDBOX?: string | undefined; readonly PUBLIC_URL?: string | undefined }): boolean =>
  SANDBOX ? SANDBOX === "true" : onThisComputer.test(PUBLIC_URL || "http://localhost:3000")

export const config = {
  port: Number(env.API_PORT ?? 4000),
  host: env.API_HOST ?? "127.0.0.1",
  databaseUrl: env.DATABASE_URL ?? localUrl,
  publicUrl: env.PUBLIC_URL ?? "http://localhost:3000",
  cmsUrl: env.CMS_URL ?? "http://localhost:3100",
  secureCookie: (env.PUBLIC_URL ?? "").startsWith("https://"),
  sandbox: sandboxOpen({ SANDBOX: env.SANDBOX, PUBLIC_URL: env.PUBLIC_URL }),
  sumopod: { key: env.SUMOPOD_API_KEY ?? "", url: env.SUMOPOD_API_URL ?? "https://api-pay-sandbox.sumopod.com", webhookSecret: env.SUMOPOD_WEBHOOK_SECRET ?? "" },
  n8n: { url: env.N8N_WEBHOOK_URL ?? "", key: env.N8N_KEY ?? "" },
  mailpitUrl: env.MAILPIT_URL ?? "http://127.0.0.1:8025",
  mailFrom: env.MAIL_FROM || "pesan@reroute.test",
  resend: { key: env.RESEND_API_KEY ?? "", url: env.RESEND_API_URL || "https://api.resend.com" },
  staffEmail: env.STAFF_EMAIL ?? "staf@reroute.test",
} as const
