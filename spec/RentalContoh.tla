---------------------------- MODULE RentalContoh ----------------------------
(* r1 dan r2 memakai m1 berurutan. r3, kalau ikut, memakai m2 bersamaan dengan r2. *)
EXTENDS RentalDeposit
CONSTANTS r1, r2, r3, m1, m2
ContohFirst == [r \in Rentals |-> IF r = r1 THEN 1 ELSE 4]
ContohLast == [r \in Rentals |-> IF r = r1 THEN 2 ELSE 5]
ContohBooked == [r \in Rentals |-> IF r = r3 THEN m2 ELSE m1]
=============================================================================
