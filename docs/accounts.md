# Switching on member accounts

Accounts opened on 27 December 2026 with Google and email. The chat and Facebook are still off. Setting `window.TOTO_ACCOUNTS` to `null` in `site/config.js` switches everything off again.

**Where keys go:** each secret key goes straight into the settings page named below. Never put one in chat, in an issue, or in a file in this repository, which is public. The only key that belongs in a file here is the Supabase *publishable* key, which is made to be public.

| # | Account | Cost | Secret it gives you | Where the secret goes |
|---|---|---|---|---|
| 1 | Supabase: accounts and scores | Free plan. Pro starts at US$25 a month if the site outgrows it | Secret key | GitHub repository, Settings > Secrets and variables > Actions |
| 2 | Google Cloud: "Continue with Google" | Free | OAuth client secret | Supabase, Authentication > Sign In / Providers > Google |
| 3 | Resend: sign-in emails | Free up to 3,000 a month, 100 a day | API key | Supabase, Authentication > Emails > SMTP Settings |
| 4 | Claude Console: the chat agent | Prepaid credit. Claude Haiku 5.5, very roughly US$0.50 for 1,000 messages | API key | Supabase, Edge Functions > Secrets |
| 5 | Cloudflare Workers AI: the microphone on the dream and methods pages | Free, about 200 minutes of speech a day. On the free Workers plan it stops for the day instead of charging | API token | Supabase, Edge Functions > Secrets |
| 6 | Meta for Developers: Facebook, later | Free, may need Meta's review | App secret | Supabase, Authentication > Sign In / Providers > Facebook |

## 1. Supabase
Project `toto-agent` in Singapore, free plan, set up 27 December 2026. The database and the `agent-chat` function are in place.
1. [URL Configuration](https://supabase.com/dashboard/project/jhmzlsohbsyhvolkijru/auth/url-configuration): Site URL `https://tiobehpio.com/methods.html`, and the same address as a redirect URL.
2. [API keys](https://supabase.com/dashboard/project/jhmzlsohbsyhvolkijru/settings/api-keys): copy the secret key (`sb_secret_...`) into a [GitHub Actions secret](https://github.com/shen0080/toto-agent/settings/secrets/actions) named `SUPABASE_SECRET_KEY`. The after-draw job needs it to save and score members' numbers.

## 2. Google
1. [Google Auth Platform](https://console.cloud.google.com/auth/branding): app name, support email, home page `https://tiobehpio.com`, privacy page `https://tiobehpio.com/privacy.html`, authorised domains `tiobehpio.com` and `jhmzlsohbsyhvolkijru.supabase.co`. Only the basic name and email permissions are needed.
2. [Clients](https://console.cloud.google.com/auth/clients): create a Web application client with the redirect address `https://jhmzlsohbsyhvolkijru.supabase.co/auth/v1/callback`.
3. [Supabase, Google](https://supabase.com/dashboard/project/jhmzlsohbsyhvolkijru/auth/providers): switch it on, paste the client ID and secret, save.
4. [Audience](https://console.cloud.google.com/auth/audience): publish the app, so people other than test users can sign in.
5. The log in page shows Google's own button (`google` in `site/config.js`, the same client ID), so Google's window names tiobehpio.com. It needs `https://tiobehpio.com` in the client's Authorised JavaScript origins. The redirect through Supabase is only the fallback, and shows supabase.co.
6. For "Sync to Google Sheets" on the bet tracker, in the same project: switch on the [Google Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com), add the scope `https://www.googleapis.com/auth/drive.file` under [Data Access](https://console.cloud.google.com/auth/scopes), and add `https://tiobehpio.com` to the client's Authorised JavaScript origins. Then put the client ID, which is public, in `drive` in `site/config.js`. While `drive` is empty, the button doesn't show.

## 3. Resend
1. Done on 27 December 2026: `tiobehpio.com` added in [Resend](https://resend.com/domains) with its records in Cloudflare. They are listed in [custom-domain.md](custom-domain.md).
2. Connect Resend to the Supabase project under [Resend integrations](https://resend.com/settings/integrations), with the sender `no-reply@tiobehpio.com`.
3. Or by hand in [Supabase SMTP](https://supabase.com/dashboard/project/jhmzlsohbsyhvolkijru/auth/smtp): sender `no-reply@tiobehpio.com`, host `smtp.resend.com`, port 465, user `resend`, password = a Resend API key with sending access only.
4. [Email templates](https://supabase.com/dashboard/project/jhmzlsohbsyhvolkijru/auth/templates), "Magic Link" and "Confirm signup": include `{{ .Token }}` so the email shows the code.
5. Before opening, switch on CAPTCHA protection or keep the hourly email limit low, so nobody can use the form to send emails to strangers.

## 4. Agent chat (optional)
Members can name and save methods without the chat. A free Gemma model answers: OpenRouter is asked first, and Cloudflare Workers AI answers when OpenRouter's free models are busy, which was every time on 28 December 2026.
1. [OpenRouter keys](https://openrouter.ai/settings/keys): a key for this site only, with the lowest credit limit. Never paste it in a chat or in this repository.
2. [Supabase, Edge Functions > Secrets](https://supabase.com/dashboard/project/jhmzlsohbsyhvolkijru/functions/secrets): save it as `OPENROUTER_API_KEY`. The Cloudflare secrets are the ones in section 5.
3. Set `chat: true` in `site/config.js`.
4. Limits: 10 messages a day for each member and 100 in total, changed with `CHAT_PER_MEMBER` and `CHAT_PER_DAY`. One answer uses about 20 of Cloudflare's 10,000 free units ("Neurons") a day, which the microphone shares.
5. `CHAT_MODELS` changes the OpenRouter models, separated by commas. Only names ending in `:free` are used. If a new model's host has different privacy terms, change the privacy page and the note under the chat too.
Checks: `deno run -A tests/chat_test.ts`.

## 5. Speech on the dream page
The `transcribe` function sends a recording to Cloudflare's `whisper-large-v3-turbo`, which works out by itself whether it hears English or Mandarin. Nothing is saved.
1. [Cloudflare, Workers AI](https://dash.cloudflare.com/?to=/:account/ai/workers-ai): Use REST API, then Create a Workers AI API Token. The same page shows the Account ID. Stay on the free Workers plan, so it can never charge.
2. [Supabase, Edge Functions > Secrets](https://supabase.com/dashboard/project/jhmzlsohbsyhvolkijru/functions/secrets): save the token as `CLOUDFLARE_AI_TOKEN` and the account ID as `CLOUDFLARE_ACCOUNT_ID`.
3. Set `speech: true` in `site/config.js`. Checks: `deno run -A tests/transcribe_test.ts`.

## 6. Switch on
`site/config.js` holds the project's address, its publishable key, the ways to sign in and whether the chat is on.

## 7. Members' own AI agents
An agent logs in through Supabase's OAuth server, and the member allows it on `site/allow.html`. The order matters: the locks go in before the server is switched on.
1. Apply the migration `agents`, then deploy the functions `mcp` and `agent-chat` and the Cloudflare Worker `cloudflare/mcp.js`, then publish the site.
2. [URL Configuration](https://supabase.com/dashboard/project/jhmzlsohbsyhvolkijru/auth/url-configuration): change the Site URL to `https://tiobehpio.com`, because Supabase adds the Allow page's address to it. Keep `https://tiobehpio.com/methods.html` in the list of redirect URLs.
3. [OAuth Server](https://supabase.com/dashboard/project/jhmzlsohbsyhvolkijru/auth/oauth-server): switch it on, set the authorization path to `/allow.html`, and allow dynamic registration, which is how agents introduce themselves.
4. Muse doesn't introduce itself: it asks the member for a client ID. The one on the connect page, `a35e0a46-7ebc-4ce6-a2a2-02beec3f7684` (public, no secret), returns to `https://agent.meta.ai/api/hatch/oauth/callback`. Don't delete it from the list of OAuth apps.
5. To stop all agents at once, switch the OAuth server off and run `delete from auth.sessions where oauth_client_id is not null`.

Rules for later changes: a connected agent's token carries a `client_id`. The API refuses it everything except the functions listed in `agent_gate()`, new tables and functions included. A new function for agents goes on that list, asks `agent_member()` who it is, and, for anything private, `agent_may()` whether the member allowed it (table `agent_choices`, migration `agents_more`: `manage`, `bets`, `bazi`). Give each new table the policy `not_agents` as well. Any new Edge Function that accepts a member's token must refuse one with a `client_id`, as `agent-chat` does.
Checks: start a private copy with `tests/agent_stack.sh`, then `deno run -A tests/agent_login_test.ts`.

## Running it
- Hide someone from the ranking: in `profiles`, set `hidden` to true.
- A prize amount the source has wrong: add it to `toto/prize_shares.json`, such as `{"4198": {"3": 1234}}`.
- Forum (`site/forum.html`): needs the migration `forum`. Make someone a moderator by setting `moderator` to true in `profiles`. They can then hide or restore posts and ban members on the page itself. `hidden` takes a member's posts off the forum too.
- Weekly draw thread: `agent/weekly_thread.py` starts one forum topic a week for the Singapore draws and replies with each result, through the database function `forum_agent` (secret key only, migration `forum_agent`). The posts have no member as author and are marked as automatic. A moderator can hide them; hiding the week's topic stops its replies. See what it would post now: `python agent/weekly_thread.py --show`.
- Owner's page (`site/owner.html`): needs the migration `owner`, applied before the site is published. It lists sign-ups, members and all forum posts, and is open to the owner and the moderators. Both can ban members and hide posts; only the owner can choose moderators, act on a moderator or delete a post for good. Nobody can change the owner's account on the page: only the dashboard sets `owner` in `profiles`. It also lists every member's methods with their settings and past results (migration `past_ranking`). It never shows email addresses, 八字 or bets.
- Forum bot: the function `forum-bot` judges each new post with the same free AI models and keys as the chat, at most 300 posts a day (`FORUM_BOT_PER_DAY`). The database wakes it after each post and every 5 minutes. Clear rule-breaking hides the post and bans its author for 1, 7, then 30 days. Checks: `deno run -A tests/forum_bot_test.ts`.
- Update timer: the database calls the function `update-timer` every 10 minutes, every 5 from 6pm to midnight (migration `evening_timer`), and it starts `clock.yml` (owed site updates) and, once an hour, `train.yml` (training), because GitHub's own timer runs hours late. It needs the secret `GITHUB_UPDATE_KEY`: a fine-grained GitHub key for this repository only, with Actions set to read and write. Renew the key before it expires.
- Test of new methods: needs the migration `past_ranking`, applied before the site is published, and then `drop_live_ranking`. Saving a method wakes `update-timer`, which starts `test-methods.yml` while a method waits for its test. If a result doesn't come, start that workflow by hand.
- Gut feeling test: needs the migration `gut`, applied before the page goes live.
- Bet tracker (`site/tracker.html`): needs the migrations `bets`, `bets_malaysia`, `bets_removed_at` and `bets_keep_removed`, applied before the page goes live. Members record real bets there; the browser works out the prizes (`site/prizes.js`) from `site/results.json`, which the update writes.
- 4D methods: needs the migration `members_4d`, applied before the page goes live.
- Slime mould in members' 4D methods: needs the migration `slime_mould_4d` and a new deploy of `agent-chat` and `mcp`, all before the site is published.
- 4D balance, divination check, invented ingredients and gut feeling test: need the migration `four_d_parity` and a new deploy of `agent-chat` (it answers for both games) and `mcp`, all before the site is published.
- Members' methods on Malaysian games: needs the migration `members_abroad`, applied before the page goes live. `malaysia/members.py` fills `tickets_abroad` and `tickets_4d_abroad`; another country's games use the same tables.
- Tests: `tests/members.sql`, then `tests/members_4d.sql`, `tests/forum.sql`, `tests/gut.sql`, `tests/bets.sql`, `tests/owner.sql`, `tests/visits.sql`, `tests/members_abroad.sql`, `tests/four_d_parity.sql`, `tests/past_ranking.sql`, `tests/bazi_ways.sql`, `tests/own_formulas.sql`, `tests/top3_new_draws.sql` and `tests/slime_mould_4d.sql` on the same database (access rules, on a local Postgres), `tests/test_members.py`, `tests/test_weekly_thread.py`, `tests/chat_test.ts`.
- `preview/config.js` holds made-up members for looking at the design. Never copy it into `site/`.
