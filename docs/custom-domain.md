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

## Stop others sending email as tiobehpio.com

These TXT records say that the domain sends no email, so mail servers that check them reject fakes. They don't depend on the website and can be added at any time. Keep only one SPF and one DMARC record.

| Type | Name | Value |
|---|---|---|
| TXT | @ | `v=spf1 -all` |
| TXT | _dmarc | `v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s` |
| TXT | *._domainkey | `v=DKIM1; p=` |

If the domain ever needs to send email, such as sign-in messages, change these records first or that email will be rejected.

Source: https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site
