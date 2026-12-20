# Webfolio MCP Server

Connect AI assistants (Cursor, Claude Desktop, etc.) to [Webfolio](https://www.webfolio.to) curated tool directory data via the [Model Context Protocol](https://modelcontextprotocol.io/).

## Features

- **Tool search** — full-text search and category filters
- **Tool detail** — fit scores, pricing, momentum, canonical URLs
- **Alternatives** — community-ranked substitute tools
- **Categories** — browse by vertical
- **Comparisons** — published A vs B pages
- **Daily top charts** — editorial daily rankings
- **Fit glossary** — explain scoring methodology
- **Articles & digests** — published editorial content
- **Comparisons index & home** — browse surfaces for agents
- **MCP resources** — `webfolio://fit-glossary`, `webfolio://llms.txt`
- **MCP prompts** — `discover_tools_for_stack`, `compare_tools`

## Remote server (recommended)

Production endpoint: `https://mcp.webfolio.to` (Streamable HTTP).

Optional header: `Authorization: Bearer <wf_pat_…>` personal access token from [Settings → API tokens](https://www.webfolio.to/dashboard/settings/api-tokens) for owner tools and higher MCP limits.

## Local stdio (npm)

### Install

```bash
npm install -g @webfolio/mcp-server
```

Or from this monorepo:

```bash
cd apps/mcp
npm install
npm run build
```

### Configuration

```bash
# Optional — wf_pat_… from dashboard Settings → API tokens
# Enables account.whoami via GET /agent/v1/me (public directory reads stay anonymous)
export WEBFOLIO_API_KEY=wf_pat_your_token_here

# Default: https://api.webfolio.to
export WEBFOLIO_API_BASE_URL=https://api.webfolio.to
export WEBFOLIO_REQUEST_TIMEOUT=30000
```

### Claude Desktop

```json
{
  "mcpServers": {
    "webfolio": {
      "command": "npx",
      "args": ["-y", "@webfolio/mcp-server"],
      "env": {
        "WEBFOLIO_API_BASE_URL": "https://api.webfolio.to"
      }
    }
  }
}
```

### Cursor (remote)

```json
{
  "mcpServers": {
    "webfolio": {
      "url": "https://mcp.webfolio.to"
    }
  }
}
```

## Tools

| Tool                         | Description                         |
| ---------------------------- | ----------------------------------- |
| `directory.get_tool`         | Tool by slug                        |
| `directory.search_tools`     | Search / filter tools               |
| `directory.get_alternatives` | Alternatives for a tool             |
| `directory.list_categories`  | All categories                      |
| `directory.get_category`     | Tools in a category                 |
| `directory.get_comparison`   | Two-tool comparison                 |
| `directory.get_top_chart`    | Daily top chart (latest or by slug) |
| `directory.explain_fit`      | Fit scoring glossary                |
| `directory.search_quick`     | Compact tool search                 |
| `directory.list_articles`    | Published articles                  |
| `directory.get_article`      | Article by slug                     |
| `directory.get_digest`       | Daily / weekly digest issue         |
| `directory.list_comparisons` | Published comparisons index         |
| `directory.get_home`         | Directory home snapshot             |
| `account.whoami`             | Current user (requires `WEBFOLIO_API_KEY`) |

`directory.get_tool` and `directory.search_tools` return `structuredContent` plus JSON text in `content`. All `directory.*` tools advertise `readOnlyHint: true`.

## License

ISC
