import { Atom } from "effect/reactivity"
import { type Trip, bookingOf, readTrip, tripQuery } from "@/features/booking/state"

const STORE = "reroute.keranjang"
const LIMIT = 10

export const cartAtom = Atom.keepAlive(Atom.make<ReadonlyArray<Trip>>([]))

export const cartOpenAtom = Atom.keepAlive(Atom.make(false))

export const cartKey = (trip: Trip) => [trip.destination, trip.planId, trip.start, trip.end].join("|")

const save = (trips: ReadonlyArray<Trip>): ReadonlyArray<Trip> => {
  try {
    localStorage.setItem(STORE, JSON.stringify(trips.map(tripQuery)))
  } catch {
  }
  return trips
}

export function loadCart(): ReadonlyArray<Trip> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORE) ?? "[]")
    if (!Array.isArray(stored)) return []
    return stored
      .filter((query): query is string => typeof query === "string")
      .map((query) => readTrip(Object.fromEntries(new URLSearchParams(query))))
      .filter((trip) => bookingOf(trip).selection !== undefined)
      .slice(0, LIMIT)
  } catch {
    return []
  }
}

export const addToCart = (cart: ReadonlyArray<Trip>, trip: Trip) => save([trip, ...cart.filter((other) => cartKey(other) !== cartKey(trip))].slice(0, LIMIT))

export const removeFromCart = (cart: ReadonlyArray<Trip>, trip: Trip) => save(cart.filter((other) => cartKey(other) !== cartKey(trip)))

export const isStore = (key: string | null) => key === STORE
