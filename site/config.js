/* Member accounts. Setting this to null switches them off. Setup: docs/accounts.md.
   providers: only the ways to sign in that work. chat: true once OPENROUTER_API_KEY or the Cloudflare secrets are saved in Supabase.
   speech: true once the two Cloudflare secrets for the dream page's microphone are saved there.
   google: the same client ID as in Supabase's Google settings. Google's own button then signs people in on this site, so its window names tiobehpio.com and not supabase.co.
   Empty goes back to the redirect through Supabase.
   drive: Google's public client ID, once its Drive settings are done (docs/accounts.md, section 2). Empty hides "Sync to Google Sheets" on the bet tracker.
   The publishable key is meant to be public. Never put a secret key in this file. */
window.TOTO_ACCOUNTS = {url: 'https://jhmzlsohbsyhvolkijru.supabase.co', key: 'sb_publishable_GnmvuIl_C5NTN7xB1ydjpg_9qhDct76', providers: ['google', 'email'], chat: true, speech: true, google: '650298591714-p7nrctul3vrr2mumeq140247qbq90pau.apps.googleusercontent.com', drive: '650298591714-p7nrctul3vrr2mumeq140247qbq90pau.apps.googleusercontent.com'};
if (location.protocol === 'http:' && location.hostname.endsWith('tiobehpio.com')) location.replace('https:' + location.href.slice(5));   // sign-in must be private
