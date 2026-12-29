# Moving the website to tiobehpio.com

The domain was bought on 27 December 2026. Do this once the site works on its free GitHub address. The site uses relative links, so no code changes are needed.

1. Verify the domain in the GitHub account: https://github.com/settings/pages. Add the TXT record it shows at the domain company.
2. In the repository's Settings > Pages, enter `tiobehpio.com` as the custom domain and save. Do this before step 3, so nobody else can claim the address.
3. At the domain company, delete any default A, AAAA or CNAME records for `@` and `www`, then add:

| Type | Name | Value |
|---|---|---|
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| AAAA (optional) | @ | 2606:50c0:8000::153 |
| AAAA (optional) | @ | 2606:50c0:8001::153 |
| AAAA (optional) | @ | 2606:50c0:8002::153 |
| AAAA (optional) | @ | 2606:50c0:8003::153 |
| CNAME | www | shen0080.github.io |

4. Wait up to 24 hours, then tick "Enforce HTTPS" in Settings > Pages.

Don't add a wildcard website record (`*`). The `*._domainkey` record below is different and safe. No CNAME file is needed, because a GitHub workflow publishes the site.

## Email: support@tiobehpio.com, and stopping fakes

Mail to `support@tiobehpio.com` is forwarded by Cloudflare Email Routing. Replies and sign-in emails go out through Resend. Every other sender using tiobehpio.com is rejected by mail servers that check DMARC.

| Type | Name | Value | For |
|---|---|---|---|
| MX | @ | the records Cloudflare Email Routing adds | receiving |
| TXT | @ | `v=spf1 include:_spf.mx.cloudflare.net ~all` | receiving; replaces `v=spf1 -all` |
| TXT | resend._domainkey | the key Resend added | proves that Resend's mail is ours |
| CNAME | send | `send.forge.rmta.net`, DNS only | bounces, run by Resend |
| CNAME | rsend | `rsend-apne1.forge.rmta.net`, DNS only | bounces, run by Resend |
| Worker | mcp | `toto-connector`, added by Cloudflare | the connector for AI agents; see README.md |
| TXT | _dmarc | `v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s` | unchanged |
| TXT | *._domainkey | `v=DKIM1; p=` | unchanged; says every other key is invalid |

- Keep exactly one SPF record on `@` and one DMARC record.
- Real mail passes DMARC because Resend signs it with a key for the same domain as the From address. That is why the Resend key must be in place before the first reply is sent.
- The exact `resend._domainkey` record takes priority over the `*._domainkey` one.
- To reply from another mailbox, add `support@tiobehpio.com` there as a "send as" address: server `smtp.resend.com`, port 465, user `resend`, password = a Resend API key. Never put that key in this repository.

Source: https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site
