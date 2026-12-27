import type { Letters } from "./letters.ts"

const its = { wifi: "modemnya", esim: "eSIM-nya", sim: "SIM Card-nya" } as const
const yours = { wifi: "Modemmu", esim: "eSIM-mu", sim: "SIM Card-mu" } as const
const thanks = { wifi: "menyewa modem dari kami", esim: "membeli eSIM dari kami", sim: "membeli SIM Card dari kami" } as const

const hi = (name: string) => `Halo ${name}.`
const see = "Lihat pesanan"

export const indonesian: Letters = {
  footer: "Reroute, internet untuk perjalananmu.",
  code: (code, minutes) => ({
    subject: `${code} adalah kode masukmu di Reroute`,
    paragraphs: [
      `Kode masukmu: ${code}`,
      `Tulis di halaman masuk dalam ${minutes} menit. Setelah itu kodenya tidak berlaku lagi.`,
      "Jangan berikan kode ini ke siapa pun, termasuk yang mengaku dari Reroute. Kalau bukan kamu yang memintanya, abaikan saja pesan ini.",
    ],
  }),
  clock: (hours, minutes) => `pukul ${hours}.${minutes} WIB`,
  months: ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"],
  amount: (digits) => `Rp${digits}`,
  noEnd: "tanggal yang sudah disepakati",
  anyBooth: "booth Reroute di bandara.",
  chosenPlace: "tempat yang sudah kamu pilih.",
  write: {
    order_created: ({ code, name, kind, payClock, payDate }) => ({
      subject: `Pesananmu ${code} sudah kami terima`,
      paragraphs: [hi(name), `Pesanan ${code} sudah kami terima. Selesaikan pembayarannya ${payClock}, ${payDate}, supaya ${its[kind]} tetap kami siapkan.`],
      button: see,
    }),
    pay_soon: ({ code, name, kind, payClock }) => ({
      subject: `Pembayaran pesanan ${code} hampir habis`,
      paragraphs: [hi(name), `Pesanan ${code} belum dibayar. Waktunya habis ${payClock}. Bayar sekarang supaya ${its[kind]} tidak dilepas.`],
      button: "Bayar sekarang",
    }),
    order_paid: ({ code, name, invoice, invoiceUrl }) => ({
      subject: `Pembayaranmu untuk ${code} sudah kami terima`,
      paragraphs: [hi(name), `Terima kasih, pesanan ${code} sudah lunas. ${invoice ? `Nomor invoice-mu ${invoice}.` : "Invoice-nya sudah terbit."}`, `Invoice bisa kamu cetak atau simpan sebagai PDF: ${invoiceUrl}`],
      button: see,
    }),
    order_expired: ({ code, name }) => ({
      subject: `Pesanan ${code} sudah kedaluwarsa`,
      paragraphs: [hi(name), `Pesanan ${code} sudah kedaluwarsa karena belum dibayar. Kamu bisa memesan lagi kapan saja.`],
      button: see,
    }),
    late_payment: ({ code, name, kind }) => ({
      subject: `Pembayaran pesanan ${code} datang terlambat`,
      paragraphs: [hi(name), `Pembayaranmu untuk pesanan ${code} masuk setelah waktunya habis. Kami cek dulu ketersediaan ${its[kind]} dan mengabarimu. Kalau tidak bisa dilanjutkan, uangmu kami kembalikan.`],
      button: see,
    }),
    esim_issued: ({ code, name, esims }) => ({
      subject: `eSIM untuk ${code} sudah terbit`,
      paragraphs: [
        hi(name),
        esims > 1
          ? `${esims} eSIM untuk pesanan ${code} sudah terbit. Kode QR-nya ada di halaman pesananmu, satu untuk setiap HP. Bagikan hanya ke teman seperjalananmu.`
          : `eSIM untuk pesanan ${code} sudah terbit. Kode QR-nya ada di halaman pesananmu. Jangan dibagikan ke siapa pun.`,
      ],
      button: "Buka halaman eSIM",
    }),
    issue_failed: ({ code, name }) => ({
      subject: `Kami belum bisa menerbitkan eSIM ${code}`,
      paragraphs: [hi(name), `Kami belum bisa menerbitkan eSIM untuk pesanan ${code} setelah beberapa kali mencoba. Konsultan kami akan menghubungimu.`],
      button: see,
    }),
    shipped: ({ code, name, kind, receipt }) => ({
      subject: `${yours[kind]} untuk ${code} sudah dikirim`,
      paragraphs: [hi(name), `${yours[kind]} sudah dikirim.${receipt ? ` Nomor resinya ${receipt}.` : ""} Lacak pengirimannya di halaman pesanan.`],
      button: "Lacak pesanan",
    }),
    ready_for_pickup: ({ code, name, kind, pickup }) => ({
      subject: `${yours[kind]} siap diambil`,
      paragraphs: [hi(name), `${yours[kind]} untuk pesanan ${code} sudah siap diambil di ${pickup}`, "Bawa kode pesananmu saat mengambil."],
      button: see,
    }),
    return_soon: ({ code, name, end }) => ({
      subject: "Besok masa sewa modemmu berakhir",
      paragraphs: [hi(name), `Besok, ${end}, masa sewa modemmu untuk pesanan ${code} berakhir. Jangan lupa kembalikan modemnya sesuai caranya di halaman pesanan.`],
      button: "Cara mengembalikan",
    }),
    return_due: ({ code, name, end }) => ({
      subject: "Modemmu belum kembali",
      paragraphs: [hi(name), `Masa sewa modemmu untuk pesanan ${code} berakhir ${end}. Kirim kembali secepatnya sesuai caranya di halaman pesanan.`],
      button: see,
    }),
    overdue: ({ code, name, end, lateFee }) => ({
      subject: `Modemmu untuk ${code} sudah lewat batas`,
      paragraphs: [hi(name), `Modemmu untuk pesanan ${code} belum kembali, dan sudah lewat batas ${end}. Denda keterlambatan ${lateFee} per hari. Kembalikan secepatnya.`],
      button: see,
    }),
    return_received: ({ code, name }) => ({
      subject: "Modemmu sudah kami terima",
      paragraphs: [hi(name), `Modemmu untuk pesanan ${code} sudah kami terima. Terima kasih. Kami sedang memeriksanya, dan kabarnya ada di halaman pesanan.`],
      button: see,
    }),
    damage_found: ({ code, name }) => ({
      subject: "Ada yang perlu dibicarakan soal modemmu",
      paragraphs: [hi(name), `Setelah kami periksa, ada kondisi modem untuk pesanan ${code} yang perlu dibicarakan. Konsultan kami akan menghubungimu.`],
      button: see,
    }),
    account_needed: ({ code, name }) => ({
      subject: `Isi rekening untuk pengembalian ${code}`,
      paragraphs: [hi(name), `Dana untuk pesanan ${code} siap dikembalikan, tapi kami belum punya rekening tujuannya. Isi rekeningmu di halaman pesanan.`],
      button: "Isi rekening",
    }),
    refund_sent: ({ code, name, refund }) => ({
      subject: `Pengembalian dana untuk ${code} sudah ditransfer`,
      paragraphs: [hi(name), `Pengembalian dana${refund ? ` sebesar ${refund}` : ""} untuk pesanan ${code} sudah kami transfer. Biasanya masuk paling lama 3 hari kerja.`],
      button: see,
    }),
    order_cancelled: ({ code, name }) => ({
      subject: `Pesanan ${code} dibatalkan`,
      paragraphs: [hi(name), `Pesanan ${code} sudah dibatalkan. Kalau ada uang yang harus kembali, kami kabari terpisah.`],
      button: see,
    }),
    review: ({ code, name, kind }) => ({
      subject: "Bagaimana pengalamanmu dengan Reroute?",
      paragraphs: [hi(name), `Terima kasih sudah ${thanks[kind]}. Ceritakan pengalamanmu untuk pesanan ${code}.`],
      button: "Tulis ulasan",
    }),
    support_answer: ({ code, answer }) => ({
      subject: `Jawaban untuk laporanmu, pesanan ${code}`,
      paragraphs: [`Ini jawaban kami untuk laporanmu di pesanan ${code}:`, ...answer, "Masih ada kendala? Tulis lagi dari halaman pesananmu."],
      button: "Buka pesanan",
    }),
  },
}
