import type { Destination, Region } from "@rent/domain"

export const regions: ReadonlyArray<Region> = [
  { id: "asia-timur", name: "Asia Timur" },
  { id: "asia-tenggara", name: "Asia Tenggara" },
  { id: "timur-tengah", name: "Timur Tengah" },
  { id: "eropa", name: "Eropa" },
  { id: "amerika", name: "Amerika" },
  { id: "oseania", name: "Oseania" },
  { id: "asia-selatan", name: "Asia Selatan dan Tengah" },
  { id: "afrika", name: "Afrika" },
]

export const regionCodes: Readonly<Record<string, string>> = {
  "asia-timur": "CN HK JP KR MO MN TW",
  "asia-tenggara": "BN KH ID LA MY MM PH SG TH TL VN",
  "timur-tengah": "AE BH EG IL IQ IR JO KW LB OM PS QA SA SY TR YE",
  eropa: "AD AL AM AT AX AZ BA BE BG BY CH CY CZ DE DK EE ES EU FI FO FR GB GE GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SK SM UA VA XK",
  amerika: "AG AI AR AW BB BL BM BO BQ BR BS BZ CA CL CO CR CU DM DO EC GD GF GP GT GY HN HT JM KN KY LC MF MQ MS MX NI PA PE PM PR PY SR SV TC TT US UY VC VE VI",
  oseania: "AU FJ GU MP NC NR NZ PF PG TO VU WS",
  "asia-selatan": "AF BD BT IN KG KZ LK MV NP PK TJ TM UZ",
}

export const popular: ReadonlyArray<string> = ["japan", "malaysia", "singapore", "saudi-arabia", "europe", "china", "thailand", "south-korea"]

export const cities: Readonly<Record<string, NonNullable<Destination["place"]>>> = {
  japan: { city: "Tokyo", zone: "Asia/Tokyo", at: [35.68, 139.69] },
  malaysia: { city: "Kuala Lumpur", zone: "Asia/Kuala_Lumpur", at: [3.14, 101.69] },
  singapore: { city: "Singapura", zone: "Asia/Singapore", at: [1.35, 103.82], en: { city: "Singapore" } },
  "saudi-arabia": { city: "Makkah", zone: "Asia/Riyadh", at: [21.39, 39.86] },
  europe: { city: "Paris", zone: "Europe/Paris", at: [48.86, 2.35] },
  china: { city: "Shanghai", zone: "Asia/Shanghai", at: [31.23, 121.47] },
  thailand: { city: "Bangkok", zone: "Asia/Bangkok", at: [13.76, 100.5] },
  "south-korea": { city: "Seoul", zone: "Asia/Seoul", at: [37.57, 126.98] },
  australia: { city: "Sydney", zone: "Australia/Sydney", at: [-33.87, 151.21] },
  turkey: { city: "Istanbul", zone: "Europe/Istanbul", at: [41.01, 28.98] },
  vietnam: { city: "Hanoi", zone: "Asia/Ho_Chi_Minh", at: [21.03, 105.85] },
  "hong-kong": { city: "Hong Kong", zone: "Asia/Hong_Kong", at: [22.32, 114.17] },
  taiwan: { city: "Taipei", zone: "Asia/Taipei", at: [25.03, 121.57] },
  "united-kingdom": { city: "London", zone: "Europe/London", at: [51.51, -0.13] },
  "united-states": { city: "New York", zone: "America/New_York", at: [40.71, -74.01] },
}

export const photos: Readonly<Record<string, string>> = {
  "japan": "/photos/dest-japan.jpg",
  "south-korea": "/photos/dest-korea.jpg",
  "singapore": "/photos/dest-singapore.jpg",
  "saudi-arabia": "/photos/dest-saudi.jpg",
  "malaysia": "/photos/dest-malaysia.jpg",
  "europe": "/photos/dest-europe.jpg",
}
