# Supabase Setup (Algokram Learning + Labs)

One free-tier Supabase project powers **SysDraw**, **JavaLab**, and **Algokram Learning**.

## 1. Create the Project & Run the Migration

1. Create a new free-tier Supabase project at <https://supabase.com/dashboard>.
2. Open **SQL Editor** and run [`migrations/0001_initial_schema.sql`](./migrations/0001_initial_schema.sql).
3. Add your own email(s) to the owner allowlist (lowercase):

```sql
insert into public.allowed_emails (email, note)
values ('your-email@example.com', 'Owner');
```

## 2. Configure OAuth Providers

In **Authentication → Providers**, enable the providers you want:

| Provider | Supabase key | Cost |
| --- | --- | --- |
| Google | `google` | Free |
| GitHub | `github` | Free |
| LinkedIn (OIDC) | `linkedin_oidc` | Free |
| X (Twitter) | `twitter` | Free |
| Apple | `apple` | Requires Apple Developer Program (\$99/yr) |

In **Authentication → URL Configuration**, set:
- **Site URL:** `https://labs.algokram.com`
- **Additional Redirect URLs:**
  - `https://labs.algokram.com/**`
  - `https://learning.algokram.com/**`
  - `http://localhost:5173/**`

## 3. Environment Variables

Use the **Project URL** and **anon (publishable) key** (never the `service_role` key) in both apps:

```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-publishable-key>
VITE_ACCESS_MODE=owner_only
VITE_AUTH_PROVIDERS=google,github,linkedin_oidc,twitter
```

Add `apple` to `VITE_AUTH_PROVIDERS` anytime if you configure Sign in with Apple later.

## 4. Flipping From Owner-Only to Public Launch

By default, `access_policy.mode` is `'owner_only'`, so Postgres RLS blocks every non-allowlisted user. When you are ready to open both apps to the public:

1. Run in Supabase SQL Editor:
   ```sql
   update public.access_policy set mode = 'public', updated_at = now() where id = 1;
   ```
2. Change `VITE_ACCESS_MODE=public` in both apps and redeploy.
3. Lift Cloudflare Access on public routes.
