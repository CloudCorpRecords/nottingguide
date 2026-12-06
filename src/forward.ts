/**
 * nottingguide core: a forwarding client for the hosted
 * MCP server at https://knownottinghill.com/mcp.
 *
 * No data of the upstream service lives on this machine.
 * tools/list is answered from the literal definitions
 * below, which reproduce a live capture of the upstream
 * server word for word (name, title where captured,
 * description and inputSchema exactly as captured). A
 * tools/call travels upstream over a streamable-HTTP
 * JSON-RPC session: an initialize POST, a
 * notifications/initialized POST, then the tools/call
 * POST, carrying the Mcp-Session-Id response header on
 * later requests when the upstream issues one. The
 * session opens lazily on the first forwarded call and
 * is reused for the client's lifetime.
 *
 * The endpoint is pinned to https://knownottinghill.com/mcp
 * and may be replaced with the KNOWNOTTINGHILL_MCP_URL
 * environment variable (that override is a labelled
 * reconstruction). The registry record declares NO
 * headers on the remote: no auth header is ever sent,
 * under any environment.
 *
 * A successful upstream result is returned exactly as
 * received, isError flag and extra fields included.
 * Failures — an upstream JSON-RPC error, a non-2xx
 * status, a body that cannot be parsed, or a fetch
 * that throws or times out — become an isError result
 * whose text begins with `nottingguide error:` (that
 * rendering is a labelled reconstruction). Replies may
 * be plain JSON or SSE (`data:` lines); the JSON-RPC
 * message whose id matches the request wins.
 */
import type {
  FetchFn,
  FetchResponseLike,
  ForwardDeps,
  ToolArgs,
  ToolDef,
  ToolResult,
} from "./types.js";

export const VERSION = "0.1.0";

export const DEFAULT_ENDPOINT_URL = "https://knownottinghill.com/mcp";

export const DEFAULT_TIMEOUT_MS = 30000;

export const PROTOCOL_VERSION = "2025-03-26";

/* ------------------------------------------------------------------ */
/* Tool definitions (tools/list literals, verbatim from the live       */
/* capture in harness/fixtures/knownottinghill-tools-original.json;        */
/* generated programmatically by parsing and re-serialising the        */
/* fixture JSON, never retyped)                                        */
/* ------------------------------------------------------------------ */

export const TOOL_DEFS: ToolDef[] = [
  {
    "name": "list_places",
    "title": "List Notting Hill places",
    "description": "Andrew's curated places in Notting Hill, optionally filtered by category, use-case tag or featured picks. Each result links to its https://knownottinghill.com/place/{slug} page; ranked pages live at https://knownottinghill.com/best/{category}.",
    "inputSchema": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "category": {
          "type": "string",
          "enum": [
            "coffee",
            "bakery",
            "restaurant",
            "pub",
            "park",
            "shop",
            "gym",
            "school",
            "health",
            "transport",
            "other"
          ],
          "description": "Place category, for example coffee or restaurant"
        },
        "tag": {
          "type": "string",
          "enum": [
            "date-night",
            "rainy-day",
            "with-kids",
            "outdoor-seating",
            "dog-friendly",
            "work-from",
            "sunday-morning",
            "quick-bite",
            "special-occasion",
            "budget",
            "brunch",
            "late-night",
            "historic",
            "hidden-gem",
            "view",
            "live-music",
            "cosy",
            "healthy"
          ],
          "description": "Use-case tag, for example brunch or with-kids"
        },
        "featured": {
          "type": "boolean",
          "description": "When true, only return featured picks"
        },
        "limit": {
          "type": "integer",
          "minimum": 1,
          "maximum": 50,
          "description": "Max places to return (default 25)"
        }
      }
    }
  },
  {
    "name": "get_place",
    "title": "Get a Notting Hill place",
    "description": "Full editorial record for one Notting Hill place by slug, including Andrew's description and the public /place URL.",
    "inputSchema": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "slug"
      ],
      "properties": {
        "slug": {
          "type": "string",
          "description": "URL slug, for example artisan-coffee"
        }
      }
    }
  },
  {
    "name": "nearby_places",
    "title": "Find nearby Notting Hill places",
    "description": "Nearest curated Notting Hill places to a WGS84 coordinate supplied in the request, with distance in metres.",
    "inputSchema": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "latitude",
        "longitude"
      ],
      "properties": {
        "latitude": {
          "type": "number",
          "minimum": -90,
          "maximum": 90
        },
        "longitude": {
          "type": "number",
          "minimum": -180,
          "maximum": 180
        },
        "radius": {
          "type": "integer",
          "minimum": 1,
          "maximum": 5000,
          "description": "Search radius in metres (default 500)"
        },
        "limit": {
          "type": "integer",
          "minimum": 1,
          "maximum": 50,
          "description": "Max places to return (default 10)"
        },
        "category": {
          "type": "string",
          "enum": [
            "coffee",
            "bakery",
            "restaurant",
            "pub",
            "park",
            "shop",
            "gym",
            "school",
            "health",
            "transport",
            "other"
          ]
        }
      }
    }
  },
  {
    "name": "search_places",
    "title": "Search Notting Hill places",
    "description": "Filter Andrew's Notting Hill places by category, sub-zone, tags, featured picks or text, ranked like https://knownottinghill.com/best/{category}. Every field carries its source; addresses, coordinates, hours, websites and photos are not included, so follow each place url for them. open_now only matches owner-supplied or official-site hours, and none are recorded yet.",
    "inputSchema": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "category": {
          "type": "string",
          "enum": [
            "coffee",
            "bakery",
            "restaurant",
            "pub",
            "park",
            "shop",
            "gym",
            "school",
            "health",
            "transport",
            "other"
          ],
          "description": "Place category, for example coffee or restaurant"
        },
        "sub_zone": {
          "type": "string",
          "enum": [
            "notting-hill-gate",
            "portobello",
            "westbourne-grove",
            "ladbroke-grove",
            "golborne-road"
          ],
          "description": "Part of Notting Hill"
        },
        "tags": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "date-night",
              "rainy-day",
              "with-kids",
              "outdoor-seating",
              "dog-friendly",
              "work-from",
              "sunday-morning",
              "quick-bite",
              "special-occasion",
              "budget",
              "brunch",
              "late-night",
              "historic",
              "hidden-gem",
              "view",
              "live-music",
              "cosy",
              "healthy"
            ]
          },
          "description": "Use-case tags; a place must carry every tag given"
        },
        "featured": {
          "type": "boolean",
          "description": "When true, only return featured picks"
        },
        "query": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100,
          "description": "Text matched against names and Andrew's descriptions and tips"
        },
        "open_now": {
          "type": "boolean",
          "description": "When true, only places open now by owner-supplied or official-site hours"
        },
        "limit": {
          "type": "integer",
          "minimum": 1,
          "maximum": 50,
          "description": "Max places to return (default 25)"
        }
      }
    }
  },
  {
    "name": "compare_places",
    "title": "Compare Notting Hill places",
    "description": "Side-by-side sourced records for 2 to 4 Notting Hill places by slug, with the tags they share.",
    "inputSchema": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "slugs"
      ],
      "properties": {
        "slugs": {
          "type": "array",
          "items": {
            "type": "string"
          },
          "minItems": 2,
          "maxItems": 4,
          "uniqueItems": true,
          "description": "Distinct place slugs, for example [\"artisan-coffee\", \"the-harwood-arms\"]"
        }
      }
    }
  },
  {
    "name": "list_guides",
    "title": "List Notting Hill guides",
    "description": "Andrew's published Notting Hill themed guides (https://knownottinghill.com/guides/{slug}), with sourced titles, summaries and place counts.",
    "inputSchema": {
      "type": "object",
      "additionalProperties": false,
      "properties": {}
    }
  },
  {
    "name": "get_guide",
    "title": "Get a Notting Hill guide",
    "description": "One published Notting Hill guide by slug: Andrew's introduction and its ranked places, every field sourced.",
    "inputSchema": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "slug"
      ],
      "properties": {
        "slug": {
          "type": "string",
          "description": "Guide slug from list_guides, for example brunch"
        },
        "limit": {
          "type": "integer",
          "minimum": 1,
          "maximum": 50,
          "description": "Max places to return (default 25)"
        }
      }
    }
  }
];

export const TOOL_NAMES = TOOL_DEFS.map((t) => t.name);

/** Whether `name` belongs to the captured surface. */
export function isKnownTool(name: string): boolean {
  return TOOL_NAMES.includes(name);
}

/* ------------------------------------------------------------------ */
/* Forwarding client                                                   */
/* ------------------------------------------------------------------ */

function errorResult(detail: string): ToolResult {
  return {
    content: [{ type: "text", text: `nottingguide error: ${detail}` }],
    isError: true,
  };
}

function rpcErrorMessage(error: unknown): string {
  if (error !== null && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message !== "") return message;
    return JSON.stringify(error);
  }
  return String(error);
}

/**
 * Read a JSON-RPC response body, tolerating SSE framing.
 * Returns the message whose id matches `expectedId` when
 * present, otherwise the last parseable message, otherwise
 * null when nothing in the body parses.
 */
export function parseRpcBody(
  text: string,
  expectedId?: number,
): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const candidates: Record<string, unknown>[] = [];
  const tryPush = (payload: string): void => {
    try {
      const parsed: unknown = JSON.parse(payload);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        candidates.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Not a JSON payload; skip this candidate.
    }
  };
  if (trimmed.includes("data:")) {
    for (const line of trimmed.split("\n")) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice("data:".length).trim();
      if (payload !== "" && payload !== "[DONE]") tryPush(payload);
    }
  } else {
    tryPush(trimmed);
  }
  if (candidates.length === 0) return null;
  if (expectedId !== undefined) {
    const match = candidates.find((c) => c.id === expectedId);
    if (match !== undefined) return match;
  }
  return candidates[candidates.length - 1];
}

async function defaultFetch(
  url: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
): Promise<FetchResponseLike> {
  return fetch(url, init) as unknown as FetchResponseLike;
}

/**
 * A forwarding client holding a single upstream session,
 * opened lazily on first use and reused from then on
 * (for the process lifetime in the MCP server, or for a
 * single invocation in the CLI).
 */
export class NottingguideClient {
  private readonly deps: ForwardDeps;
  private sessionId: string | null = null;
  private ready = false;
  private sessionPromise: Promise<void> | null = null;
  private idCounter = 0;

  constructor(deps: ForwardDeps = {}) {
    this.deps = deps;
  }

  private fetchFn(): FetchFn {
    return this.deps.fetchFn ?? defaultFetch;
  }

  private endpointUrl(): string {
    if (this.deps.url && this.deps.url.trim() !== "") return this.deps.url.trim();
    const raw = (this.deps.env ?? process.env).KNOWNOTTINGHILL_MCP_URL;
    if (raw && raw.trim() !== "") return raw.trim();
    return DEFAULT_ENDPOINT_URL;
  }

  private timeoutMs(): number {
    if (typeof this.deps.timeoutMs === "number" && this.deps.timeoutMs > 0) {
      return this.deps.timeoutMs;
    }
    return DEFAULT_TIMEOUT_MS;
  }

  private nextId(): number {
    this.idCounter += 1;
    return this.idCounter;
  }

  private async post(
    body: unknown,
    withSession: boolean,
  ): Promise<FetchResponseLike> {
    // The registry record declares NO headers on the remote:
    // no Authorization (or any other auth) header is ever sent.
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (withSession && this.sessionId !== null) {
      headers["Mcp-Session-Id"] = this.sessionId;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs());
    try {
      return await this.fetchFn()(this.endpointUrl(), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.ready) return;
    if (this.sessionPromise === null) {
      this.sessionPromise = (async () => {
        const initId = this.nextId();
        const initRes = await this.post(
          {
            jsonrpc: "2.0",
            id: initId,
            method: "initialize",
            params: {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: {},
              clientInfo: { name: "nottingguide", version: VERSION },
            },
          },
          false,
        );
        const sessionId = initRes.headers.get("mcp-session-id");
        if (sessionId) this.sessionId = sessionId;
        const initText = await initRes.text();
        const initParsed = parseRpcBody(initText, initId);
        if (initParsed !== null && initParsed.error) {
          throw new Error(rpcErrorMessage(initParsed.error));
        }
        if (initRes.status < 200 || initRes.status >= 300) {
          throw new Error(`HTTP ${initRes.status}`);
        }
        if (initParsed === null && initText.trim() !== "") {
          throw new Error("malformed response");
        }
        const initializedRes = await this.post(
          { jsonrpc: "2.0", method: "notifications/initialized" },
          true,
        );
        try {
          await initializedRes.text();
        } catch {
          // Nothing needed from the notification response body.
        }
        this.ready = true;
      })();
    }
    try {
      await this.sessionPromise;
    } catch (err) {
      this.sessionPromise = null;
      this.sessionId = null;
      throw err;
    }
  }

  /** Forward one tool call; upstream failures come back as isError results. */
  async callTool(name: string, args: ToolArgs): Promise<ToolResult> {
    try {
      await this.ensureSession();
    } catch (err) {
      return errorResult(err instanceof Error ? err.message : String(err));
    }

    const callId = this.nextId();
    let callRes: FetchResponseLike;
    try {
      callRes = await this.post(
        {
          jsonrpc: "2.0",
          id: callId,
          method: "tools/call",
          params: { name, arguments: args ?? {} },
        },
        true,
      );
    } catch (err) {
      return errorResult(
        `request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const parsed = parseRpcBody(await callRes.text(), callId);
    if (parsed !== null && parsed.error) {
      return errorResult(rpcErrorMessage(parsed.error));
    }
    if (callRes.status < 200 || callRes.status >= 300) {
      return errorResult(`HTTP ${callRes.status}`);
    }
    if (parsed === null) return errorResult("malformed response");
    const result = parsed.result as ToolResult | undefined;
    if (result === undefined || result === null || typeof result !== "object") {
      return errorResult("malformed response");
    }
    // Hand the upstream result back exactly as received.
    return result;
  }
}

/** Build a forwarding client; tests inject a fake fetch and env through deps. */
export function createClient(deps: ForwardDeps = {}): NottingguideClient {
  return new NottingguideClient(deps);
}

/** One-shot helper: a fresh client for a single call (the CLI path). */
export async function callTool(
  name: string,
  args: ToolArgs,
  deps: ForwardDeps = {},
): Promise<ToolResult> {
  return new NottingguideClient(deps).callTool(name, args);
}
