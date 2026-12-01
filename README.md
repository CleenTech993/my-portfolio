# Clinton Portfolio

A production-oriented personal portfolio and CMS for Clinton Ochieng, built with React, TypeScript, Vite, Tailwind CSS and Supabase.

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- A Supabase project

## Local setup

```bash
npm install
copy .env.example .env
npm run dev
```

Set these values in `.env`, then restart Vite:

```text
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key
```

Never commit `.env` or use the Supabase service-role key in frontend code.

## Routes

Public: `/`, `/about`, `/projects`, `/projects/:slug`, `/experience`, `/skills`, `/certifications`, and `/contact`.

Admin: `/admin/login` and the dashboard routes under `/admin/*`.

## Supabase setup

Apply the migrations in order:

```bash
supabase db push
```

This creates the database tables, triggers, RLS policies and storage buckets. If earlier migrations were already applied, also apply:

- `20261201005_homepage_visibility.sql`
- `20261201006_publish_resume_rpc.sql`

### Provision the initial administrator

1. Create a user under Supabase Dashboard > Authentication > Users.
2. Copy the user's UUID.
3. Insert that UUID and the `owner` role into `public.app_admins` using the SQL Editor.
4. Sign in at `/admin/login` with that user.

Anonymous users cannot grant themselves admin access.

## CMS

The admin CMS includes create/edit/delete workflows, draft publishing, search and pagination for core content; message triage; media and resume uploads; activity logging; and profile, homepage, SEO, social links and site settings management. Unpublished CV files stay in the private storage bucket and are copied to the public documents bucket only when published.

## Scripts

```bash
npm run dev
npm run build
npm run lint
npm run preview
```

## Deployment

1. Import `CleenTech993/my-portfolio` into Vercel.
2. Use the Vite framework, `npm run build` command and `dist` output directory.
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the Vercel environment for the deployment targets.
4. Deploy.
5. In Supabase Authentication > URL Configuration, set the Vercel URL as the Site URL and add `https://your-project.vercel.app/admin/**` as a redirect URL.
6. Redeploy after changing environment variables.

`vercel.json` configures React Router rewrites and basic security headers.