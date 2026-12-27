--------------------------- MODULE RentalDeposit ---------------------------
(***************************************************************************)
(* Sewa yang sudah lunas sampai modemnya kembali dan depositnya beres.     *)
(*                                                                         *)
(* Yang sengaja dibuat buruk: penyewa boleh telat, boleh tidak pernah      *)
(* mengembalikan, dan boleh mengaku sudah mengirim padahal belum; penyewa  *)
(* berikutnya sudah menunggu modem yang sama.                              *)
(*                                                                         *)
(* `with_customer` di sini mewakili preparing sampai with_customer:        *)
(* modemnya sudah keluar gudang untuk sewa ini.                            *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
  Rentals, Units, None, Home,
  First, Last,     \* hari pertama dan terakhir tiap sewa
  Exempt,          \* sewa tanpa deposit
  Booked,          \* modem yang dipesankan saat checkout
  Grace,           \* hari tenggang setelah hari terakhir
  LostAfter,       \* telat sekian hari dianggap hilang
  Deposit, FeePerDay, LastDay,
  \* Saklar rancangan
  CheckHome,       \* modem hanya boleh diserahkan kalau memang ada di gudang
  Reassign,        \* sewa berikutnya dipindah ke modem lain, atau dibatalkan dan uangnya kembali
  RejectProof,     \* staf bisa menolak resi yang barangnya tidak pernah datang
  FeeFromDates,    \* denda dihitung dari tanggal, bukan ditambah setiap kali pekerja berjalan
  PayOnce          \* deposit hanya bisa ditandai terkirim sekali

VARIABLES
  day, status, unit,
  at,              \* tempat modem sebenarnya: Home, atau sewa yang memegangnya
  proof,           \* hari bukti kembali; None selama belum ada
  rejected,        \* resinya pernah ditolak
  fee,             \* denda yang sudah tercatat
  deposit, payout, paid

vars == <<day, status, unit, at, proof, rejected, fee, deposit, payout, paid>>

Statuses == {"paid", "with_customer", "active", "return_due", "overdue", "return_in_transit",
             "received", "damaged_or_lost", "closed", "cancelled"}
Out == {"with_customer", "active", "return_due", "overdue", "return_in_transit"}
CanReturn == {"active", "return_due", "overdue"}
Deadline(r) == Last[r] + Grace

Min(a, b) == IF a < b THEN a ELSE b
Late(r, d) == IF d > Deadline(r) THEN d - Deadline(r) ELSE 0
FeeAt(r, d) == Late(r, d) * FeePerDay

TypeOK ==
  /\ day \in 0..LastDay
  /\ status \in [Rentals -> Statuses]
  /\ unit \in [Rentals -> Units]
  /\ at \in [Units -> Rentals \cup {Home}]
  /\ proof \in [Rentals -> 0..LastDay \cup {None}]
  /\ rejected \in [Rentals -> BOOLEAN]
  /\ fee \in [Rentals -> Nat]
  /\ deposit \in [Rentals -> {"none", "held", "refunding", "refunded", "forfeited"}]
  /\ payout \in [Rentals -> 0..Deposit]
  /\ paid \in [Rentals -> 0..2]

Init ==
  /\ day = 0
  /\ status = [r \in Rentals |-> "paid"]
  /\ unit = Booked
  /\ at = [u \in Units |-> Home]
  /\ proof = [r \in Rentals |-> None]
  /\ rejected = [r \in Rentals |-> FALSE]
  /\ fee = [r \in Rentals |-> 0]
  /\ deposit = [r \in Rentals |-> IF r \in Exempt THEN "none" ELSE "held"]
  /\ payout = [r \in Rentals |-> 0]
  /\ paid = [r \in Rentals |-> 0]

\* Jadwal di atas kertas tidak bertabrakan: ini yang dijaga exclusion constraint.
Overlap(a, b) == First[a] <= Deadline(b) /\ First[b] <= Deadline(a)
FreeFor(u, r) == at[u] = Home /\ \A o \in Rentals \ {r} : unit[o] = u /\ status[o] = "paid" => ~Overlap(r, o)

-----------------------------------------------------------------------------
(* Penyerahan *)

Handover(r) ==
  /\ status[r] = "paid" /\ day + 1 >= First[r]
  /\ CheckHome => at[unit[r]] = Home
  /\ status' = [status EXCEPT ![r] = "with_customer"]
  /\ at' = [at EXCEPT ![unit[r]] = r]
  /\ UNCHANGED <<day, unit, proof, rejected, fee, deposit, payout, paid>>

MoveUnit(r) ==
  /\ Reassign /\ status[r] = "paid" /\ day + 1 >= First[r] /\ at[unit[r]] # Home
  /\ \E u \in Units : FreeFor(u, r) /\ unit' = [unit EXCEPT ![r] = u]
  /\ UNCHANGED <<day, status, at, proof, rejected, fee, deposit, payout, paid>>

\* Sudah harinya, dan tidak ada satu pun modem di gudang untuknya.
GiveUp(r) ==
  /\ Reassign /\ status[r] = "paid" /\ day >= First[r]
  /\ at[unit[r]] # Home /\ \A u \in Units : ~FreeFor(u, r)
  /\ status' = [status EXCEPT ![r] = "cancelled"]
  /\ deposit' = [deposit EXCEPT ![r] = IF @ = "held" THEN "refunding" ELSE @]
  /\ payout' = [payout EXCEPT ![r] = IF deposit[r] = "held" THEN Deposit ELSE 0]
  /\ UNCHANGED <<day, unit, at, proof, rejected, fee, paid>>

-----------------------------------------------------------------------------
(* Pekerja harian. Selalu dihitung dari tanggal, jadi malam yang terlewat terkejar sendiri. *)

NextByDate(r) ==
  CASE status[r] = "with_customer" /\ day >= First[r] -> "active"
    [] status[r] = "active" /\ day > Last[r] -> "return_due"
    [] status[r] = "return_due" /\ day > Deadline(r) -> "overdue"
    [] status[r] = "overdue" /\ day > Deadline(r) + LostAfter -> "damaged_or_lost"
    [] OTHER -> status[r]

Nightly(r) ==
  /\ NextByDate(r) # status[r]
  /\ status' = [status EXCEPT ![r] = NextByDate(r)]
  /\ deposit' = [deposit EXCEPT ![r] = IF NextByDate(r) = "damaged_or_lost" /\ @ = "held" THEN "forfeited" ELSE @]
  /\ UNCHANGED <<day, unit, at, proof, rejected, fee, payout, paid>>

\* Cara lama: denda bertambah setiap kali tugasnya dijalankan. Tugas yang diulang menambah denda dua kali.
AddFee(r) ==
  /\ ~FeeFromDates /\ status[r] = "overdue" /\ fee[r] <= (LostAfter + 1) * FeePerDay
  /\ fee' = [fee EXCEPT ![r] = @ + FeePerDay]
  /\ UNCHANGED <<day, status, unit, at, proof, rejected, deposit, payout, paid>>

-----------------------------------------------------------------------------
(* Pengembalian *)

FeeNow(r, d) == IF FeeFromDates THEN FeeAt(r, d) ELSE fee[r]

SubmitProof(r) ==
  /\ status[r] \in CanReturn /\ day >= First[r]
  /\ status' = [status EXCEPT ![r] = "return_in_transit"]
  /\ proof' = [proof EXCEPT ![r] = day]
  /\ fee' = [fee EXCEPT ![r] = FeeNow(r, day)]
  /\ UNCHANGED <<day, unit, at, rejected, deposit, payout, paid>>

\* Diserahkan langsung di booth atau kantor.
ReturnInPerson(r) ==
  /\ status[r] \in CanReturn /\ day >= First[r]
  /\ status' = [status EXCEPT ![r] = "received"]
  /\ proof' = [proof EXCEPT ![r] = day]
  /\ fee' = [fee EXCEPT ![r] = FeeNow(r, day)]
  /\ at' = [at EXCEPT ![unit[r]] = Home]
  /\ UNCHANGED <<day, unit, rejected, deposit, payout, paid>>

Arrive(r) ==
  /\ status[r] = "return_in_transit"
  /\ status' = [status EXCEPT ![r] = "received"]
  /\ at' = [at EXCEPT ![unit[r]] = Home]
  /\ UNCHANGED <<day, unit, proof, rejected, fee, deposit, payout, paid>>

\* Resinya palsu atau paketnya hilang: hitungannya kembali ke tanggal semula.
Reject(r) ==
  /\ RejectProof /\ status[r] = "return_in_transit" /\ ~rejected[r]
  /\ status' = [status EXCEPT ![r] = "overdue"]
  /\ proof' = [proof EXCEPT ![r] = None]
  /\ rejected' = [rejected EXCEPT ![r] = TRUE]
  /\ fee' = [fee EXCEPT ![r] = 0]
  /\ UNCHANGED <<day, unit, at, deposit, payout, paid>>

-----------------------------------------------------------------------------
(* Pemeriksaan dan deposit *)

Settle(r, good) ==
  /\ status[r] = "received"
  /\ status' = [status EXCEPT ![r] = IF good THEN "closed" ELSE "damaged_or_lost"]
  /\ LET back == IF good THEN Deposit - Min(Deposit, fee[r]) ELSE 0 IN
     /\ deposit' = [deposit EXCEPT ![r] = IF @ # "held" THEN @ ELSE IF back > 0 THEN "refunding" ELSE "forfeited"]
     /\ payout' = [payout EXCEPT ![r] = IF deposit[r] = "held" THEN back ELSE 0]
  /\ UNCHANGED <<day, unit, at, proof, rejected, fee, paid>>

CloseClaim(r) ==
  /\ status[r] = "damaged_or_lost"
  /\ status' = [status EXCEPT ![r] = "closed"]
  /\ UNCHANGED <<day, unit, at, proof, rejected, fee, deposit, payout, paid>>

SendDeposit(r) ==
  /\ deposit[r] = "refunding" \/ (~PayOnce /\ deposit[r] = "refunded" /\ paid[r] < 2)
  /\ deposit' = [deposit EXCEPT ![r] = "refunded"]
  /\ paid' = [paid EXCEPT ![r] = @ + 1]
  /\ UNCHANGED <<day, status, unit, at, proof, rejected, fee, payout>>

-----------------------------------------------------------------------------
\* Hari baru dimulai setelah semua yang berangkat hari ini diurus dan pekerja malam selesai.
Tomorrow ==
  /\ day < LastDay
  /\ \A r \in Rentals : (status[r] = "paid" => day < First[r]) /\ NextByDate(r) = status[r]
  /\ day' = day + 1
  /\ UNCHANGED <<status, unit, at, proof, rejected, fee, deposit, payout, paid>>

Next ==
  \/ Tomorrow
  \/ \E r \in Rentals :
       \/ Handover(r) \/ MoveUnit(r) \/ GiveUp(r) \/ Nightly(r) \/ AddFee(r)
       \/ SubmitProof(r) \/ ReturnInPerson(r) \/ Arrive(r) \/ Reject(r)
       \/ \E good \in BOOLEAN : Settle(r, good)
       \/ CloseClaim(r) \/ SendDeposit(r)

\* Penyewa tidak dijamin mengembalikan apa pun, dan paket tidak dijamin sampai. Yang dijamin hanya waktu, pekerja, dan staf.
Fairness ==
  /\ WF_vars(Tomorrow)
  /\ \A r \in Rentals :
       /\ WF_vars(Handover(r)) /\ WF_vars(MoveUnit(r)) /\ WF_vars(GiveUp(r)) /\ WF_vars(Nightly(r))
       /\ WF_vars(Reject(r))
       /\ WF_vars(rejected[r] /\ Arrive(r))
       /\ WF_vars(\E good \in BOOLEAN : Settle(r, good))
       /\ WF_vars(CloseClaim(r)) /\ WF_vars(SendDeposit(r))

Spec == Init /\ [][Next]_vars /\ Fairness

-----------------------------------------------------------------------------
(* Yang harus selalu benar *)

\* Yang tercatat memegang modem memang memegangnya. Dua penyewa tidak bisa memegang modem yang sama.
OneModemOneRenter == \A r \in Rentals : status[r] \in Out => at[unit[r]] = r
ExemptHasNoDeposit == \A r \in Exempt : deposit[r] = "none" /\ paid[r] = 0
DepositPaidOnce == \A r \in Rentals : paid[r] <= 1
FeeMatchesDates == \A r \in Rentals : proof[r] # None => fee[r] = FeeAt(r, proof[r])
FullOnlyIfOnTime == \A r \in Rentals : payout[r] = Deposit /\ proof[r] # None => proof[r] <= Deadline(r)

(* Yang akhirnya harus terjadi *)

NobodyStranded == \A r \in Rentals : (status[r] = "paid") ~> (status[r] # "paid")
EveryRentalCloses == \A r \in Rentals : (status[r] \in Out) ~> (status[r] = "closed")
DepositSettles == \A r \in Rentals : (deposit[r] = "held") ~> (deposit[r] \in {"refunded", "forfeited"})
=============================================================================
