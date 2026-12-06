# nottingguide

Curated Notting Hill places and guides: list, search, compare and nearby lookup. nottingguide is a local forwarding client for the hosted MCP service at knownottinghill.com: it answers `tools/list` on your own machine from the captured tool definitions and forwards every call to the service, returning the answers exactly as they come back.

## The tools

- **`list_places`** — Andrew's curated places in Notting Hill, optionally filtered by category, use-case tag or featured picks.
- **`get_place`** — Full editorial record for one Notting Hill place by slug, including Andrew's description and the public /place URL. Required: `slug`.
- **`nearby_places`** — Nearest curated Notting Hill places to a WGS84 coordinate supplied in the request, with distance in metres. Required: `latitude`, `longitude`.
- **`search_places`** — Filter Andrew's Notting Hill places by category, sub-zone, tags, featured picks or text, ranked like https://knownottinghill.com/best/{category}.
- **`compare_places`** — Side-by-side sourced records for 2 to 4 Notting Hill places by slug, with the tags they share. Required: `slugs`.
- **`list_guides`** — Andrew's published Notting Hill themed guides (https://knownottinghill.com/guides/{slug}), with sourced titles, summaries and place counts.
- **`get_guide`** — One published Notting Hill guide by slug: Andrew's introduction and its ranked places, every field sourced. Required: `slug`.

## Install and run

As an MCP server via npm:

```bash
npx -y @reneturcios/nottingguide mcp
```

MCP client configuration:

```json
{
  "mcpServers": {
    "nottingguide": {
      "command": "npx",
      "args": ["-y", "@reneturcios/nottingguide", "mcp"]
    }
  }
}
```

As a container:

```bash
docker run -i ghcr.io/cloudcorprecords/nottingguide
docker run --rm ghcr.io/cloudcorprecords/nottingguide list_places '<json-args>'
```

## CLI

One binary serves both the command line and the MCP server. Each tool is a subcommand taking a single JSON string with that tool's arguments:

```bash
nottingguide list_places '{}'
nottingguide get_place '{"slug":"example-slug"}'
nottingguide --version
```

Exit codes: `0` when the forwarded call succeeds, `1` when the upstream result is an error, and `2` for usage problems such as an unknown subcommand or a malformed JSON argument.

## Configuration

- `KNOWNOTTINGHILL_MCP_URL` — Overrides the upstream endpoint. The default is the pinned hosted endpoint, `https://knownottinghill.com/mcp`. (The override variable is a reconstruction added by this rebuild.)

The upstream registry record declares no headers on its remote, so nottingguide sends no authentication header of any kind — the calls are keyless.

Upstream failures — a JSON-RPC error from the service, a non-2xx response, an unreadable body, or a request that fails outright — are reported to the caller as an error result whose text starts with `nottingguide error:`.

## How forwarding works

The first forwarded call opens a session: an `initialize` request (protocol version `2025-03-26`), followed by a `notifications/initialized` notification, then the `tools/call` itself. If the service answers the initialize request with an `Mcp-Session-Id` header, that value is carried on every later request, and the open session is reused for the rest of the process. Replies are accepted either as plain JSON or as server-sent events. Successful results pass through verbatim, including any `isError` flag and any extra fields the service includes. The full captured surface is 7 tools.

## Development

```bash
npm install
npm run build   # tsc -> dist/ (dist/cli.js is the bin)
npm test        # tsx --test test/*.test.ts — stubbed upstream, no network
npm run dev     # run the CLI from source
```

The test suite checks the served tool list against the captured fixture, exercises the session handshake and its reuse, asserts that no `Authorization` header is sent under any environment, and verifies that arguments go upstream untouched and results come back untouched.

## License

MIT — see `LICENSE`. Copyright (c) 2026 Rene Turcios.
