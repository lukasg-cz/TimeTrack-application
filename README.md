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

## Nastavení po prvním spuštění

1. Zaregistruj dva uživatele (worker + client)
2. V Supabase SQL Editoru vytvoř projekt a přiřaď členy (viz seed data v migraci)
3. Přihlas se a začni trackovat

## Deploy na Vercel

1. Push na GitHub
2. Propoj repo ve Vercel
3. Nastav environment variables
4. Deploy
