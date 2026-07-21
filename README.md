# TimeTrack

Aplikace pro měření pracovní doby s workflow schvalování (vykonavatel ↔ zadavatel).

## Tech Stack

- Next.js 15 (App Router)
- Supabase (Auth + PostgreSQL)
- Tailwind CSS 4
- shadcn/ui
- Recharts
- Vercel

## Co umí

**Vykonavatel:** zahájit / pauza / ukončit, auto-pauza při neaktivitě, poznámka k session, přehled den/týden/měsíc, výdělek dle sazby.

**Zadavatel:** vytvořit projekt, nastavit sazbu, přidat vykonavatele emailem, schválit / upravit / zamítnout session s odůvodněním, měsíční náklady a reporty (CSV).

## Supabase – povinné SQL (v tomto pořadí)

V Supabase → SQL Editor spusť:

1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_create_project_function.sql`
3. `supabase/migrations/003_rls_and_helpers.sql` ← důležité pro přidání členů a Nastavení
4. `supabase/migrations/004_project_change_requests.sql` ← schválení změn projektu vykonavatelem
5. `supabase/migrations/005_auto_approve_after_48h.sql` ← auto-schválení po 48h bez reakce
6. `supabase/seed_demo_users_only.sql` (jen účty) **nebo** `seed_demo_users.sql` (účty + projekt)

### Auto-schválení po 48 hodinách

- **Session** ve stavu „čeká na schválení“ → po 48h od ukončení se schválí celá (pokud zadavatel nereaguje)
- **Změna projektu** (sazba atd.) → po 48h od návrhu se schválí (pokud vykonavatel nereaguje)

Běží přes Vercel Cron každou hodinu (`/api/cron/auto-approve`) a také při otevření Přehledu / Ke schválení / Nastavení.

## Demo přihlášení

| Role | Email | Heslo |
|------|-------|-------|
| Vykonavatel | `worker@timetrack.cz` | `Worker123!` |
| Zadavatel | `client@timetrack.cz` | `Client123!` |

## Propojení přes aplikaci (Varianta B)

1. Spusť migrace 001 → 002 → 003 a `seed_demo_users_only.sql`
2. Na Vercelu nastav `NEXT_PUBLIC_SUPABASE_URL` a `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. Přihlas se jako **zadavatel** → **Nastavení** → **Vytvořit projekt**
4. Přidej člena: `worker@timetrack.cz` (role Vykonavatel)
5. Přihlas se jako **vykonavatel** → **Timer**

## Deploy na Vercel

1. Push na GitHub
2. Propoj repo ve Vercel
3. Environment variables (Supabase URL + anon key)
4. Deploy

Po změně migrací v Supabase vždy spusť nové SQL soubory ručně (Vercel je nespouští automaticky).
