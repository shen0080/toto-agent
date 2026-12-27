/* Member accounts. Setting this to null switches them off. Setup: docs/accounts.md.
   providers: only the ways to sign in that work. chat: true once OPENROUTER_API_KEY or the Cloudflare secrets are saved in Supabase.
   speech: true once the two Cloudflare secrets for the dream page's microphone are saved there.
   The publishable key is meant to be public. Never put a secret key in this file. */
window.TOTO_ACCOUNTS = {url: 'https://jhmzlsohbsyhvolkijru.supabase.co', key: 'sb_publishable_GnmvuIl_C5NTN7xB1ydjpg_9qhDct76', providers: ['google', 'email'], chat: false, speech: true};
if (location.protocol === 'http:' && location.hostname.endsWith('tiobehpio.com')) location.replace('https:' + location.href.slice(5));   // sign-in must be private
