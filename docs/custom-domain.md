# Moving the website to tiobehpio.com

Do this only after the domain is bought and the site already works on its free GitHub address. The site uses relative links, so no code changes are needed.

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

Don't add a wildcard record (`*`). No CNAME file is needed, because a GitHub workflow publishes the site.

Source: https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site
