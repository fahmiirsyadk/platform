import type { DailyReport } from "@rent/api-contract"
import type { StaffRole } from "@rent/domain"
import { CalendarCheck, ChartColumn, ClipboardList, Globe, HandCoins, History, LayoutGrid, LifeBuoy, type LucideIcon, Mail, MapPin, Package, Router, Sparkles, Tag, Ticket, Users } from "lucide-react"

export interface MenuItem {
  readonly href: string
  readonly label: string
  readonly icon: LucideIcon
  readonly roles?: ReadonlyArray<StaffRole>
  readonly waiting?: (report: DailyReport) => number
}

export interface MenuGroup {
  readonly label?: string
  readonly items: ReadonlyArray<MenuItem>
}

const menu: ReadonlyArray<MenuGroup> = [
  { items: [{ href: "/", label: "Hari ini", icon: CalendarCheck }] },
  {
    label: "Operasional",
    items: [
      { href: "/operasional", label: "Ringkasan", icon: ClipboardList, roles: ["operations"] },
      { href: "/pesanan", label: "Pesanan", icon: Package, waiting: (r) => r.toPrepare + r.toReceive + r.toInspect + r.overdue },
      { href: "/modem", label: "Modem", icon: Router, roles: ["operations"] },
      { href: "/bantuan", label: "Bantuan", icon: LifeBuoy, roles: ["operations"], waiting: (r) => r.supportWaiting },
    ],
  },
  {
    label: "Keuangan",
    items: [
      { href: "/keuangan", label: "Ringkasan", icon: ChartColumn, roles: ["finance"] },
      { href: "/pengembalian", label: "Pengembalian uang", icon: HandCoins, roles: ["finance", "operations"], waiting: (r) => r.refundsReady },
    ],
  },
  {
    label: "Platform",
    items: [
      { href: "/katalog/paket", label: "Paket", icon: Tag, roles: ["content"] },
      { href: "/katalog/produk", label: "Produk", icon: LayoutGrid, roles: ["content"] },
      { href: "/katalog/destinasi", label: "Destinasi", icon: Globe, roles: ["content"] },
      { href: "/katalog/promo", label: "Acara & Kupon", icon: Ticket, roles: ["content"] },
      { href: "/katalog/beranda", label: "Beranda & FAQ", icon: Sparkles, roles: ["content"] },
      { href: "/katalog/info", label: "Booth & Platform", icon: MapPin, roles: ["content"] },
    ],
  },
  {
    label: "Admin",
    items: [
      { href: "/staf", label: "Staf", icon: Users, roles: [] },
      { href: "/catatan", label: "Catatan", icon: History, roles: [] },
      { href: "/pesan", label: "Pesan keluar", icon: Mail, roles: [], waiting: (r) => r.messagesFailed },
    ],
  },
]

export const menuFor = (role: StaffRole): ReadonlyArray<MenuGroup> =>
  menu
    .map((group) => ({ ...group, items: group.items.filter((item) => role === "admin" || !item.roles || item.roles.includes(role)) }))
    .filter((group) => group.items.length > 0)

export const isCurrent = (href: string, pathname: string): boolean => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`))
