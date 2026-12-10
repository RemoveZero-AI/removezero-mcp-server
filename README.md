# `@removezero/mcp-server`

Zero-dependency **Model Context Protocol (MCP) server + CLI** for the [RemoveZero](https://removezero.com) Background Removal API.

- **Unified Free Pool**: Verified accounts include **30 free images/month** shared across web single-image tools, Batch (up to 15 images/run), and REST API (no daily cap, original resolution, no watermark, no credit card required) at `https://removezero.com/account/api-keys`.
- **Zero-cost post-processing built into the API**: E-commerce & passport `preset` shortcuts, POD edge `defringe`, anti-aliased 2D EDT sticker `outline`, and `4x6_300dpi` passport print sheets.
- **Zero runtime dependencies**: Pure Node.js 20+ (`fetch` + `stdio` JSON-RPC 2.0).

---

## 1. Quick Setup for Vibe Coding

### Cursor (`~/.cursor/mcp.json` or `.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "removezero": {
      "command": "npx",
      "args": ["-y", "@removezero/mcp-server"],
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
  -- npx -y @removezero/mcp-server
```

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
npx -y @removezero/mcp-server quota

# Amazon pure white 2000x2000 JPEG (85% subject fit)
npx -y @removezero/mcp-server cut product.jpg --preset amazon -o amazon-main.jpg

# POD t-shirt transparent PNG with 2px defringe + faint dust cleanup
npx -y @removezero/mcp-server cut graphic.png --defringe 2 --clear-faint -o pod-ready.png

# Die-cut sticker with 10px white outline
npx -y @removezero/mcp-server cut mascot.png --outline-width 10 --outline-color "#ffffff" -o sticker.png

# US Passport 2x2" tiled on a 4x6 300DPI print sheet (6 photos)
npx -y @removezero/mcp-server cut portrait.jpg --preset us_passport --print-sheet 4x6_300dpi -o passport-sheet.jpg
```

---

## 4. Available Presets

- **E-commerce**: `amazon`, `ebay`, `walmart`, `shopify`, `etsy`, `google_merchant`, `tiktok_shop`, `woocommerce`
- **Passport / ID**: `us_passport`, `eu_passport`, `cn_passport`, `in_passport`
- **Ratios**: `square_1600`, `portrait_4_5`, `portrait_3_4`, `landscape_16_9`

---

## License

MIT © RemoveZero
