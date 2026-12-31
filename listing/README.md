# Listing the connector on MCP markets
Status: a draft. Nothing is listed until Jerry says so.

## The words
**Name:** TOTO Prediction

**One line:** Lottery prediction experiment for Singapore TOTO and 4D: results, picks, odds. 18+, free login.

**Longer text:**
> TOTO Prediction gives your AI agent the results of Singapore TOTO and 4D, the picks our public experiment saves before each draw, and how every method has scored since. It can also check your own numbers against a past draw and turn a dream into numbers.
>
> Draws are random, and no method here has beaten random picks. One TOTO ticket has about a 1 in 54 chance of matching 3 or more numbers. Every pick comes with its odds.
>
> It's free. You log in at tiobehpio.com and press Allow. It can't buy tickets, isn't betting advice, and isn't connected to Singapore Pools. For adults 18 and over.

**Address:** `https://mcp.tiobehpio.com/member` (streamable HTTP, OAuth login)
**Home page:** https://tiobehpio.com/connect.html
**Privacy:** https://tiobehpio.com/privacy.html
**Contact:** support@tiobehpio.com
**Tags:** lottery, prediction, Singapore, TOTO, 4D, results

The text names the Singapore games only. The Malaysian games aren't licensed in Singapore, and section 85 of the Gambling Control Act 2022 forbids advertising unlawful gambling.

## Where
| Market | How | Who |
|---|---|---|
| Official MCP Registry | `listing/server.json`, steps below. Entries are public for good; one can only be marked as withdrawn | Claude |
| PulseMCP | Reads `site/.well-known/ai-catalog.json`. Enter `https://tiobehpio.com/.well-known/ai-catalog.json` at https://www.pulsemcp.com/submit. No account | Jerry |
| Glama | Add MCP Server, then Connector, at https://glama.ai/mcp/connectors | Jerry's login |
| Smithery | Enter the connector's address at https://smithery.ai/new, then log in to the site so that it can list the functions | Jerry's login |
| mcp.so | Free: a comment on https://github.com/chatmcp/mcpso/issues/1 | Jerry's GitHub |

Not tried: the ChatGPT directory (apps there must not promote or facilitate gambling).

## Registry steps
1. Make an Ed25519 key outside the repository. Put only its public half in `site/.well-known/mcp-registry-auth` as `v=MCPv1; k=ed25519; p=...`, and publish the site.
2. `mcp-publisher login http --domain tiobehpio.com --private-key ...`, then `mcp-publisher publish listing/server.json`.
3. For a new version, raise `version` in both files. If the key is gone, make a new one the same way.
