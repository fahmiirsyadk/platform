const rows: Record<string, string> = {
  A: "e11111f1111", B: "1e11111e11111e", C: "0e11101010110e", D: "1e11111111111e", E: "1f10101e10101f", F: "1f10101e101010",
  G: "0e11101711110f", H: "1111111f111111", I: "0e04040404040e", J: "0702020202120c", K: "11121418141211", L: "1010101010101f",
  M: "111b1515111111", N: "11111915131111", O: "0e11111111110e", P: "1e11111e101010", Q: "0e11111115120d", R: "1e11111e141211",
  S: "0f10100e01011e", T: "1f040404040404", U: "1111111111110e", V: "11111111110a04", W: "11111115151b11", X: "11110a040a1111",
  Y: "1111110a040404", Z: "1f01020408101f", "0": "0e11131519110e", "1": "040c040404040e", "2": "0e11010204081f", "3": "1f02040201110e",
  "4": "02060a121f0202", "5": "1f101e0101110e", "6": "0608101e11110e", "7": "1f010204080808", "8": "0e11110e11110e", "9": "0e11110f01020c",
  ".": "00000000000c0c", ",": "000000000c0408", ":": "000c0c000c0c00", "+": "0004041f040400", "-": "0000001f000000", "/": "00010204081000",
  "!": "04040404000004", "?": "0e110102040004", "%": "18190204081303", ">": "080c0e0f0e0c08", "'": "0c040800000000", "(": "02040808080402", ")": "08040202020408", " ": "00000000000000",
}
rows.A = "0e1111111f1111"

export const glyph = (char: string): ReadonlyArray<number> => {
  const hex = rows[char] ?? rows["?"] ?? ""
  return Array.from({ length: 7 }, (_, i) => Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16))
}

export function columns(text: string): ReadonlyArray<number> {
  const out: Array<number> = []
  const clean = text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toUpperCase()
  for (const char of clean) {
    const bitmap = glyph(char)
    const narrow = char === "." || char === "," || char === ":" || char === "!" || char === "'"
    for (let x = narrow ? 1 : 0; x < (narrow ? 4 : 5); x++) {
      out.push(bitmap.reduce((acc, row, y) => acc | (((row >> (4 - x)) & 1) << y), 0))
    }
    out.push(0)
  }
  return out.slice(0, -1)
}
