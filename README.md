# `@removezero/mcp-server`

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-removezero-ai-removezero-mcp-server-b00bc18f/badge.svg)](https://www.tensorblock.co/mcp/servers/github-removezero-ai-removezero-mcp-server-b00bc18f)

[![Glama MCP Server](https://glama.ai/mcp/servers/RemoveZero-AI/removezero-mcp-server/badges/score.svg)](https://glama.ai/mcp/servers/RemoveZero-AI/removezero-mcp-server)

Zero-dependency **Model Context Protocol (MCP) server + CLI** for the [RemoveZero](https://removezero.com) Background Removal API.

- **Unified Account Access**: Create an API key from an email-verified account at `https://removezero.com/account/api-tokens` to share your allowance across single-image web tools, Batch, and the server-side REST API (original resolution, transparent PNG/WebP or solid color backgrounds, no watermark; see current plans at [removezero.com/pricing](https://removezero.com/pricing)).
- **Built-in post-processing without extra image charges**: E-commerce and ID/passport `preset` shortcuts, POD edge `defringe`, anti-aliased 2D EDT sticker `outline`, and `4x6_300dpi` passport print sheets.
- **Zero runtime dependencies**: Pure Node.js 20+ (`fetch` + `stdio` JSON-RPC 2.0).

## Glama Listing & Online Inspector

Inspect tools, maintenance status, and test this server online via MCP Inspector on the [RemoveZero MCP server Glama listing](https://glama.ai/mcp/servers/RemoveZero-AI/removezero-mcp-server) or [Glama MCP Inspector](https://glama.ai/mcp/inspector).

---

## 1. Quick Setup for Vibe Coding (Runs Directly via GitHub — Zero npm Setup Required)

### Cursor (`~/.cursor/mcp.json` or `.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "removezero": {
      "command": "npx",
      "args": ["-y", "github:RemoveZero-AI/removezero-mcp-server"],
      "env": {
        "REMOVEZERO_API_KEY": "rz_live_your_api_key_here"
      }
    }
  }
}
```

### Claude Code

```bash
claude mcp add removezero \
  -e REMOVEZERO_API_KEY=rz_live_your_api_key_here \
  -- npx -y github:RemoveZero-AI/removezero-mcp-server
```

### Windsurf / Generic MCP Clients

Use command `npx` with args `["-y", "github:RemoveZero-AI/removezero-mcp-server"]` and environment variable `REMOVEZERO_API_KEY` (get your key at `https://removezero.com/account/api-tokens`).

---

## 2. MCP Tools Exposed

| Tool | Description |
|---|---|
| `remove_background` | Remove background from a local PNG/JPEG/WebP image with optional `preset`, `defringe`, `clear_faint_pixels`, `outline_width`, `outline_color`, and `print_sheet`. |
| `batch_remove_background` | Process an entire folder of product images (preserving SKU filenames) into an output directory. |
| `check_quota` | Query `GET /api/v1/quota` to inspect current plan, monthly remaining images, reset time, and limits. |

---

## 3. CLI Usage

```bash
export REMOVEZERO_API_KEY="rz_live_your_api_key_here"

# Check remaining quota
npx -y github:RemoveZero-AI/removezero-mcp-server quota

# Amazon pure white 2000x2000 JPEG (85% subject fit)
npx -y github:RemoveZero-AI/removezero-mcp-server cut product.jpg --preset amazon -o amazon-main.jpg

# POD t-shirt transparent PNG with 2px defringe + faint dust cleanup
npx -y github:RemoveZero-AI/removezero-mcp-server cut graphic.png --defringe 2 --clear-faint -o pod-ready.png

# Die-cut sticker with 10px white outline
npx -y github:RemoveZero-AI/removezero-mcp-server cut mascot.png --outline-width 10 --outline-color "#ffffff" -o sticker.png

# US Passport 2x2" tiled on a 4x6 300DPI print sheet (6 photos)
npx -y github:RemoveZero-AI/removezero-mcp-server cut portrait.jpg --preset us_passport --print-sheet 4x6_300dpi -o passport-sheet.jpg
```

---

## 4. Available Presets & `input.output` Schema

Canonical API docs: `https://removezero.com/api-docs` | OpenAPI 3.1: `https://removezero.com/openapi.json`

- **Endpoints**:
  - `POST https://removezero.com/api/v1/remove-background` (sync by default; add `Prefer: respond-async` for async `202 Accepted`)
  - `POST https://removezero.com/v1.0/removebg` (drop-in `remove.bg` v1.0 compatible REST endpoint accepting `X-Api-Key` and `multipart/form-data` `image_file`, `image_file_b64`, or `image_url`, returning raw PNG/JPEG/WebP binary by default or JSON with `Accept: application/json`)
  - `GET https://removezero.com/api/v1/requests/{id}` (poll async jobs)
  - `GET https://removezero.com/api/v1/quota` (check current plan, remaining quota, and reset timestamp)
- **Required `POST` Headers** (server-side only; browser `Origin` requests return `403 ORIGIN_DENIED`):
  - `Authorization: Bearer <REMOVEZERO_API_KEY>`
  - `Content-Type: application/json`
  - `Idempotency-Key: <1-128 ASCII chars>`
- **Request Body (`input.output` is optional)**:

```json
{
  "input": {
    "image_base64": "<standard Base64 JPG/PNG/WebP without data:image/... prefix>",
    "output": {
      "preset": "amazon",
      "format": "jpeg",
      "background": "#ffffff",
      "width": 2000,
      "height": 2000,
      "padding_ratio": 0.075,
      "fit": "subject",
      "quality": 85,
      "defringe": 0,
      "clear_faint_pixels": false,
      "outline_width": 0,
      "outline_color": "#ffffff",
      "print_sheet": "4x6_300dpi"
    }
  }
}
```

- **E-commerce Presets**: `amazon`, `ebay`, `walmart`, `shopify`, `etsy`, `google_merchant`, `tiktok_shop`, `woocommerce`
- **Passport / ID Presets**: `us_passport`, `eu_passport`, `eu_uk_jp_passport`, `cn_passport`, `in_passport`
- **Ratio Presets**: `square_1600`, `portrait_4_5`, `portrait_3_4`, `landscape_16_9`

---

## License

MIT © RemoveZero
