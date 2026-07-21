# TimeTrack

Aplikace pro měření pracovní doby s workflow schvalování.

## Tech Stack

- Next.js 15 (App Router)
- Supabase (Auth + PostgreSQL)
- Tailwind CSS 4
- shadcn/ui
- Recharts
- Vercel

## Spuštění lokálně

1. `npm install`
2. Vytvoř `.env.local` podle `.env.example`
3. Vytvoř Supabase projekt na supabase.com
4. Spusť SQL migrace z `supabase/migrations/001_initial_schema.sql` v Supabase SQL Editoru
5. `npm run dev`

## Propojení zadavatele a vykonavatele

### Varianta A – automaticky (seed)
Spusť `supabase/seed_demo_users.sql` – vytvoří oba účty, projekt i propojení najednou.

### Varianta B – přes aplikaci
1. Přihlas se jako **zadavatel** (`client@timetrack.cz`)
2. Jdi do **Nastavení** → **Vytvořit projekt**
3. V sekci **Členové projektu** přidej email vykonavatele: `worker@timetrack.cz`
4. Vykonavatel se pak může přihlásit a používat Timer

> Spusť také migraci `supabase/migrations/002_create_project_function.sql` v Supabase SQL Editoru.

## Demo přihlašovací údaje

Po spuštění `supabase/seed_demo_users.sql` v Supabase SQL Editoru:

| Role | Email | Heslo |
|------|-------|-------|
| Vykonavatel | `worker@timetrack.cz` | `Worker123!` |
| Zadavatel | `client@timetrack.cz` | `Client123!` |

## Nastavení po prvním spuštění

1. Spusť SQL migraci `supabase/migrations/001_initial_schema.sql`
2. Spusť seed `supabase/seed_demo_users.sql` (vytvoří demo účty + projekt)
3. Přihlas se na `/login`

## Deploy na Vercel

1. Push na GitHub
2. Propoj repo ve Vercel
3. Nastav environment variables
4. Deploy
