------------------------------ MODULE Messages ------------------------------
(***************************************************************************)
(* Pesan ke pelanggan: dicatat bersama perubahan statusnya, dikirim lewat  *)
(* n8n, lalu dilaporkan terkirim.                                          *)
(*                                                                         *)
(* Yang sengaja dibuat buruk: transaksi bisa dibatalkan, n8n bisa mati di  *)
(* tengah pengiriman, dan pengingat bisa kehilangan gunanya sementara n8n  *)
(* mati. Setelah MaxTries percobaan pesannya menjadi "failed" dan menunggu   *)
(* staf menekan Kirim ulang.                                               *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
  Events, Reminders,   \* Reminders: pesan yang hanya berguna selama keadaannya belum berubah
  MaxCrash, MaxTries,
  SameTransaction,     \* pesan ditulis di transaksi yang sama dengan statusnya
  Retry,               \* pesan yang tidak dilaporkan terkirim dicoba lagi
  CheckStillTrue,      \* pengingat diperiksa lagi tepat sebelum dikirim
  ResendOnlyFailed     \* hanya pesan yang gagal yang bisa dikirim ulang

VARIABLES
  change,          \* "open" sedang berjalan, "saved", "undone"
  message,         \* "none", "queued", "sending", "delivered", "sent", "skipped", "failed"
  tries,           \* percobaan sejak pesannya ditulis atau dikirim ulang staf
  inbox,           \* berapa kali pelanggan menerimanya
  useful,          \* masih ada gunanya
  staleAt,         \* pengingat yang dikirim setelah tidak berguna
  crashes

vars == <<change, message, tries, inbox, useful, staleAt, crashes>>

TypeOK ==
  /\ change \in [Events -> {"open", "saved", "undone"}]
  /\ message \in [Events -> {"none", "queued", "sending", "delivered", "sent", "skipped", "failed"}]
  /\ tries \in [Events -> 0..MaxTries]
  /\ inbox \in [Events -> 0..MaxCrash + 1]
  /\ useful \in [Events -> BOOLEAN]
  /\ staleAt \in SUBSET Events
  /\ crashes \in 0..MaxCrash

Init ==
  /\ change = [e \in Events |-> "open"] /\ message = [e \in Events |-> "none"]
  /\ tries = [e \in Events |-> 0] /\ inbox = [e \in Events |-> 0] /\ useful = [e \in Events |-> TRUE]
  /\ staleAt = {} /\ crashes = 0

Set(f, e, v) == [f EXCEPT ![e] = v]

Save(e) == change[e] = "open" /\ change' = Set(change, e, "saved") /\ message' = Set(message, e, IF message[e] = "none" THEN "queued" ELSE message[e]) /\ UNCHANGED <<tries, inbox, useful, staleAt, crashes>>
Undo(e) == change[e] = "open" /\ change' = Set(change, e, "undone") /\ UNCHANGED <<message, tries, inbox, useful, staleAt, crashes>>

\* Cara yang salah: memanggil n8n di tengah transaksi.
SendEarly(e) == ~SameTransaction /\ change[e] = "open" /\ message[e] = "none" /\ message' = Set(message, e, "queued") /\ UNCHANGED <<change, tries, inbox, useful, staleAt, crashes>>

\* Misalnya: modemnya sudah dikembalikan, jadi "besok waktunya kembali" tidak perlu lagi.
Outdate(e) == e \in Reminders /\ useful[e] /\ useful' = Set(useful, e, FALSE) /\ UNCHANGED <<change, message, tries, inbox, staleAt, crashes>>

Dispatch(e) ==
  /\ message[e] = "queued"
  /\ message' = Set(message, e, IF CheckStillTrue /\ ~useful[e] THEN "skipped" ELSE "sending")
  /\ tries' = Set(tries, e, tries[e] + 1)
  /\ staleAt' = IF ~CheckStillTrue /\ ~useful[e] THEN staleAt \cup {e} ELSE staleAt
  /\ UNCHANGED <<change, inbox, useful, crashes>>

Deliver(e) == message[e] = "sending" /\ message' = Set(message, e, "delivered") /\ inbox' = Set(inbox, e, inbox[e] + 1) /\ UNCHANGED <<change, tries, useful, staleAt, crashes>>
Report(e) == message[e] = "delivered" /\ message' = Set(message, e, "sent") /\ UNCHANGED <<change, tries, inbox, useful, staleAt, crashes>>

\* n8n mati sebelum melapor: kita tidak tahu apakah pesannya sudah sampai.
Crash(e) ==
  /\ message[e] \in {"sending", "delivered"} /\ crashes < MaxCrash
  /\ crashes' = crashes + 1
  /\ message' = Set(message, e, IF ~Retry THEN "sent" ELSE IF tries[e] >= MaxTries THEN "failed" ELSE "queued")
  /\ UNCHANGED <<change, tries, inbox, useful, staleAt>>

\* Staf menekan Kirim ulang. Tidak ada yang menjamin ini terjadi, jadi tidak diberi WF.
Resend(e) ==
  /\ message[e] \in (IF ResendOnlyFailed THEN {"failed"} ELSE {"failed", "delivered", "sent"})
  /\ message' = Set(message, e, "queued") /\ tries' = Set(tries, e, 0)
  /\ UNCHANGED <<change, inbox, useful, staleAt, crashes>>

Next == \E e \in Events : Save(e) \/ Undo(e) \/ SendEarly(e) \/ Outdate(e) \/ Dispatch(e) \/ Deliver(e) \/ Report(e) \/ Crash(e) \/ Resend(e)
Spec == Init /\ [][Next]_vars /\ \A e \in Events : WF_vars(Dispatch(e)) /\ WF_vars(Deliver(e)) /\ WF_vars(Report(e))

OnlyWhatHappened == \A e \in Events : inbox[e] > 0 => change[e] = "saved"
\* Janji yang jujur: dobel hanya mungkin kalau n8n mati tepat setelah mengirim.
DoubleOnlyAfterCrash == \A e \in Events : inbox[e] <= 1 + crashes
NoStaleReminder == staleAt = {}
\* Tidak ada pesan yang hilang diam-diam: sampai, dilewati karena basi, atau tampil gagal di layar admin.
EveryMessageArrives == \A e \in Events : (change[e] = "saved") ~> (inbox[e] > 0 \/ message[e] \in {"skipped", "failed"})
=============================================================================
