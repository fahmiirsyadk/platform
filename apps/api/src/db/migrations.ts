import { seed, withEnglish } from "@rent/catalog/seed"
import { catalogEntries, catalogId } from "@rent/domain"
import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export const migrations = {
  "0001_awal": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`create extension if not exists btree_gist`

    yield* sql`create table units (
      id text primary key,
      tier text not null check (tier in ('savvy', 'plus', 'ultra')),
      state text not null default 'home' check (state in ('home', 'out', 'repair', 'lost'))
    )`
    yield* sql`insert into units (id, tier)
      select upper(left(tier, 1)) || '-' || lpad(n::text, 3, '0'), tier
      from (values ('savvy', 12), ('plus', 12), ('ultra', 4)) as fleet (tier, total), generate_series(1, total) as n`

    yield* sql`create table orders (
      code text primary key,
      idempotency_key text not null unique,
      kind text not null check (kind in ('wifi', 'esim', 'sim')),
      status text not null,
      email text not null,
      whatsapp text not null,
      start_date date,
      end_date date,
      detail jsonb not null,
      payment_method text not null,
      total int not null check (total >= 0),
      refund_account jsonb,
      shipment text,
      return_receipt text,
      return_date date,
      created_at timestamptz not null,
      pay_before timestamptz not null
    )`
    yield* sql`create index orders_status on orders (status)`
    yield* sql`create index orders_email on orders (email)`
    yield* sql`create index orders_whatsapp on orders (whatsapp)`

    yield* sql`create table order_events (
      id bigint generated always as identity primary key,
      order_code text not null references orders,
      status text not null,
      at timestamptz not null,
      by text not null,
      note text
    )`
    yield* sql`create index order_events_order on order_events (order_code, id)`

    yield* sql`create table reservations (
      id bigint generated always as identity primary key,
      order_code text not null references orders,
      unit_id text not null references units,
      period daterange not null,
      handed_at timestamptz,
      released_at timestamptz,
      exclude using gist (unit_id with =, period with &&) where (released_at is null)
    )`
    yield* sql`create index reservations_order on reservations (order_code)`

    yield* sql`create table payments (
      id uuid primary key,
      order_code text not null references orders,
      transaction_id text unique,
      link text,
      amount int not null check (amount >= 0),
      method text,
      created_at timestamptz not null,
      closed_at timestamptz,
      asked_at timestamptz,
      recorded_at timestamptz
    )`
    yield* sql`create index payments_order on payments (order_code)`

    yield* sql`create table webhook_calls (
      id bigint generated always as identity primary key,
      source text not null,
      transaction_id text,
      body jsonb not null,
      received_at timestamptz not null
    )`

    yield* sql`create table deposits (
      order_code text primary key references orders,
      state text not null check (state in ('held', 'refunding', 'refunded', 'forfeited')),
      amount int not null check (amount > 0),
      fee int not null default 0 check (fee >= 0),
      charge int not null default 0 check (charge >= 0)
    )`

    yield* sql`create table refunds (
      id uuid primary key,
      order_code text not null references orders,
      cause text not null,
      payment_id uuid references payments,
      amount int not null check (amount > 0),
      created_at timestamptz not null,
      sent_at timestamptz,
      sent_by text,
      proof text,
      unique nulls not distinct (order_code, cause, payment_id)
    )`

    yield* sql`create table invoice_numbers (period text primary key, last int not null)`
    yield* sql`create table invoices (
      number text primary key,
      order_code text not null unique references orders,
      issued_at timestamptz not null,
      body jsonb not null
    )`
    yield* sql`create table credit_notes (
      number text primary key,
      invoice_number text not null references invoices,
      cause text not null,
      amount int not null check (amount > 0),
      issued_at timestamptz not null,
      unique (invoice_number, cause)
    )`

    yield* sql`create table esim_profiles (
      order_code text primary key references orders,
      state text not null check (state in ('requested', 'ready', 'revoked')),
      qr text,
      attempts int not null default 0,
      updated_at timestamptz not null
    )`

    yield* sql`create table messages (
      id uuid primary key,
      order_code text references orders,
      template text not null,
      channel text not null check (channel in ('email', 'whatsapp')),
      dedupe_key text not null,
      state text not null default 'queued' check (state in ('queued', 'sending', 'sent', 'skipped', 'failed')),
      send_after timestamptz not null,
      attempts int not null default 0,
      claimed_at timestamptz,
      done_at timestamptz,
      unique (template, channel, dedupe_key)
    )`
    yield* sql`create index messages_waiting on messages (send_after) where state in ('queued', 'sending')`

    yield* sql`create table sign_in_codes (
      contact text primary key,
      channel text not null,
      code_hash text not null,
      sent_at timestamptz not null,
      tries_left int not null,
      day date not null,
      sent_today int not null
    )`
    yield* sql`create table sessions (
      token_hash text primary key,
      contact text not null,
      channel text not null,
      expires_at timestamptz not null
    )`

    yield* sql`create table staff (
      contact text primary key,
      name text not null,
      role text not null check (role in ('admin', 'operations', 'finance', 'content'))
    )`
    yield* sql`create table audit_log (
      id bigint generated always as identity primary key,
      staff text not null,
      action text not null,
      target text not null,
      detail jsonb,
      at timestamptz not null
    )`
  }),

  "0002_katalog": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`create table catalog_items (
      kind text not null,
      id text not null,
      position int not null,
      active boolean not null default true,
      body jsonb not null,
      updated_at timestamptz not null default now(),
      updated_by text not null default 'awal',
      primary key (kind, id)
    )`
    yield* sql`create table catalog_version (single boolean primary key default true check (single), version int not null)`
    yield* sql`insert into catalog_version (version) values (1)`
    const rows = catalogEntries(seed).map(({ item, active, position }) => ({ kind: item.kind, id: catalogId(item), active, position, body: item.body }))
    yield* sql`insert into catalog_items (kind, id, position, active, body)
      select kind, id, position, active, body
      from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as t (kind text, id text, position int, active boolean, body jsonb)`
  }),

  "0003_akun": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`create table accounts (
      contact text primary key,
      name text not null,
      email text not null,
      whatsapp text not null,
      created_at timestamptz not null,
      updated_at timestamptz not null
    )`
  }),

  "0004_bantuan": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`create table support_threads (
      order_code text primary key references orders (code),
      state text not null check (state in ('waiting', 'answered', 'closed')),
      since timestamptz not null
    )`
    yield* sql`create index support_waiting on support_threads (since) where state = 'waiting'`
    yield* sql`create table support_notes (
      seq bigint generated always as identity primary key,
      id uuid not null unique,
      order_code text not null references support_threads (order_code),
      topic text,
      staff text,
      text text not null,
      at timestamptz not null
    )`
    yield* sql`create index support_notes_order on support_notes (order_code, seq)`
    yield* sql`alter table messages add column quote text`
  }),

  "0005_kode_bayar": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`alter table payments add column code text`
    yield* sql`update payments set code = 'SIMULASI' where transaction_id like 'simulasi-%'`
    yield* sql`create index webhook_calls_transaction on webhook_calls (source, transaction_id)`
  }),

  "0006_acara_dan_gambar": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`create table media (
      id text primary key,
      size int not null,
      bytes bytea not null,
      created_at timestamptz not null,
      created_by text not null
    )`
    yield* sql`alter table catalog_version add column day date`
    const rows = catalogEntries(seed)
      .filter(({ item }) => item.kind === "product" || item.kind === "campaign" || (item.kind === "coupon" && item.body.campaign !== undefined))
      .map(({ item, active, position }) => ({ kind: item.kind, id: catalogId(item), active, position, body: item.body }))
    yield* sql`insert into catalog_items (kind, id, position, active, body)
      select kind, id, position, active, body
      from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as t (kind text, id text, position int, active boolean, body jsonb)
      on conflict do nothing`
    yield* sql`update catalog_version set version = version + 1`
  }),

  "0007_esim_per_orang": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`alter table esim_profiles add column qrs jsonb not null default '[]'`
    yield* sql`update esim_profiles set qrs = jsonb_build_array(qr) where qr is not null`
    yield* sql`alter table esim_profiles drop column qr`
  }),

  "0008_bahasa_inggris": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    const fresh = new Map(catalogEntries(seed).map(({ item }) => [`${item.kind}/${catalogId(item)}`, item.body]))
    const kept = yield* sql<{ readonly kind: string; readonly id: string; readonly body: Readonly<Record<string, unknown>> }>`select kind, id, body from catalog_items where kind not in ('plan', 'coupon')`
    const rows = kept.flatMap(({ kind, id, body }) => {
      const known = fresh.get(`${kind}/${id}`)
      return known ? [{ kind, id, body: withEnglish(body, { ...known }) }] : []
    })
    yield* sql`update catalog_items c set body = t.body
      from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as t (kind text, id text, body jsonb)
      where c.kind = t.kind and c.id = t.id`
    yield* sql`update catalog_version set version = version + 1`
  }),

  "0009_nama_booth": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`update catalog_items
      set body = jsonb_set(jsonb_set(body, '{place}', '"Booth Reroute"'), '{en,place}', '"Reroute booth"')
      where kind = 'booth' and body ->> 'place' like 'Booth @%'`
    yield* sql`update catalog_version set version = version + 1`
  }),
}
