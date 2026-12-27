---------------------------- MODULE OrderPayment ----------------------------
(***************************************************************************)
(* Pesanan, tahanan modem, dan uangnya.                                    *)
(*                                                                         *)
(* Yang sengaja dibuat buruk: pemberitahuan pembayaran bisa hilang, datang *)
(* berkali-kali, atau dipalsukan; pelanggan bisa membayar setelah waktunya *)
(* habis, atau membayar dua kali lewat dua tautan.                         *)
(*                                                                         *)
(* Ada dua jenis penyedia. Yang bisa ditanyai (simulasi): pemberitahuannya *)
(* hanya pemicu. Yang tidak bisa ditanyai (SumoPod): pemberitahuannya      *)
(* bertanda tangan dan itulah satu-satunya sumber, jadi yang hilang harus  *)
(* dikirim ulang dari dasbornya. Yang palsu gugur di tanda tangannya.      *)
(*                                                                         *)
(* Nama status sama dengan packages/domain/src/lifecycle.ts. `shipped` di  *)
(* sini mewakili semua keadaan setelah barangnya keluar.                   *)
(***************************************************************************)
EXTENDS Naturals, TLC

CONSTANTS
  Orders, Units, None,
  MaxPay,          \* paling banyak berapa kali satu pesanan terbayar
  \* Saklar rancangan. Nilai yang benar ditulis di OrderPayment.cfg; berkas .cfg lain membaliknya satu per satu.
  Exclusion,       \* database menolak dua tahanan pada satu modem
  TrustWebhook,    \* isi pemberitahuan tanpa tanda tangan dipercaya begitu saja
  Workers,         \* ada pekerja yang menutup pesanan basi dan mencocokkan uang
  WatchExpired,    \* pencocokan juga memeriksa pesanan yang sudah kedaluwarsa atau batal
  AcceptLate,      \* uang yang telat dihidupkan lagi atau dikembalikan
  RefundOnce,      \* tombol "sudah ditransfer" hanya berlaku sekali
  CanAsk,          \* status pembayaran bisa ditanyakan ke penyedianya
  CanResend        \* pemberitahuan yang gagal sampai dikirim ulang

VARIABLES
  status,          \* status pesanan di database kita
  hold,            \* modem yang ditahan
  link,            \* tautan bayar di penyedianya masih bisa dibayar
  money,           \* berapa kali uangnya benar-benar masuk, menurut penyedianya
  seen,            \* berapa di antaranya yang sudah tercatat di kita
  hook,            \* pemberitahuan yang sedang di jalan
  due, sent,       \* pengembalian: masih harus ditransfer, sudah ditransfer
  wire, told       \* pemberitahuan bertanda tangan: sedang di jalan, sudah tersimpan di kita. Satu per pembayaran

vars == <<status, hold, link, money, seen, hook, due, sent, wire, told>>

Statuses == {"none", "awaiting_payment", "paid", "expired", "cancelled", "shipped"}
Keeps(o) == status[o] \in {"paid", "shipped"}

TypeOK ==
  /\ status \in [Orders -> Statuses]
  /\ hold \in [Orders -> Units \cup {None}]
  /\ link \in [Orders -> BOOLEAN]
  /\ money \in [Orders -> 0..MaxPay]
  /\ seen \in [Orders -> 0..MaxPay + 1]
  /\ hook \in SUBSET Orders
  /\ due \in [Orders -> 0..MaxPay + 1]
  /\ sent \in [Orders -> 0..MaxPay + 1]
  /\ wire \in [Orders -> 0..MaxPay]
  /\ told \in [Orders -> 0..MaxPay]

Init ==
  /\ status = [o \in Orders |-> "none"]
  /\ hold = [o \in Orders |-> None]
  /\ link = [o \in Orders |-> FALSE]
  /\ money = [o \in Orders |-> 0]
  /\ seen = [o \in Orders |-> 0]
  /\ hook = {}
  /\ due = [o \in Orders |-> 0]
  /\ sent = [o \in Orders |-> 0]
  /\ wire = [o \in Orders |-> 0]
  /\ told = [o \in Orders |-> 0]

Free == IF Exclusion THEN {u \in Units : \A o \in Orders : hold[o] # u} ELSE Units

-----------------------------------------------------------------------------
(* Pelanggan *)

Checkout(o) ==
  /\ status[o] = "none"
  /\ \E u \in Free : hold' = [hold EXCEPT ![o] = u]
  /\ status' = [status EXCEPT ![o] = "awaiting_payment"]
  /\ link' = [link EXCEPT ![o] = TRUE]
  /\ UNCHANGED <<wire, told, money, seen, hook, due, sent>>

Pay(o) ==
  /\ link[o] /\ money[o] < MaxPay
  /\ money' = [money EXCEPT ![o] = @ + 1]
  /\ IF CanAsk
     THEN hook' = hook \cup {o} /\ UNCHANGED wire
     ELSE wire' = [wire EXCEPT ![o] = @ + 1] /\ UNCHANGED hook
  /\ UNCHANGED <<told, status, hold, link, seen, due, sent>>

Cancel(o) ==
  /\ status[o] = "paid"
  /\ status' = [status EXCEPT ![o] = "cancelled"]
  /\ hold' = [hold EXCEPT ![o] = None]
  /\ link' = [link EXCEPT ![o] = FALSE]
  /\ due' = [due EXCEPT ![o] = @ + 1]
  /\ UNCHANGED <<wire, told, money, seen, hook, sent>>

-----------------------------------------------------------------------------
(* Mencatat satu pembayaran. Hanya di sini uang berubah menjadi status. *)

Record(o) ==
  /\ seen' = [seen EXCEPT ![o] = @ + 1]
  /\ \/ /\ status[o] = "awaiting_payment"
        /\ status' = [status EXCEPT ![o] = "paid"]
        /\ UNCHANGED <<hold, due>>
     \/ /\ status[o] = "expired" /\ AcceptLate /\ Free # {}
        /\ \E u \in Free : hold' = [hold EXCEPT ![o] = u]
        /\ status' = [status EXCEPT ![o] = "paid"]
        /\ UNCHANGED due
     \/ /\ \/ status[o] = "expired" /\ AcceptLate /\ Free = {}
           \/ status[o] \in {"paid", "shipped", "cancelled"}
        /\ due' = [due EXCEPT ![o] = @ + 1]
        /\ UNCHANGED <<status, hold>>

\* Yang kita ketahui: jawaban penyedianya, atau pemberitahuan bertanda tangan yang sudah tersimpan.
Known(o) == IF CanAsk THEN money[o] ELSE told[o]

Ask(o) == Known(o) > seen[o] /\ Record(o)

-----------------------------------------------------------------------------
(* Penyedia dan jaringan *)

Webhook(o) ==
  /\ o \in hook
  /\ IF TrustWebhook THEN seen[o] < MaxPay /\ Record(o) ELSE Ask(o)
  /\ UNCHANGED <<wire, told, link, money, hook, sent>>

LoseWebhook(o) == o \in hook /\ hook' = hook \ {o} /\ UNCHANGED <<wire, told, status, hold, link, money, seen, due, sent>>

ForgeWebhook(o) == CanAsk /\ status[o] # "none" /\ o \notin hook /\ hook' = hook \cup {o} /\ UNCHANGED <<wire, told, status, hold, link, money, seen, due, sent>>

\* Penyedia yang tidak bisa ditanyai. Kiriman ganda untuk pembayaran yang sama tidak mengubah apa pun, jadi tidak ditulis.
Deliver(o) ==
  /\ wire[o] > 0
  /\ wire' = [wire EXCEPT ![o] = @ - 1]
  /\ told' = [told EXCEPT ![o] = @ + 1]
  /\ UNCHANGED <<status, hold, link, money, seen, hook, due, sent>>

LoseSigned(o) == wire[o] > 0 /\ wire' = [wire EXCEPT ![o] = @ - 1] /\ UNCHANGED <<told, status, hold, link, money, seen, hook, due, sent>>

Resend(o) ==
  /\ ~CanAsk /\ CanResend
  /\ wire[o] + told[o] < money[o]
  /\ wire' = [wire EXCEPT ![o] = @ + 1]
  /\ UNCHANGED <<told, status, hold, link, money, seen, hook, due, sent>>

CloseLink(o) == link[o] /\ status[o] # "awaiting_payment" /\ link' = [link EXCEPT ![o] = FALSE] /\ UNCHANGED <<wire, told, status, hold, money, seen, hook, due, sent>>

-----------------------------------------------------------------------------
(* Pekerja dan staf *)

\* Tidak mensyaratkan "belum ada uang": uangnya bisa masuk tepat setelah kita bertanya.
Expire(o) ==
  /\ status[o] = "awaiting_payment"
  /\ status' = [status EXCEPT ![o] = "expired"]
  /\ hold' = [hold EXCEPT ![o] = None]
  /\ UNCHANGED <<wire, told, link, money, seen, hook, due, sent>>

Reconcile(o) ==
  /\ Workers
  /\ status[o] = "awaiting_payment" \/ WatchExpired
  /\ Ask(o)
  /\ UNCHANGED <<wire, told, link, money, hook, sent>>

Ship(o) == status[o] = "paid" /\ status' = [status EXCEPT ![o] = "shipped"] /\ UNCHANGED <<wire, told, hold, link, money, seen, hook, due, sent>>

SendRefund(o) ==
  /\ due[o] > 0 \/ (~RefundOnce /\ sent[o] > 0 /\ sent[o] <= MaxPay)
  /\ due' = [due EXCEPT ![o] = IF @ > 0 THEN @ - 1 ELSE 0]
  /\ sent' = [sent EXCEPT ![o] = @ + 1]
  /\ UNCHANGED <<wire, told, status, hold, link, money, seen, hook>>

-----------------------------------------------------------------------------
Next == \E o \in Orders :
  \/ Checkout(o) \/ Pay(o) \/ Cancel(o)
  \/ Webhook(o) \/ LoseWebhook(o) \/ ForgeWebhook(o) \/ CloseLink(o)
  \/ Deliver(o) \/ LoseSigned(o) \/ Resend(o)
  \/ Expire(o) \/ Reconcile(o) \/ Ship(o) \/ SendRefund(o)

\* Hanya pekerja dan staf yang dijamin bergerak. Pelanggan dan pemberitahuan tidak dijanjikan apa-apa.
Fairness == \A o \in Orders :
  /\ WF_vars(Workers /\ Expire(o))
  /\ WF_vars(Reconcile(o))
  /\ WF_vars(SendRefund(o))
  \* Kiriman yang terus diulang akhirnya ada yang sampai.
  /\ WF_vars(Resend(o))
  /\ SF_vars(Deliver(o))

Spec == Init /\ [][Next]_vars /\ Fairness

-----------------------------------------------------------------------------
(* Yang harus selalu benar *)

NoDoubleBooking == \A o, p \in Orders : o # p /\ hold[o] # None => hold[o] # hold[p]
PaidHoldsUnit == \A o \in Orders : Keeps(o) => hold[o] # None
ReleasedHoldsNone == \A o \in Orders : status[o] \in {"none", "expired", "cancelled"} => hold[o] = None
NoPaidWithoutMoney == \A o \in Orders : seen[o] <= money[o]
\* Setiap uang yang tercatat punya tepat satu nasib: menjadi pesanan, menunggu ditransfer balik, atau sudah ditransfer.
MoneyAccounted == \A o \in Orders : seen[o] = (IF Keeps(o) THEN 1 ELSE 0) + due[o] + sent[o]

(* Yang akhirnya harus terjadi *)

MoneyNeverLost == \A o \in Orders : (money[o] > seen[o]) ~> (money[o] = seen[o])
UnpaidLetsGo == \A o \in Orders : (status[o] = "awaiting_payment") ~> (status[o] # "awaiting_payment")
RefundArrives == \A o \in Orders : (due[o] > 0) ~> (due[o] = 0)

\* Pesanan dan modem bisa saling ditukar. Hanya untuk memeriksa invarian, tidak sah untuk sifat temporal.
Swap == Permutations(Orders) \cup Permutations(Units)
=============================================================================
