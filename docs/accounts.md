# Switching on member accounts

Everything is built and off. It stays off while `site/config.js` holds `null`. Do these steps in order.

**Where keys go:** each secret key goes straight into the settings page named below. Never put one in chat, in an issue, or in a file in this repository, which is public. The only key that belongs in a file here is the Supabase *publishable* key, which is made to be public.

| # | Account | Cost | Secret it gives you | Where the secret goes |
|---|---|---|---|---|
| 1 | Supabase: accounts and scores | Free plan. Pro starts at US$25 a month if the site outgrows it | Secret key | GitHub repository, Settings > Secrets and variables > Actions |
| 2 | Google Cloud: "Continue with Google" | Free | OAuth client secret | Supabase, Authentication > Sign In / Providers > Google |
| 3 | Resend: sign-in emails | Free up to 3,000 a month, 100 a day | API key | Supabase, Authentication > Emails > SMTP Settings |
| 4 | Claude Console: the chat agent | Prepaid credit. Claude Haiku 5.5, very roughly US$0.50 for 1,000 messages | API key | Supabase, Edge Functions > Secrets |
| 5 | Meta for Developers: Facebook, later | Free, may need Meta's review | App secret | Supabase, Authentication > Sign In / Providers > Facebook |

## 1. Supabase
1. Create a project in the Singapore region. Save the database password in a password manager; the site doesn't need it.
2. SQL Editor: run `supabase/migrations/20261227000000_members.sql`.
3. Authentication > URL Configuration: Site URL `https://tiobehpio.com/methods.html`, and add `https://tiobehpio.com/methods.html` as a redirect URL.
4. GitHub Actions secrets: `SUPABASE_URL` (the project's URL) and `SUPABASE_SECRET_KEY` (starts with `sb_secret_`).

## 2. Google
1. Google Auth Platform: app name, support email, home page `https://tiobehpio.com`, privacy page `https://tiobehpio.com/privacy.html`, authorised domain `tiobehpio.com`. Only the basic name and email permissions are needed.
2. Create a Web application client. Redirect address: `https://PROJECT.supabase.co/auth/v1/callback`.
3. Put the client ID and secret in Supabase, then publish the Google app so people other than test users can sign in.

## 3. Resend
1. Add the domain `mail.tiobehpio.com`, not `tiobehpio.com`. Add the DNS records Resend shows, in Cloudflare, as DNS only.
2. Don't change the existing SPF, DMARC and DKIM records on `tiobehpio.com`. They stay as "nobody may send as this domain". The new records only cover the `mail.` part.
3. Supabase SMTP: sender `no-reply@mail.tiobehpio.com`, host `smtp.resend.com`, port 465, user `resend`, password = the API key (sending access only).
4. Email templates, "Magic Link" and "Confirm signup": include `{{ .Token }}` so the email shows the code.
5. Before opening, switch on CAPTCHA protection or keep the hourly email limit low, so nobody can use the form to send emails to strangers.

## 4. Claude
1. Claude Console: buy a small prepaid credit, leave auto-reload off, and set a monthly spend limit.
2. Create a key for this site only and save it in Supabase as `ANTHROPIC_API_KEY`.
3. Deploy `supabase/functions/agent-chat`. It checks the sign-in itself. Limits: 20 messages a day for each member and 500 a day in total, changed with `CHAT_PER_MEMBER` and `CHAT_PER_DAY`.

## 5. Switch on
Fill in `site/config.js`: URL, publishable key, `providers: ['google']`, and a contact address for privacy questions. Test with one real account, including Delete my account, before telling friends.

## Running it
- Hide someone from the ranking: in `profiles`, set `hidden` to true.
- A prize amount the source has wrong: add it to `toto/prize_shares.json`, such as `{"4198": {"3": 1234}}`.
- Tests: `tests/members.sql` (access rules, on a local Postgres), `tests/test_members.py`, `tests/chat_test.ts`.
- `preview/config.js` holds made-up members for looking at the design. Never copy it into `site/`.
