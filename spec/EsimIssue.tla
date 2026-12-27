----------------------------- MODULE EsimIssue -----------------------------
(***************************************************************************)
(* eSIM yang sudah lunas sampai semua QR-nya terkirim, atau uangnya        *)
(* kembali. Satu pesanan bisa untuk beberapa HP, dan setiap HP punya       *)
(* profil sendiri.                                                         *)
(*                                                                         *)
(* Yang sengaja dibuat buruk: penyedia bisa menolak sebagian, dan          *)
(* jawabannya bisa hilang padahal profilnya sudah terlanjur dibuat dan     *)
(* ditagih ke kita.                                                        *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
  Phones,          \* HP yang dibelikan eSIM dalam satu pesanan
  MaxTries,
  AskFirst,        \* sebelum mencoba lagi, tanyakan dulu apakah HP ini sudah punya profil
  RevokeFirst,     \* semua profil yang terlanjur dibuat dinonaktifkan sebelum uangnya dikembalikan
  WaitForAll       \* pesanan baru dianggap terbit setelah semua QR-nya ada

VARIABLES status, tries, made, live, qr, due, sent

vars == <<status, tries, made, live, qr, due, sent>>

TypeOK ==
  /\ status \in {"paid", "issued", "issue_failed", "cancelled"}
  /\ tries \in 0..MaxTries
  /\ made \in [Phones -> 0..(MaxTries + 2)]   \* berapa profil yang pernah dibuat penyedia untuk tiap HP
  /\ live \subseteq Phones                    \* HP yang profilnya masih bisa dipakai
  /\ qr \subseteq Phones                      \* HP yang QR-nya sudah dikirim ke pembeli
  /\ due \in BOOLEAN /\ sent \in BOOLEAN

Init == status = "paid" /\ tries = 0 /\ made = [p \in Phones |-> 0] /\ live = {} /\ qr = {} /\ due = FALSE /\ sent = FALSE

Buy(phones) == [p \in Phones |-> IF p \in phones /\ ~(AskFirst /\ p \in live) THEN made[p] + 1 ELSE made[p]]
Enough(known) == IF WaitForAll THEN known = Phones ELSE known # {}

\* Sekali mencoba: penyedia melayani HP di `served`, tetapi jawabannya hanya sampai untuk yang di `known`.
Attempt ==
  /\ status = "paid" /\ tries < MaxTries
  /\ \E served \in SUBSET Phones : \E known \in SUBSET served :
       /\ made' = Buy(served) /\ live' = live \cup served
       /\ IF Enough(known)
            THEN status' = "issued" /\ qr' = known /\ tries' = tries
            ELSE status' = status /\ qr' = qr /\ tries' = tries + 1
  /\ UNCHANGED <<due, sent>>

Fail == status = "paid" /\ tries = MaxTries /\ status' = "issue_failed" /\ UNCHANGED <<tries, made, live, qr, due, sent>>

StaffIssue ==
  /\ status = "issue_failed"
  /\ made' = Buy(Phones) /\ live' = Phones
  /\ status' = "issued" /\ qr' = Phones
  /\ UNCHANGED <<tries, due, sent>>

StaffCancel ==
  /\ status = "issue_failed"
  /\ status' = "cancelled" /\ due' = TRUE
  /\ live' = IF RevokeFirst THEN {} ELSE live
  /\ UNCHANGED <<tries, made, qr, sent>>

SendRefund == due /\ due' = FALSE /\ sent' = TRUE /\ UNCHANGED <<status, tries, made, live, qr>>

Next == Attempt \/ Fail \/ StaffIssue \/ StaffCancel \/ SendRefund
Spec == Init /\ [][Next]_vars /\ WF_vars(Attempt) /\ WF_vars(Fail) /\ WF_vars(StaffIssue \/ StaffCancel) /\ WF_vars(SendRefund)

OneProfile == \A p \in Phones : made[p] <= 1
\* Yang membayar untuk dua HP mendapat dua QR, atau belum dikabari sama sekali.
EveryPhone == qr = IF status = "issued" THEN Phones ELSE {}
\* Yang uangnya dikembalikan tidak memegang eSIM yang masih hidup.
NoFreeEsim == due \/ sent => live = {}
QrOrMoney == (status = "paid") ~> (qr = Phones \/ sent)
=============================================================================
