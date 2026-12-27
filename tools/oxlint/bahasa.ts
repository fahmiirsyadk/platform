import { definePlugin, defineRule } from "@oxlint/plugins"

const attributes = new Set(["className", "href", "src", "sizes", "d", "viewBox", "id", "name", "key", "type", "role", "rel", "target", "tone", "size", "shape", "run", "mood", "kind", "strategy", "autoComplete", "autoCapitalize", "inputMode", "enterKeyHint", "fetchPriority", "loading", "style", "share", "default", "enter", "exit", "update", "preserveAspectRatio", "layoutId", "transform", "points", "focus", "slug", "code", "data-title"])
const calls = new Set(["cn", "keyClass", "textLinkClass", "t", "useTranslations", "getTranslations", "Error", "querySelector", "querySelectorAll", "closest", "matchMedia", "startsWith", "endsWith", "includes", "split", "replace", "replaceAll", "get", "set", "has", "setProperty", "encodeURIComponent", "getItem", "setItem"])
const names = /\b(Reroute|Pocket WiFi|WiFi|eSIM|SIM Card|SIM|GO|MAX|ULTRA|Ultra|Savvy|Plus|iPhone|iPad|Android|Apple|Samsung|WhatsApp|TikTok|YouTube|Instagram|Google Maps|Indomaret|Indopaket|RPX|Alfamart|QRIS|GoPay|ShopeePay|DANA|Visa|Mastercard|JCB|BCA|BNI|BRI|Mandiri|Permata|Kbps|Mbps|Mb|GB|MB|Rp|PDF|RESI|RR)\b/g
const text = /\p{L}{3,}/u
const sentence = /\p{Lu}\p{Ll}+|\p{L}{2,}[,.?!]? \p{L}{2,}/u
const classes = /^[a-z0-9\s\-:/[\]{}().,%_!&>*#'"=~+@|;]*$/
const common = /\b(yang|dan|di|ke|dari|untuk|kamu|ini|itu|tidak|bisa|hari|orang|sampai|atau|dengan|belum|sudah|lagi|satu|semua|harga|per|mulai|gratis)\b/

const keys = new Set(["Enter", "Escape", "Home", "End", "Backspace", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "NotSignedIn"])
const zone = /^[A-Z]\w+\/[A-Z]\w+$/

const bare = (value: string) => value.replace(names, "").trim()
const spoken = (value: string) => {
  const rest = bare(value)
  if (/^\p{Lu}\p{Ll}{2,}$/u.test(rest)) return !keys.has(rest)
  return text.test(rest) && sentence.test(rest) && (!classes.test(rest) || common.test(rest)) && !zone.test(rest) && !/^[a-z]+\/|^https?:|^\/|^[\w-]+$/.test(rest)
}

type Node = { readonly type: string; readonly parent?: Node; readonly [key: string]: unknown }

const nameOf = (node: Node | undefined): string => {
  if (!node) return ""
  if (node.type === "MemberExpression") return nameOf(node.property as Node)
  return typeof node.name === "string" ? node.name : typeof node.name === "object" ? nameOf(node.name as Node) : ""
}

function quiet(node: Node): boolean {
  for (let at: Node | undefined = node, up = node.parent; up; at = up, up = up.parent) {
    if (up.type === "JSXAttribute") return attributes.has(nameOf(up.name as Node))
    if (up.type.startsWith("TS") && !["TSAsExpression", "TSSatisfiesExpression", "TSNonNullExpression"].includes(up.type)) return true
    if (up.type.startsWith("Import") || up.type.startsWith("Export")) return up.type.startsWith("Import")
    if (up.type === "Property" && up.key === at) return true
    if (up.type === "CallExpression" && calls.has(nameOf(up.callee as Node))) return true
    if (up.type === "BinaryExpression" && ["===", "!==", "in"].includes(up.operator as string)) return true
    if (/Statement$|Declaration$|JSXElement|Function/.test(up.type)) return false
  }
  return false
}

function shown(node: Node): boolean {
  for (let at: Node | undefined = node, up = node.parent; up; at = up, up = up.parent) {
    if (up.type === "JSXExpressionContainer") return up.parent?.type === "JSXElement" || up.parent?.type === "JSXFragment"
    if (up.type === "ConditionalExpression" && up.test === at) return false
    if (!["ConditionalExpression", "LogicalExpression", "TemplateLiteral"].includes(up.type)) return false
  }
  return false
}

const message = "Teks yang dilihat pengunjung masuk apps/web/messages, dalam dua bahasa"

const noRawText = defineRule({
  meta: { type: "problem", messages: { raw: message } },
  create(context) {
    const report = (node: unknown) => context.report({ node: node as never, messageId: "raw" })
    return {
      JSXText(node) {
        if (text.test(bare(node.value))) report(node)
      },
      Literal(node) {
        if (typeof node.value !== "string") return
        const here = node as unknown as Node
        if (shown(here) ? text.test(bare(node.value)) : spoken(node.value) && !quiet(here)) report(node)
      },
      TemplateLiteral(node) {
        const here = node as unknown as Node
        const words = node.quasis.map((part) => part.value.cooked ?? "").join(" 0 ")
        if (shown(here) ? text.test(bare(words)) : spoken(words) && !quiet(here)) report(node)
      },
    }
  },
})

export default definePlugin({ meta: { name: "bahasa" }, rules: { "no-raw-text": noRawText } })
