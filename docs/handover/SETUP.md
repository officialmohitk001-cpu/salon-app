# Setting it up somewhere else

Two common cases:

- **New computer, same test database:** steps 1, 2, 4 (only the key) and 5.
- **New owner with their own Supabase account:** all the steps.

Commands are typed in a terminal opened inside the project folder.

## 1. Install the tools

1. **Node.js 24** from https://nodejs.org (built and tested with version 24).
2. **pnpm**: `npm install -g pnpm`
3. **Git** from https://git-scm.com (only needed to keep the history).
4. **Microsoft Edge**, only for the browser tests. Windows already has it.

Docker is not needed.

## 2. Get the project and install it

Copy the project folder or unzip it, then:

```
pnpm install
pnpm test
```

`pnpm test` needs no internet or accounts. If it passes, the copy is complete.

## 3. Create a Supabase project (new owner only)

1. Sign up at https://supabase.com and click **New project**.
2. Choose the region **South Asia (Mumbai)** and save the database password somewhere safe.
3. Copy the project ID. It is the last part of the page address: `supabase.com/dashboard/project/<PROJECT-ID>`.

## 4. Connect the app to the database

Log in (a browser opens and shows a code to type back), then link the project:

```
pnpm exec supabase login
pnpm exec supabase link --project-ref <PROJECT-ID>
```

Create the tables. Use **one** of these:

```
pnpm exec supabase db push --remote --include-seed
pnpm exec supabase db push --remote
```

- The first also adds the demo salon. Use it for a **test** project.
- The second creates empty tables. Use it for a **real** project. **Never add the demo data to a real project:** its
  password is written in these files.

Apply the login settings. It shows the changes and asks before saving:

```
pnpm exec supabase config push
```

Add the key:

1. Copy `.env.example` and name the copy `.env.local`.
2. In `SUPABASE_URL`, replace `your-project-ref` with the project ID.
3. In Supabase, open **Project Settings > API Keys** and copy the **Publishable** key (starts with `sb_publishable_`) into
   `SUPABASE_PUBLISHABLE_KEY`.

Never use the **secret** key. The app does not need it, and it skips every privacy rule.

## 5. Run it

```
pnpm dev
```

Open http://localhost:3000. With demo data, log in as `owner@glow.test`, password `glow-demo-123`.

To run every check:

```
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
```

`pnpm test:e2e` writes test records, so run it only on a test project with demo data.

## 6. Connect an email service (needed before real users)

Not done yet, so treat these steps as a plan, not a tested recipe.

1. Choose an email service that offers SMTP, and verify your domain with it.
2. In Supabase, open **Authentication > Emails > SMTP Settings**, switch on custom SMTP and enter the service's details.
   Type the password there yourself and never save it in this project.
3. In `supabase/config.jsonc`, remove the `//` in front of the `"template"` lines and add a comma after `"otp_expiry": 3600`.
4. Run `pnpm exec supabase config push`.
5. Test with a real inbox: open `/login/password`, get the code and set a password.

## 7. Before real salons use it

- [ ] A separate Supabase project **without** demo data
- [ ] Email service connected and tested (step 6)
- [ ] App hosted on Vercel (India or Singapore region) with the two `.env.local` values added there
- [ ] The **Site URL** in Supabase (**Authentication > URL Configuration**) changed from `localhost` to the real address
- [ ] Backups: check what your Supabase plan includes
- [ ] GST rules confirmed with a CA
- [ ] A database change is always a **new** file in `supabase/migrations`. Never edit the existing ones.

## If something goes wrong

| Problem | Try this |
| --- | --- |
| "Something went wrong" or login always fails | Check both values in `.env.local`, then restart `pnpm dev` |
| It worked last week but not now | Free Supabase projects pause when unused. Open the project on supabase.com and restore it |
| "Could not send a code" | The email service is not connected (step 6) |
| `db push` asks for a password | Use the database password from step 3 |
| Port 3000 is in use | The app is already running in another window |

## Giving the project to someone

This makes a clean ZIP of everything saved in git. It leaves out `.env.local` and installed packages:

```
git archive --format=zip -o salon-app.zip HEAD
```

To hand over the Supabase project too, invite the person from the organization's **Team** page on supabase.com. Never share
your password.
