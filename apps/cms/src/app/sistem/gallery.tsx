"use client"

import { rupiah } from "@rent/ui"
import { Button, CheckField, type DataColumn, DataTable, DateField, Details, type HistoryItem, DigitsField, Empty, Fields, Figures, FormDialog, History, LayoutField, LongField, ManyField, MoneyField, Notice, NumberField, Panel, PhotoField, QuickSwitch, Segmented, SelectField, Shares, type ShareRow, Status, SwitchField, TextField, WordsField } from "@rent/ui/dashboard"
import { DailyBars, PairBars } from "@/components/charts"
import { useState } from "react"
import { shortRupiah } from "@/features/finance/numbers"

interface Sample {
  readonly id: string
  readonly name: string
  readonly state: "Menunggu" | "Selesai" | "Gagal"
  readonly amount: number
}

const states = ["Menunggu", "Selesai", "Gagal"] as const
const samples: ReadonlyArray<Sample> = Array.from({ length: 24 }, (_, i) => ({ id: `C-${String(i + 1).padStart(3, "0")}`, name: `Contoh ${i + 1}`, state: states[i % 3] ?? "Menunggu", amount: ((i * 37) % 19) * 10_000 }))
const tones = { Menunggu: "waiting", Selesai: "info", Gagal: "failed" } as const

const columns: ReadonlyArray<DataColumn<Sample>> = [
  { id: "id", title: "Kode", width: 140, value: (row) => row.id },
  { id: "name", title: "Nama", width: 220, value: (row) => row.name },
  { id: "state", title: "Keadaan", width: 160, value: (row) => row.state, cell: (row) => <Status tone={tones[row.state]}>{row.state}</Status> },
  { id: "amount", title: "Jumlah", width: 140, end: true, value: (row) => row.amount, cell: (row) => <span className="tnum">{rupiah(row.amount)}</span> },
]

const bars = [120, 0, 340, 210, -80, 460, 390].map((value, i) => ({ date: `2026-01-0${i + 1}`, value: value * 1000, parts: [{ label: "Pesanan", value: String(i) }] }))

const pairBars = [4, 0, 7, 5, 9, 3, 6].map((first, i) => ({ date: `2026-12-${20 + i}`, first, second: [3, 0, 6, 4, 8, 2, 5][i] ?? 0 }))
const quietBars = [0, 0, 0, 0, 0, 0, 0].map((_, i) => ({ date: `2026-12-${20 + i}`, first: 0, second: 0 }))

const shareRows: ReadonlyArray<ShareRow> = [
  {
    label: "Savvy",
    note: "9 dari 12 di gudang",
    parts: [
      { label: "Di gudang", value: 9, tone: "neutral" },
      { label: "Keluar", value: 2, tone: "info" },
      { label: "Perbaikan", value: 0, tone: "waiting" },
      { label: "Hilang", value: 1, tone: "failed" },
    ],
  },
  {
    label: "Ultra 5G",
    note: "Semua di gudang",
    parts: [
      { label: "Di gudang", value: 6, tone: "neutral" },
      { label: "Keluar", value: 0, tone: "info" },
      { label: "Perbaikan", value: 0, tone: "waiting" },
      { label: "Hilang", value: 0, tone: "failed" },
    ],
  },
  {
    label: "Plus",
    note: "Belum ada modem",
    parts: [
      { label: "Di gudang", value: 0, tone: "neutral" },
      { label: "Keluar", value: 0, tone: "info" },
      { label: "Perbaikan", value: 0, tone: "waiting" },
      { label: "Hilang", value: 0, tone: "failed" },
    ],
  },
]

const historyItems: ReadonlyArray<HistoryItem> = [
  { id: "h1", title: "Modem kembali dari Jepang", time: "26 Des 2026, 14.20", note: "Diperiksa, siap disewa lagi", tone: "info" },
  { id: "h2", title: "Pesanan C-029 menunggu bayar", time: "26 Des 2026, 09.05", tone: "waiting" },
  { id: "h3", title: "Modem S-014 rusak di jalan", time: "25 Des 2026, 17.48", note: "Dikirim ke perbaikan", tone: "failed" },
  { id: "h4", title: "Modem keluar untuk pesanan C-027", time: "25 Des 2026, 08.30", tone: "neutral" },
]

const few = ["Savvy", "Plus", "Ultra 5G"].map((label) => ({ value: label, label }))
const lots = ["Australia", "Hong Kong", "Indonesia", "Jepang", "Korea Selatan", "Malaysia", "Singapura", "Taiwan", "Thailand", "Vietnam"].map((label) => ({ value: label, label }))
const sampleFrames = [{ label: "Menu atas", ratio: 1.23 }, { label: "HP", ratio: 2.95 }]
const samplePhotos = ["/kampanye/lempar.webp", "/kampanye/potret.webp", "/photos/dest-japan.jpg"]
const modes = [
  { value: "isi", label: "Terisi" },
  { value: "salah", label: "Salah" },
] as const

function FieldSamples() {
  const [mode, setMode] = useState<"isi" | "salah">("isi")
  const [text, setText] = useState("S-029")
  const [money, setMoney] = useState("1250000")
  const [digits, setDigits] = useState("123456")
  const [whole, setWhole] = useState("5")
  const [part, setPart] = useState("0.5")
  const [words, setWords] = useState<ReadonlyArray<string>>(["Tokyo", "Osaka"])
  const [short, setShort] = useState("Plus")
  const [long, setLong] = useState("Jepang")
  const [many, setMany] = useState<ReadonlyArray<string>>(["Jepang", "Taiwan"])
  const [on, setOn] = useState(true)
  const [photo, setPhoto] = useState(samplePhotos[0] ?? "")
  const [focus, setFocus] = useState("50% 40%")
  const [columns, setColumns] = useState("1.35fr 1.2fr 0.95fr")
  const [date, setDate] = useState("2026-12-27")
  const error = mode === "salah" ? "Contoh pesan salah" : undefined
  return (
    <Panel title="Isian" actions={<Segmented label="Keadaan isian" value={mode} onValueChange={setMode} options={modes} />}>
      <Fields>
        <TextField label="Teks" hint="Satu baris keterangan" value={text} error={error} onChange={(event) => setText(event.currentTarget.value)} />
        <MoneyField label="Rupiah" value={money} error={error} onValueChange={setMoney} />
        <NumberField label="Angka bulat" value={whole} error={error} onValueChange={setWhole} />
        <NumberField label="Angka berkoma" decimals={2} value={part} error={error} onValueChange={setPart} />
        <SelectField label="Daftar pendek" options={few} value={short} error={error} onValueChange={setShort} />
        <SelectField label="Daftar panjang, bisa dicari" optional options={lots} value={long} error={error} onValueChange={setLong} />
        <ManyField label="Beberapa dari daftar" options={lots} value={many} error={error} onValueChange={setMany} />
        <WordsField label="Kata bebas" hint="Tekan Enter setelah tiap kata" value={words} error={error} onValueChange={setWords} />
        <DigitsField label="Angka berkelompok" groups={[3, 3]} value={digits} error={error} onValueChange={setDigits} />
        <LongField label="Beberapa baris" defaultValue="Modem lengkap, layar baret sedikit" error={error} />
        <CheckField label="Centang" checked={on} error={error} onCheckedChange={setOn} />
        <SwitchField label="Saklar" checked={on} onCheckedChange={setOn} />
        <PhotoField label="Foto" hint="Geser titiknya ke bagian yang harus selalu terlihat" full optional options={samplePhotos} frames={sampleFrames} value={photo} error={error} focus={focus} onFocusChange={setFocus} onUpload={async () => ({ problem: "Di galeri ini fotonya tidak dikirim" })} onValueChange={setPhoto} />
        <LayoutField label="Susunan" hint="Geser batasnya" ratio={1440 / 594} value={columns} onValueChange={setColumns} parts={[{ label: "Foto kiri", photo: { src: photo, focus } }, { label: "Tulisan", min: 28, tone: "brand" }, { label: "Foto kanan", photo: { src: "/kampanye/potret.webp", focus: "30% 40%" } }]} />
        <DateField label="Tanggal" hint="Tidak bisa sebelum 20 Desember 2026" error={error} min="2026-12-20" value={date} onValueChange={setDate} />
        <QuickSwitch label="Nyalakan contoh" checked={on} onCheckedChange={setOn}>
          <Status tone={on ? "info" : "neutral"}>{on ? "Berjalan" : "Dimatikan"}</Status>
        </QuickSwitch>
      </Fields>
    </Panel>
  )
}

function DialogSamples() {
  const [open, setOpen] = useState<"biasa" | "bahaya" | null>(null)
  return (
    <Panel title="Dialog, tombol, dan kabar">
      <div className="grid gap-4">
        <div className="flex flex-wrap gap-2">
          <Button tone="main" onClick={() => setOpen("biasa")}>
            Buka dialog
          </Button>
          <Button tone="danger" onClick={() => setOpen("bahaya")}>
            Buka dialog yang tidak bisa diurungkan
          </Button>
          <Button>Biasa</Button>
          <Button tone="quiet">Tanpa bidang</Button>
          <Button disabled>Terkunci</Button>
        </div>
        <Notice>Keterangan.</Notice>
        <Notice tone="warning">Yang perlu diketahui sebelum lanjut.</Notice>
        <Notice tone="error">Yang gagal.</Notice>
        <Empty title="Belum ada apa-apa" action={<Button>Coba lagi</Button>}>
          Contoh layar tanpa isi.
        </Empty>
      </div>
      {open ? (
        <FormDialog
          title={open === "biasa" ? "Contoh dialog" : "Contoh yang tidak bisa diurungkan"}
          note="Satu kalimat di bawah judul"
          submit={open === "biasa" ? "Simpan" : "Ya, hapus"}
          danger={open === "bahaya"}
          sending={false}
          message={open === "bahaya" ? "Contoh gagal dari server." : null}
          onSubmit={(event) => {
            event.preventDefault()
            setOpen(null)
          }}
          onClose={() => setOpen(null)}
        >
          <TextField label="Nomor seri" />
          <SelectField label="Jenis" options={few} value="" onValueChange={() => {}} />
        </FormDialog>
      ) : null}
    </Panel>
  )
}

export function DashboardGallery() {
  return (
    <main className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-6 p-4 md:p-8">
      <header>
        <h1 className="text-title">Komponen layar kerja</h1>
        <p className="text-ink-soft">Semua angka di halaman ini karangan.</p>
      </header>
      <Figures
        label="Contoh angka"
        items={[
          { label: "Naik", value: rupiah(1_250_000), change: 12, note: "Dibanding 7 hari sebelumnya" },
          { label: "Turun", value: "18", change: -4, note: "Dibanding 7 hari sebelumnya" },
          { label: "Tetap", value: "3", change: 0, note: "Dibanding 7 hari sebelumnya" },
          { label: "Tanpa pembanding", value: rupiah(0), note: "Belum ada pembandingnya" },
        ]}
      />
      <Panel title="Batang per hari" note="Hari kosong dan hari minus ikut tampil">
        <DailyBars label="Contoh batang per hari" bars={bars} format={rupiah} short={shortRupiah} />
      </Panel>
      <Panel title="Dua batang per hari" note="Hari kosong ikut tampil; grafik yang semuanya nol diganti satu kalimat">
        <div className="grid gap-8">
          <PairBars label="Contoh dua batang per hari" bars={pairBars} names={["Keluar", "Kembali"]} unit="modem" />
          <PairBars label="Contoh minggu tanpa gerak" bars={quietBars} names={["Keluar", "Kembali"]} unit="modem" />
        </div>
      </Panel>
      <Panel title="Keadaan modem per jenis" note="Warna dan urutannya sama di setiap baris">
        <Shares label="Contoh keadaan modem per jenis" rows={shareRows} />
      </Panel>
      <Panel title="Riwayat" note="Yang terbaru di atas">
        <History label="Contoh riwayat" items={historyItems} />
      </Panel>
      <Panel title="Rincian">
        <div className="grid gap-8">
          <Details
            items={[
              { label: "Nama", value: "Rahmat Hidayat" },
              { label: "Alamat", value: "Jl. Contoh Panjang Sekali No. 12, Kelurahan Rawa Bunga, Kota Administrasi Jakarta Timur" },
              { label: "Total", value: "Dibayar penuh", total: true },
            ]}
          />
          <Details
            amounts
            items={[
              { label: "Harga sewa 7 hari", value: rupiah(350_000) },
              { label: "Kupon", value: `- ${rupiah(50_000)}` },
              { label: "Deposit terpisah", value: rupiah(0) },
              { label: "Total", value: rupiah(300_000), total: true },
            ]}
          />
        </div>
      </Panel>
      <Panel title="Keadaan">
        <div className="flex flex-wrap gap-2">
          <Status>Netral</Status>
          <Status tone="info">Beres</Status>
          <Status tone="waiting">Menunggu</Status>
          <Status tone="failed">Gagal</Status>
        </div>
      </Panel>
      <FieldSamples />
      <DialogSamples />
      <DataTable
        title="Tabel"
        note="Bisa dicari, diurutkan, dan dibagi per halaman"
        rows={samples}
        rowId={(row) => row.id}
        columns={columns}
        search="Cari contoh"
        empty="Belum ada contoh."
        actions={
          <Button>Tombol</Button>
        }
      />
      <DataTable title="Tabel kosong" rows={[]} rowId={(row: Sample) => row.id} columns={columns} empty="Belum ada contoh." />
    </main>
  )
}
