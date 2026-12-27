import "./setup.ts"
import { type CatalogEntry, type WifiPlan, catalogEntries, catalogProblem, onSale } from "@rent/domain"
import { describe, expect, it } from "vitest"
import { areaPlansFor, areasFor, banners, bestFor, catalogScript, cheapestWifi, couponLimit, couponProblem, coverFor, coveredCount, destinations, destinationsIn, findArea, findDestination, findPlan, findVoucher, hasCatalog, homeQuestions, nextCoupon, offerFor, plansFor, popularSlugs, pricedSlugs, publishCatalog, questionsAbout, recommendedWifi, regions, searchDestinations, searchDevices, startingPrice, tripCosts, vouchersFor } from "../src/index.ts"
import { seed } from "../src/seed/index.ts"

describe("katalog", () => {
  it("setiap paket punya id unik dan destinasi yang ada", () => {
    for (const slug of pricedSlugs) {
      const ids = plansFor(slug).map((p) => p.id)
      expect(new Set(ids).size, slug).toBe(ids.length)
      expect(destinations.some((d) => d.slug === slug), slug).toBe(true)
    }
  })

  it("harga awal Jepang untuk setiap produk", () => {
    expect(startingPrice("japan", "wifi")).toBe(40_000)
    expect(startingPrice("japan", "esim")).toBe(19_000)
    expect(startingPrice("japan", "sim")).toBe(69_000)
    expect(findPlan("japan", "wifi-japan-plus")).toMatchObject({ pricePerDay: 75_000 })
  })

  it("menemukan negara lewat nama Indonesia, Inggris, kota, dan huruf besar kecil", () => {
    const first = (q: string) => searchDestinations(q)[0]?.destination.slug
    expect(first("jep")).toBe("japan")
    expect(first("JAPAN")).toBe("japan")
    expect(first("tokyo")).toBe("japan")
    expect(first("umrah")).toBe("saudi-arabia")
    expect(searchDestinations("qqqq")).toHaveLength(0)
  })

  it("menebak salah ketik, tetapi tidak mencampurnya dengan hasil yang cocok", () => {
    const guess = (q: string) => searchDestinations(q)[0]
    expect(guess("jepng")).toMatchObject({ destination: { slug: "japan" }, guess: true })
    expect(guess("singaprua")?.destination.slug).toBe("singapore")
    expect(guess("korae")?.destination.slug).toBe("south-korea")
    expect(guess("malesia")?.destination.slug).toBe("malaysia")
    expect(searchDestinations("jepang").every((m) => !m.guess)).toBe(true)
  })

  it("setiap destinasi punya tepat satu kawasan", () => {
    const counted = regions.reduce((sum, { id }) => sum + destinationsIn(id).length, 0)
    expect(counted).toBe(destinations.length)
    expect(findDestination("japan")?.region).toBe("asia-timur")
    expect(findDestination("saudi-arabia")?.region).toBe("timur-tengah")
    expect(findDestination("south-africa")?.region).toBe("afrika")
  })

  it("kupon bisa bertumpuk sampai batasnya, dan yang ditolak punya alasan", () => {
    expect(findVoucher(" haloreroute ", "wifi")?.percent).toBe(10)
    const three = ["HALOREROUTE", "BARENGAN", "MODEMHEMAT"]
    expect(vouchersFor([...three, "haloreroute", "LAINNYA"], "wifi").map((v) => v.code)).toEqual(three)
    expect(couponProblem("LAINNYA", [], "wifi")).toBe("unknown")
    expect(couponProblem("modemhemat", [], "esim")).toBe("product")
    expect(couponProblem("haloreroute", ["HALOREROUTE"], "wifi")).toBe("used")
    expect(couponProblem("BARENGAN", ["HALOREROUTE"], "wifi")).toBeUndefined()
    expect(couponLimit).toBe(three.length)
    expect(nextCoupon(["HALOREROUTE", "BARENGAN"], "esim")?.code).toBe("NATALAN")
    expect(nextCoupon(["HALOREROUTE", "BARENGAN", "NATALAN"], "esim")).toBeUndefined()
  })

  it("menyarankan produk paling hemat per orang", () => {
    const trip = { slug: "japan", days: 7, esimReady: true }
    expect(tripCosts({ ...trip, people: 5 })).toMatchObject([
      { kind: "wifi", units: 1, total: 280_000, each: 56_000 },
      { kind: "esim", units: 5, total: 425_000, each: 85_000 },
      { kind: "sim", units: 5, total: 595_000, each: 119_000 },
    ])
    expect(bestFor({ ...trip, people: 5 })?.kind).toBe("wifi")
    expect(bestFor({ ...trip, people: 2 })?.kind).toBe("esim")
    expect(bestFor({ ...trip, people: 2, esimReady: false })?.kind).toBe("sim")
  })

  it("membeli paket berulang kalau perjalanannya lebih panjang", () => {
    expect(tripCosts({ slug: "japan", people: 1, days: 14, esimReady: true }).find((c) => c.kind === "esim")?.total).toBe(170_000)
  })

  it("menawarkan paket Eropa hanya untuk negara yang tercakup, per produk", () => {
    expect((["wifi", "esim", "sim"] as const).map((kind) => coveredCount("europe", kind))).toEqual([40, 32, 31])
    expect(offerFor("austria", "wifi")).toMatchObject({ from: 100_000, via: { slug: "europe" } })
    expect(offerFor("czech-republic", "wifi")?.via?.slug).toBe("europe")
    expect(offerFor("czech-republic", "esim")).toBeUndefined()
    expect(offerFor("albania", "wifi")).toBeUndefined()
    expect(offerFor("Northern Cyprus", "wifi")).toBeUndefined()
  })

  it("menawarkan paket multinegara hanya di negara yang tercakup", () => {
    expect(areasFor("japan", "wifi").map((a) => a.id)).toEqual(["japan-korea", "asia", "worldwide"])
    expect(areasFor("japan", "wifi").map((a) => a.slugs.length)).toEqual([2, 16, 119])
    expect(areasFor("indonesia", "wifi").map((a) => a.id)).toEqual(["worldwide"])
    expect(areasFor("saudi-arabia", "wifi")).toHaveLength(0)
    expect(coverFor(["japan", "south-korea"], "wifi")).toMatchObject({ slug: "japan", from: 40_000, name: "Jepang dan Korea Selatan" })
  })

  it("paket multinegara bisa dipesan tanpa mengubah harga mulai negaranya", () => {
    expect(findPlan("japan", "wifi-area-asia-savvy")).toMatchObject({ pricePerDay: 80_000, area: "asia", dailyMb: 600 })
    expect(findPlan("saudi-arabia", "wifi-area-asia-savvy")).toBeUndefined()
    expect(areaPlansFor("china", "wifi").every((p) => !plansFor("china").includes(p))).toBe(true)
    expect(startingPrice("china", "wifi")).toBe(75_000)
  })

  it("menawarkan eSIM dan SIM Card multinegara hanya di negara yang tercakup", () => {
    expect(areasFor("japan", "esim").map((a) => a.count)).toEqual([11, 17, 31, 72, 110, 130, 138])
    expect(areasFor("europe", "esim").some((a) => a.id === "europe")).toBe(false)
    expect(areasFor("united-states", "esim").some((a) => a.id === "united-states-canada-mexico")).toBe(true)
  })

  it("paket data multinegara bisa dipesan tanpa mengubah harga mulai negaranya", () => {
    expect(findPlan("china", "esim-area-china-hong-kong-macao-go-daily-1gb-1d")).toMatchObject({ price: 19_000, tiktok: "ios17" })
    expect(findPlan("japan", "esim-area-china-hong-kong-macao-go-daily-1gb-1d")).toBeUndefined()
    expect(findPlan("china", "sim-area-china-hong-kong-macao-go-daily-1gb-1d")).toBeUndefined()
    expect(plansFor("china").every((p) => p.area === undefined)).toBe(true)
  })

  it("mencari HP yang mendukung eSIM", () => {
    expect(searchDevices("samsung s23 ultra", "hp").flatMap((g) => g.models)).toEqual(["Samsung Galaxy S23 Ultra"])
    expect(searchDevices("iphone 8", "hp")).toHaveLength(0)
    expect(searchDevices("iphone15", "hp").flatMap((g) => g.models)).toContain("iPhone 15 Pro")
    expect(searchDevices("", "jam").map((g) => g.brand)).toEqual(["Apple", "Samsung"])
  })

  it("menyarankan Plus, atau satu Ultra 5G untuk rombongan kalau tidak lebih mahal", () => {
    const wifi = (slug: string) => plansFor(slug).filter((p): p is WifiPlan => p.kind === "wifi")
    expect(recommendedWifi(wifi("japan"), 2)?.tier).toBe("plus")
    expect(recommendedWifi(wifi("japan"), 7)?.tier).toBe("ultra")
    expect(recommendedWifi(wifi("china"), 7)?.tier).toBe("plus")
    expect(cheapestWifi(wifi("japan"), 2)?.tier).toBe("savvy")
  })

  it("mendahulukan paket negaranya sendiri", () => {
    expect(offerFor("japan", "wifi")).toEqual({ from: 40_000 })
    expect(offerFor("united-kingdom", "wifi")?.via).toBeUndefined()
    expect(offerFor("europe", "wifi")).toEqual({ from: 100_000 })
  })
})

describe("katalog yang bisa diubah", () => {
  const all = catalogEntries(seed)
  const change = (edit: (entry: CatalogEntry) => CatalogEntry) => all.map(edit)
  const off = (test: (entry: CatalogEntry) => boolean) => change((entry) => (test(entry) ? { ...entry, active: false } : entry))
  const japan = ({ item }: CatalogEntry) => item.kind === "destination" && item.body.slug === "japan"

  it("isi awalnya utuh, dan sama setelah dibongkar menjadi baris", () => {
    expect(catalogProblem(all)).toBeUndefined()
    expect(onSale(all)).toEqual(seed)
    expect(new Set(seed.plans.map(({ plan }) => plan.id)).size).toBe(seed.plans.length)
  })

  it("isi beranda ikut dari katalog", () => {
    expect(banners[0]?.text).toContain(`${destinations.length} destinasi`)
    expect(homeQuestions()).toHaveLength(7)
    expect(questionsAbout("wifi")).toHaveLength(9)
    expect(popularSlugs).toEqual(["japan", "malaysia", "singapore", "saudi-arabia", "europe", "china", "thailand", "south-korea"])
  })

  it("tujuan yang tidak dijual ikut menyembunyikan paket dan cakupannya", () => {
    const data = onSale(off(japan))
    expect(data.plans.some(({ at }) => at === "japan")).toBe(false)
    expect(data.areas.find((a) => a.id === "japan-korea" && a.kind === "wifi")?.slugs).toEqual(["south-korea"])
    expect(catalogProblem(off(japan))).toBeUndefined()
  })

  it("menolak perubahan yang akan merusak toko", () => {
    const plan = (at: string | undefined, more: object): CatalogEntry => ({ item: { kind: "plan", body: { ...(at ? { at } : {}), plan: { ...seed.plans[0]!.plan, id: "uji", ...more } as WifiPlan } }, active: true, position: 0 })
    expect(catalogProblem([...all, plan("japan", {})])).toBeUndefined()
    expect(catalogProblem([...all, plan("negeri-dongeng", {})])).toMatch("tujuan yang tidak ada")
    expect(catalogProblem([...all, plan("japan", { area: "asia" })])).toMatch("sekaligus")
    expect(catalogProblem([...all, plan(undefined, { area: "bulan" })])).toMatch("cakupan yang tidak ada")
    expect(catalogProblem([...all, plan(undefined, {})])).toMatch("belum punya tujuan")
    expect(catalogProblem([...all, plan("japan", { pricePerDay: 0 })])).toMatch("lebih dari nol")
    expect(catalogProblem(off(({ item }) => item.kind === "banner"))).toMatch("satu banner")
    expect(catalogProblem(all.filter(({ item }) => item.kind !== "region"))).toMatch("Kawasan")
  })

  it("semua daftar ikut berganti begitu versi baru terbit", () => {
    publishCatalog({ version: 2, data: onSale(off(japan)) })
    expect(findDestination("japan")).toBeUndefined()
    expect(searchDestinations("jepang")[0]?.destination.slug).not.toBe("japan")
    expect(popularSlugs[0]).toBe("malaysia")
    expect(findArea("wifi", "japan-korea")?.slugs).toEqual(["south-korea"])
    publishCatalog({ version: 3, data: seed })
    expect(startingPrice("japan", "wifi")).toBe(40_000)
  })

  it("halaman lama tetap mendapat katalog yang dipakai menulisnya", () => {
    publishCatalog({ version: 4, data: onSale(off(japan)) })
    publishCatalog({ version: 5, data: seed })
    const loaded = (version: number) => {
      const scope: { __katalog?: { version: number; data: typeof seed } } = {}
      new Function("globalThis", catalogScript(version))(scope)
      return scope.__katalog
    }
    expect(loaded(4)?.version).toBe(4)
    expect(loaded(4)?.data.destinations.some((d) => d.slug === "japan")).toBe(false)
    expect(loaded(5)?.data.destinations.some((d) => d.slug === "japan")).toBe(true)
    for (const version of [6, 7, 8, 9]) publishCatalog({ version, data: seed })
    expect([4, 5, 9].map(hasCatalog)).toEqual([false, true, true])
  })
})
