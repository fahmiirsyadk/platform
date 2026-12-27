"use client"

import { Wordmark } from "@rent/art/brand"
import { BrushWave, ActionRow, Alert, Badge, Button, BuyBar, Calendar, CheckField, ChoicePanels, Chips, Coupons, DigitsField, type DateRangeValue, Digits, FactList, Headline, Hint, HourPicker, Inked, LongField, Mascot, MascotGuide, MascotMark, type MascotMood, Note, OptionRows, PeoplePicker, QrPass, QuestionList, Ribbon, RouteLine, SearchLine, Segmented, SelectField, Sheet, Skeleton, StackField, Stamp, StepTitle, Stepper, Steps, TextField, Toggle, keyClass, rupiah, textLinkClass, toast } from "@rent/ui"
import { Flag } from "@/components/flag"
import { PlaceIcon } from "@/components/place-icon"
import { ProductObject } from "@/components/product-object"
import Image from "next/image"
import { QRCodeSVG } from "qrcode.react"
import { type ReactNode, useState } from "react"
import { ProductShelf } from "@/features/booking/product-tabs"
import type { ProductKind } from "@rent/domain"

const colors = [
  ["brand", "#00b0f0", "Biru resmi: bidang, yang dipilih, aksi utama. Teks di atasnya putih dan tebal"],
  ["brand-ink", "#0077b6", "Tulisan, ikon, dan tepi di atas putih"],
  ["sun", "#ffdf1c", "Aksen di dalam biru: tulisan tangan, label, ikon, dan satu tombol utama"],
  ["ink", "#0e1829", "Teks, dan bidang gelap"],
  ["brand-tint", "#dff3fd", "Rentang tanggal dan sorotan saja"],
  ["fog", "#f2f5f8", "Kertas kedua"],
  ["line", "#dfe5ec", "Garis dan bingkai"],
] as const

const Block = ({ name, use, children }: { readonly name: string; readonly use: string; readonly children: ReactNode }) => (
  <section className="grid gap-6 border-t border-line py-10 lg:grid-cols-[18rem_1fr]">
    <div>
      <h2 className="text-lead font-semibold">{name}</h2>
      <p className="mt-1 text-ink-soft">{use}</p>
    </div>
    <div className="min-w-0">{children}</div>
  </section>
)

const samples = [
  { code: "HALOREROUTE", percent: 10, saving: "Rp50.000" },
  { code: "BARENGAN", percent: 5, saving: "Rp30.000" },
  { code: "MODEMHEMAT", percent: 5, saving: "Rp25.000" },
]

export function SystemGallery() {
  const [range, setRange] = useState<DateRangeValue | null>(["2027-01-10", "2027-01-16"])
  const [people, setPeople] = useState(4)
  const [stop, setStop] = useState(1)
  const [plan, setPlan] = useState("5")
  const [row, setRow] = useState("qris")
  const [kind, setKind] = useState<ProductKind>("wifi")
  const [view, setView] = useState("harga")
  const [on, setOn] = useState(true)
  const [sheet, setSheet] = useState(false)
  const [coupons, setCoupons] = useState<ReadonlyArray<string>>(["HALOREROUTE"])
  const [area, setArea] = useState({ province: "", city: "" })
  const [hour, setHour] = useState("")
  const [province, setProvince] = useState("Bali")
  const [number, setNumber] = useState("81234567890")
  const total = 75_000 * 7 * Math.ceil(people / 5)
  return (
    <div className="shell pt-12 pb-24">
      <h1 className="display mb-8 text-title">Design system</h1>
      <Block name="Wordmark" use="Digambar sendiri, bukan font. Dua bentuk: RE dan ROUTE. Warna mengikuti teks.">
        <Wordmark className="h-auto w-full max-w-3xl" />
      </Block>
      <Block name="Judul kampanye" use="Huruf lebar ditimpa satu baris tulisan tangan. Untuk bagian yang bercerita, bukan daftar atau formulir.">
        <Headline script="di setiap perjalanan">Sinyal nyala</Headline>
      </Block>
      <Block name="Maskot" use="Kotak Pocket WiFi kecil dengan tujuh ekspresi gerak: ganti warna, melirik, pecah tiga blok, mengobrol, mengantuk, senang, dan tenang untuk latar.">
        <ul className="flex flex-wrap items-center gap-6">
          {(
            [
              ["cycle", "Sinyal"],
              ["focus", "Melirik"],
              ["split", "Memuat"],
              ["chat", "Konsultan"],
              ["sleep", "Istirahat"],
              ["happy", "Senang"],
              ["calm", "Tenang"],
              ["deliver", "Kurir"],
              ["support", "Headset 24 jam"],
            ] as ReadonlyArray<readonly [MascotMood, string]>
          ).map(([mood, label]) => (
            <li key={mood} className="grid justify-items-center gap-2 rounded-board border border-line bg-white px-5 py-4">
              <Mascot mood={mood} size={56} label={label} />
              <span className="text-caption text-ink-soft">{label}</span>
            </li>
          ))}
        </ul>
      </Block>
      <Block name="Warna" use="Kertas dan foto mendominasi. Biru untuk merek dan pilihan, kuning untuk aksen.">
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-5">
          {colors.map(([name, hex, use]) => (
            <li key={name}>
              <span className="block h-24 rounded border border-line" style={{ background: hex }} />
              <strong>{name}</strong> <span className="tnum">{hex}</span>
              <span className="block text-small text-ink-soft">{use}</span>
            </li>
          ))}
        </ul>
      </Block>
      <Block name="Garis" use="Satu goresan tinta tebal-tipis yang menulis reroute tanpa putus, setingkat lebih muda dari bidangnya. Tertulis saat masuk layar; di hero ditulis ulang setiap slide berganti.">
        <div className="grid gap-4 sm:grid-cols-3">
          {([["brand", "belok"], ["ink", "putar"], ["sun", "susur"], ["brand", "beranda"]] as const).map(([tone, shape]) => (
            <div key={shape} className={shape === "beranda" ? "sm:col-span-3" : ""}>
              <span className={shape === "beranda" ? "relative block aspect-9/4 overflow-clip rounded-board" : "relative block aspect-4/3 overflow-clip rounded-board"}>
                <Ribbon tone={tone} shape={shape} />
              </span>
              <span className="mt-2 block text-small text-ink-soft">
                {tone}, {shape}
              </span>
            </div>
          ))}
        </div>
      </Block>
      <Block name="Huruf" use="Judul Archivo dilebarkan, teks Geist. Enam ukuran, tidak ada ukuran lain di halaman.">
        <dl className="grid gap-4">
          {(
            [
              ["text-title", "Internet di Jepang", "display text-title"],
              ["text-heading", "Paling sering dituju", "text-heading font-semibold"],
              ["text-lead", "Korea Selatan", "text-lead font-semibold"],
              ["text-body", "Satu modem dibagi berlima sejak roda pesawat menyentuh landasan.", "text-body"],
              ["text-small", "Mulai Rp40.000 per hari", "text-small"],
              ["text-caption", "Belum termasuk deposit", "text-caption"],
            ] as const
          ).map(([name, sample, style]) => (
            <div key={name} className="grid items-baseline gap-x-8 md:grid-cols-[8rem_1fr]">
              <dt className="text-caption text-ink-soft">{name}</dt>
              <dd className={style}>{sample}</dd>
            </div>
          ))}
        </dl>
      </Block>
      <Block name="Kedalaman" use="Garis untuk yang diam, soft untuk yang bisa disentuh, board untuk yang melayang.">
        <div className="grid gap-6 sm:grid-cols-3">
          {(["border border-line", "lift-soft", "lift-board"] as const).map((shadow, i) => (
            <span key={shadow} className={`grid h-28 place-items-center rounded-board bg-white text-small ${shadow}`}>
              {["border-line", "lift-soft", "lift-board"][i]}
            </span>
          ))}
        </div>
      </Block>
      <Block name="Gerak" use="quick 150ms untuk kontrol, base 250ms untuk panel kecil, slow 450ms untuk papan. Benda bergerak memakai pegas tanpa pantulan dari `spring`.">
        <div className="flex flex-wrap items-center gap-6">
          <Segmented label="Contoh tampilan" value={view} onValueChange={setView} options={[{ value: "harga", label: "Harga" }, { value: "kuota", label: "Kuota" }, { value: "hari", label: "Lama" }]} />
          <Toggle checked={on} onCheckedChange={setOn}>
            Label
          </Toggle>
        </div>
      </Block>
      <Block name="Maskot pemandu" use="Mengintip dari balik tepi atas papan pencarian dan halaman masuk. Bergerak sekali untuk menjawab kejadian, lalu diam.">
        <div className="flex flex-wrap gap-4">
          {([["idle", "Diam"], ["typing", "Membaca ketikan"], ["lost", "Tidak ketemu"], ["picked", "Terpilih"]] as const).map(([mood, label]) => (
            <figure key={mood} className="grid justify-items-center gap-2 rounded-board bg-brand px-5 pt-8 text-on-brand">
              <figcaption className="order-2 pb-3 text-caption font-semibold">{label}</figcaption>
              <MascotGuide mood={mood} gaze={0.2} sign={mood === "picked" ? <Flag code="JP" className="w-9" /> : null} />
            </figure>
          ))}
        </div>
      </Block>
      <Block name="Tombol" use="Biru untuk aksi utama di atas putih, kuning untuk aksi utama di atas biru, putih untuk pilihan ringan. Di atas biru, tombol keduanya hanya bergaris.">
        <div className="flex flex-wrap gap-4">
          <Button tone="brand" size="lg">Pesan</Button>
          <Button tone="sun"><MascotMark task="compare" />Bandingkan</Button>
          <Button tone="sun"><MascotMark task="check" />Cek HP-mu</Button>
          <Button tone="sun">Lihat paket</Button>
          <Button tone="ink">Tanya konsultan</Button>
          <Button tone="white">Ubah</Button>
          <Button disabled>Belum bisa</Button>
        </div>
        <div className="tone-brand mt-4 flex w-fit flex-wrap gap-3 rounded-dock bg-brand p-5">
          <Button tone="sun">Lanjut bayar</Button>
          <Button tone="ghost">Masukkan keranjang</Button>
        </div>
      </Block>
      <Block name="Menunggu" use="Setelah ditekan, tombolnya tetap berwarna: goresannya berjalan, maskotnya melangkah, dan tulisannya menyebut apa yang sedang terjadi.">
        <div className="flex flex-wrap items-center gap-4">
          <Button tone="brand" size="lg" busy="Mengirim kode" className="w-full max-w-80" />
          <Button tone="brand" busy="Membuka" />
          <Button tone="white" busy />
          <Button tone="ink" busy="Menyimpan" />
        </div>
        <div className="tone-brand mt-4 flex w-fit flex-wrap gap-3 rounded-dock bg-brand p-5">
          <Button tone="sun" size="lg" busy="Menyiapkan pembayaran" className="w-80" />
          <Button tone="ghost" busy="Membuka" />
        </div>
      </Block>
      <Block name="Status dan umpan balik" use="Badge untuk status, toast untuk kabar singkat, sheet untuk tugas pendek, skeleton selagi memuat.">
        <div className="flex flex-wrap items-center gap-4">
          <Badge>Dikirim</Badge>
          <Badge tone="active">Aktif</Badge>
          <Badge tone="sun">Hemat 10%</Badge>
          <Badge tone="alert">Terlambat</Badge>
          <Stamp>
            <span className="text-caption leading-none font-medium text-ink/75">mulai</span>
            <span className="font-head-wide tnum text-body leading-tight font-bold">Rp40.000/hr</span>
          </Stamp>
          <Hint text="Kembali dalam 3 hari kerja setelah modem kami terima.">deposit</Hint>
          <Button tone="white" onClick={() => toast("Kode disalin", { description: "RR-7K2M9QX4TB" })}>
            Tampilkan toast
          </Button>
          <Button tone="white" onClick={() => setSheet(true)}>
            Buka sheet
          </Button>
        </div>
        <Sheet open={sheet} onOpenChange={setSheet} title="Cek ponselmu" description="Contoh dialog untuk tugas pendek." footer={<Button tone="brand" onClick={() => setSheet(false)}>Selesai</Button>}>
          <p>Kepala dan tombolnya tetap di tempat; hanya isinya yang bergulir.</p>
        </Sheet>
        <div className="mt-6 grid max-w-md gap-3">
          <Skeleton className="h-7 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      </Block>
      <Block name="Kabar di halaman" use="Biru untuk keterangan, kuning untuk yang perlu diketahui sebelum lanjut, merah bata hanya untuk yang gagal.">
        <div className="grid max-w-xl gap-3">
          <Alert>Tiba paling lambat sehari sebelum berangkat.</Alert>
          <Alert tone="warning" title="Sebagian limit kartumu ditahan">Dilepas setelah modem kembali. Bukan tagihan.</Alert>
          <Alert tone="error">Pesanan belum terkirim. Cek koneksimu, lalu coba lagi.</Alert>
        </div>
      </Block>
      <Block name="Pilihan produk" use="Ikon 3D hidup saat disorot atau dipilih.">
        <div>
          <ProductShelf solo value={kind} onValueChange={setKind} />
        </div>
      </Block>
      <Block name="Kalender" use="Rentang atau satu tanggal, bisa penuh dengan keyboard.">
        <Calendar mode="range" min="2026-12-28" today="2026-12-25" minDays={3} maxDays={90} value={range} onValueChange={setRange} />
      </Block>
      <Block name="Jumlah orang" use="Satu maskot untuk tiap orang. Kelompoknya menunjukkan siapa berbagi modem.">
        <PeoplePicker label="Jumlah orang" value={people} max={16} share={{ size: 5, name: "Modem" }} onValueChange={setPeople} />
      </Block>
      <Block name="Fakta produk" use="Yang didapat dan batasannya, ditulis sebelum dibeli.">
        <FactList items={[{ text: "Bisa dibagi lewat hotspot", ok: true }, { text: "Tidak ada nomor telepon", ok: false }]} />
      </Block>
      <Block name="Pernyataan" use="Harus dicentang sebelum lanjut.">
        <CheckField checked={on} onCheckedChange={setOn} title="Ponsel saya mendukung eSIM" text="Cek lewat *#06#." />
      </Block>
      <Block name="Penghitung" use="Jumlah kecil di dalam bilah: angka besar diapit dua tombol.">
        <div className="max-w-64">
          <Stepper label="Yang berangkat" unit="orang" value={people} max={16} onValueChange={setPeople} />
        </div>
      </Block>
      <Block name="Angka" use="Bergulir per digit saat berubah.">
        <p className="display text-title"><Digits text={rupiah(total)} /></p>
      </Block>
      <Block name="Pencarian" use="Di atas daftarnya sendiri. Tanpa kotak: hanya garis bawah yang menjadi biru saat diketik.">
        <SearchLine>
          <input type="search" aria-label="Cari negara atau kota" placeholder="Ketik negara atau kota" className="search-input" />
        </SearchLine>
      </Block>
      <Block name="Pilihan pendek" use="Lama paket, kuota, kawasan. Putih bertepi biru muda; yang terpilih biru penuh.">
        <Chips label="Paket" value={plan} onValueChange={setPlan} options={[{ value: "3", label: "3 hari" }, { value: "5", label: "5 hari" }, { value: "7", label: "7 hari" }, { value: "x", label: "Habis", disabled: true }]} />
        <Chips joined label="Lama perjalanan" value={plan} onValueChange={setPlan} options={["3", "5", "7", "10", "14"].map((n) => ({ value: n, label: n }))} className="mt-4 max-w-sm" />
      </Block>
      <Block name="Pilihan jam" use="Satu penggeser: gagangnya selebar jempol dan memuat jamnya. Kata di bawahnya jalan pintas ke bagian hari itu.">
        <div className="grid gap-6">
          <HourPicker label="Jam ambil" hours={Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, "0")}:00`)} value={hour} onValueChange={setHour} />
        </div>
      </Block>
      <Block name="Pilihan bertumpuk" use="Pilihan bertingkat dalam satu isian, di HP. Tiap tingkat naik di atas yang sebelumnya seperti setumpuk kartu; panah atau geser ke bawah untuk mundur.">
        <div className="fields">
          <StackField
            label="Daerah"
            placeholder="Provinsi dan kota"
            onPick={(key, value) => setArea((now) => (key === "province" ? { province: value, city: "" } : { ...now, city: value }))}
            levels={[
              { key: "province", label: "Provinsi", value: area.province, options: ["Bali", "Banten", "DKI Jakarta"] },
              { key: "city", label: "Kota", value: area.city, options: area.province === "Bali" ? ["Denpasar", "Badung"] : area.province === "Banten" ? ["Serang", "Tangerang"] : ["Jakarta Pusat", "Jakarta Selatan"] },
            ]}
          />
        </div>
      </Block>
      <Block name="Panel pilihan" use="Dua sampai empat pilihan besar, misalnya cara terima dan cara bayar. Rinciannya menyusul di bawah lewat Chips.">
        <ChoicePanels label="Metode" columns={3} value={row} onValueChange={setRow} options={[{ value: "qris", title: "QRIS", text: "Semua bank", icon: "Q" }, { value: "va", title: "Virtual account", text: "4 bank", icon: "V" }, { value: "x", title: "Tidak tersedia", text: "Belum bisa dipilih", icon: "X", disabled: true }]} />
      </Block>
      <Block name="Baris pilihan" use="Metode bayar, booth, dan daftar lain.">
        <OptionRows label="Metode" value={row} onValueChange={setRow} options={[{ value: "qris", title: "QRIS", aside: "Semua bank" }, { value: "va", title: "Virtual account", aside: "4 bank" }, { value: "x", title: "Tidak tersedia", disabled: true }]} />
      </Block>
      <Block name="Kolom isian" use="Satu papan berisi sel: label kecil di atas, isinya tebal. Daftar panjang bisa dicari, nomor dikelompokkan sendiri. Isian yang benar tidak diberi tanda; pesan hanya muncul kalau salah.">
        <div className="fields">
          <TextField full label="Nama" defaultValue="Rani Putri" />
          <SelectField label="Provinsi" placeholder="Pilih provinsi" options={["Bali", "Banten", "DKI Jakarta", "Jawa Barat"]} value={province} onValueChange={setProvince} />
          <SelectField label="Kota" placeholder="Pilih provinsi dulu" options={[]} value="" onValueChange={() => {}} disabled />
          <DigitsField label="Nomor" lead="+62" placeholder="812 3456 7890" groups={[3, 4, 5]} value={number} onValueChange={setNumber} />
          <TextField label="Email" defaultValue="rani@" error="Alamat emailnya belum lengkap" />
          <LongField full label="Jawaban" defaultValue="Satu modem untuk sampai 5 perangkat. Pergi berenam atau lebih, tambah satu modem lagi." />
        </div>
        <div className="mt-5 max-w-md">
          <TextField label="Kode pesanan" lead="RR-" placeholder="7K2M9QX4TB" note="Keterangan yang lebih dari beberapa kata berdiri di luar selnya." />
        </div>
      </Block>
      <Block name="Nomor langkah" use="Tulisan tangan miring, senada dengan judul kampanye.">
        <div className="flex flex-wrap gap-10">
          <StepTitle n={1} title="Cara terima" />
          <StepTitle n={2} title="Data pemesan" />
        </div>
      </Block>
      <Block name="Sapuan gelombang" use="Satu garis kuning yang naik, turun, lalu naik di belakang yang dipilih, ditarik sekali saat muncul. Tiga tarikan berbeda; hanya untuk pilihan produk.">
        <div className="flex flex-wrap gap-10 p-4">
          {([0, 1, 2] as const).map((shape) => (
            <span key={shape} className="relative isolate px-6 py-4 control">
              <BrushWave shape={shape} />
              Pilihan {shape + 1}
            </span>
          ))}
        </div>
      </Block>
      <Block name="Kupon" use="Kuning berarti terpasang, putih berarti masih bisa ditambah: ketik kodenya atau tekan yang ditawarkan. Setelah batasnya tercapai, bagian putihnya hilang.">
        <div className="tone-brand grid max-w-88 gap-3 rounded-dock p-6">
          <Coupons
            applied={samples.filter(({ code }) => coupons.includes(code))}
            offer={samples.find(({ code }) => !coupons.includes(code))}
            limit={3}
            onAdd={(code) => {
              if (!samples.some((sample) => sample.code === code)) return "Kode ini tidak dikenal. Cek lagi hurufnya."
              if (coupons.includes(code)) return "Kupon ini sudah terpasang."
              setCoupons([...coupons, code])
              return undefined
            }}
            onRemove={(code) => setCoupons(coupons.filter((other) => other !== code))}
          />
        </div>
      </Block>
      <Block name="Langkah" use="Cara pakai yang berurutan, tiga sampai empat panel.">
        <Steps items={[{ title: "Pilih paket", text: "Sesuaikan dengan lama perjalanan." }, { title: "Terima di rumah", text: "Atau ambil di booth bandara." }, { title: "Nyalakan", text: "Pindai QR di belakang modem." }, { title: "Titip di Indomaret", text: "Gratis sepulangnya." }]} />
        <div className="mt-6">
          <Steps photo={<Image src="/kampanye/lempar.webp" alt="" fill sizes="40vw" className="object-cover" />} items={[{ title: "Buka email dari kami", text: "Kode QR tiba dalam 1 menit." }, { title: "Pindai di Pengaturan", text: "Selagi masih ada WiFi." }, { title: "Jadikan jalur data", text: "Lalu nyalakan Roaming Data." }, { title: "Nyalakan saat mendarat", text: "Masa aktif baru berjalan sejak itu." }]} />
        </div>
      </Block>
      <Block name="Kode QR" use="Satu kode besar pada satu waktu, supaya kamera tidak menangkap kode di sebelahnya. Papan putihnya memberi jarak kosong di sekeliling kode.">
        <div className="overflow-clip rounded-board bg-white lift-soft">
          <QrPass
            code={<QRCodeSVG value="CONTOH KODE QR" size={240} aria-label="Contoh kode QR" />}
            action={<Button tone="sun">Salin kode</Button>}
            steps={[{ title: "Pindai di Pengaturan", text: "Selagi masih ada WiFi." }, { title: "Jadikan jalur data", text: "Lalu nyalakan Roaming Data." }]}
            note="Catatan singkat kalau caranya berbeda."
          />
        </div>
      </Block>
      <Block name="Rute" use="Di mana barangnya sekarang. Yang dilalui bergaris penuh, sisanya titik-titik. Ubah angkanya untuk memindahkannya.">
        <div className="grid gap-5">
          <Stepper label="Posisi" unit="perhentian" value={stop} onValueChange={setStop} min={0} max={3} />
          <Inked tone="brand" shape="belok" run="diam" className="overflow-clip rounded-dock px-4 py-8 md:px-6">
            <RouteLine
              label="Contoh rute"
              at={stop}
              stops={[
                { key: "gudang", name: "Gudang kami", note: "Disiapkan 26 Des", picture: <span className="trail-mascot" /> },
                { key: "rumah", name: "Rumahmu", note: "Sebelum 5 Jan", picture: <ProductObject name="suitcase" /> },
                { key: "jepang", name: "Jepang", note: "5–11 Jan", picture: <PlaceIcon slug="japan" code="JP" /> },
                { key: "kembali", name: "Kembali", note: "Telat 2 hari", late: true, picture: <Image src="/art/adegan/kembali.webp" alt="" width={220} height={192} /> },
              ]}
            >
              <ProductObject name="modem" />
            </RouteLine>
          </Inked>
        </div>
      </Block>
      <Block name="Bilah beli" use="Menempel di bawah layar HP dan turun saat tombol aslinya terlihat. Hanya tampil di bawah 1024px.">
        <div className="relative h-24 [&>.buy-bar]:absolute">
          <BuyBar shown title="Savvy, 16 negara Asia" price="Rp1.300.000" note="Termasuk deposit">
            <Button tone="brand">Lanjut bayar</Button>
          </BuyBar>
        </div>
      </Block>
      <Block name="Papan keterangan" use="Keadaan kosong atau tertahan. Selalu ada langkah berikutnya.">
        <Note title="Belum ada destinasi yang cocok" text="Coba nama negaranya atau kawasan lain.">
          <button type="button" className={keyClass("white", "md")}>Tampilkan semua destinasi</button>
        </Note>
      </Block>
      <Block name="Baris pembuka" use="Membuka lembar bantuan yang memengaruhi pilihan, misalnya cek HP.">
        <ActionRow icon="?" title="Cek apakah HP-mu mendukung eSIM" text="Cari merek atau modelnya di daftar" onClick={() => {}} />
      </Block>
      <Block name="Tautan teks" use="Aksi kecil di dalam atau di samping teks.">
        <button type="button" className={textLinkClass()}>Salin kode</button>
      </Block>
      <Block name="Tanya jawab" use="Bantuan dan syarat.">
        <QuestionList items={[{ question: "Kapan deposit kembali?", answer: "Dalam 3 hari kerja setelah modem kami terima dengan baik." }, { question: "Bisa diperpanjang?", answer: "Hubungi konsultan sebelum hari terakhir sewa." }]} />
      </Block>
    </div>
  )
}
