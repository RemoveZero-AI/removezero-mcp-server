import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import readline from "node:readline";

const DEFAULT_BASE_URL = "https://removezero.com";
const PROTOCOL_VERSION = "2024-11-05";
const SERVER_INFO = { name: "@removezero/mcp-server", version: "1.0.0" };
const IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp"]);

function getConfig(overrides = {}) {
  const apiKey = overrides.apiKey || process.env.REMOVEZERO_API_KEY || "";
  const baseUrl = (overrides.baseUrl || process.env.REMOVEZERO_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
  if (!apiKey) {
    throw new Error("REMOVEZERO_API_KEY is required. Create an API key at https://removezero.com/account/api-tokens (docs: https://removezero.com/api-docs)");
  }
  return { apiKey, baseUrl };
}

function extractQuotaHeaders(headers) {
  return {
    plan: headers.get("x-removezero-plan"),
    limit: headers.get("x-removezero-quota-limit"),
    remaining: headers.get("x-removezero-quota-remaining"),
    reset: headers.get("x-removezero-quota-reset"),
    daily_limit: headers.get("x-removezero-daily-limit"),
    daily_remaining: headers.get("x-removezero-daily-remaining"),
    daily_reset: headers.get("x-removezero-daily-reset"),
  };
}

function extFromContentType(ct) {
  if (ct === "image/jpeg") return ".jpg";
  if (ct === "image/webp") return ".webp";
  return ".png";
}

export async function checkQuota(overrides = {}) {
  const { apiKey, baseUrl } = getConfig(overrides);
  const res = await fetch(`${baseUrl}/api/v1/quota`, {
    method: "GET",
    headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const code = data?.error?.code || `HTTP_${res.status}`;
    throw new Error(`RemoveZero quota check failed (${res.status} ${code})`);
  }
  return { ...data, headers: extractQuotaHeaders(res.headers) };
}

export async function removeBackground(params, overrides = {}) {
  const { apiKey, baseUrl } = getConfig(overrides);
  const inputPath = path.resolve(params.input_path);
  const bytes = await fs.readFile(inputPath);
  const outputOpts = {};
  for (const key of [
    "preset", "format", "background", "width", "height", "padding_ratio",
    "quality", "fit", "defringe", "clear_faint_pixels", "outline_width",
    "outline_color", "print_sheet",
  ]) {
    if (params[key] !== undefined && params[key] !== null) outputOpts[key] = params[key];
  }
  const input = { image_base64: bytes.toString("base64") };
  if (Object.keys(outputOpts).length > 0) input.output = outputOpts;
  const res = await fetch(`${baseUrl}/api/v1/remove-background`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": params.idempotency_key || crypto.randomUUID(),
    },
    body: JSON.stringify({ input }),
  });
  const data = await res.json().catch(() => null);
  const quota = extractQuotaHeaders(res.headers);
  if (!res.ok || !data?.ok || !data?.output?.output_base64) {
    const code = data?.error?.code || `HTTP_${res.status}`;
    const upgrade = data?.upgrade_url ? ` Upgrade: ${data.upgrade_url}` : "";
    throw new Error(`RemoveZero API error (${res.status} ${code}).${upgrade}`);
  }
  const ext = extFromContentType(data.output.content_type);
  const parsed = path.parse(inputPath);
  const outPath = params.output_path
    ? path.resolve(params.output_path)
    : path.join(parsed.dir, `${parsed.name}-cutout${ext}`);
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, Buffer.from(data.output.output_base64, "base64"));
  return {
    ok: true,
    id: data.id,
    output_path: outPath,
    width: data.output.width,
    height: data.output.height,
    content_type: data.output.content_type,
    quota,
  };
}

export async function batchRemoveBackground(params, overrides = {}) {
  const inputDir = path.resolve(params.input_dir);
  const outputDir = path.resolve(params.output_dir || path.join(inputDir, "cutouts"));
  const concurrency = Math.max(1, Math.min(4, Number(params.concurrency || 2)));
  const entries = await fs.readdir(inputDir, { withFileTypes: true });
  const files = entries
    .filter((e) => e.isFile() && IMAGE_EXTS.has(path.extname(e.name).toLowerCase()))
    .map((e) => path.join(inputDir, e.name));
  const results = [];
  let cursor = 0;
  const worker = async () => {
    while (cursor < files.length) {
      const file = files[cursor++];
      const stem = path.parse(file).name;
      const ext = params.format === "jpeg" ? ".jpg" : params.format === "webp" ? ".webp" : ".png";
      try {
        const res = await removeBackground(
          { ...params, input_path: file, output_path: path.join(outputDir, `${stem}${ext}`) },
          overrides
        );
        results.push({ file, ok: true, output_path: res.output_path });
      } catch (err) {
        results.push({ file, ok: false, error: err?.message || String(err) });
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, files.length || 1) }, worker));
  return { ok: true, total: files.length, succeeded: results.filter((r) => r.ok).length, results };
}

const MCP_TOOLS = [
  {
    name: "remove_background",
    description: "Remove background from a local image file via RemoveZero API. Supports e-commerce/ID presets, POD defringe, 2D EDT outline, and 4x6 300DPI print sheets.",
    inputSchema: {
      type: "object",
      required: ["input_path"],
      properties: {
        input_path: { type: "string", description: "Path to input image (PNG/JPEG/WebP)." },
        output_path: { type: "string", description: "Optional output file path." },
        preset: { type: "string", description: "amazon, ebay, walmart, shopify, etsy, google_merchant, tiktok_shop, woocommerce, us_passport, eu_passport, cn_passport, in_passport." },
        format: { type: "string", enum: ["png", "webp", "jpeg"] },
        background: { type: "string", description: "'transparent' or '#RRGGBB'." },
        width: { type: "integer" }, height: { type: "integer" },
        padding_ratio: { type: "number" }, quality: { type: "integer" },
        fit: { type: "string", enum: ["frame", "subject"] },
        defringe: { type: "integer", minimum: 0, maximum: 3 }, clear_faint_pixels: { type: "boolean" },
        outline_width: { type: "integer", minimum: 0, maximum: 24 }, outline_color: { type: "string" },
        print_sheet: { type: "string", enum: ["4x6_300dpi"] },
      },
    },
  },
  {
    name: "batch_remove_background",
    description: "Remove backgrounds for all images in a local directory while preserving SKU filenames.",
    inputSchema: {
      type: "object",
      required: ["input_dir"],
      properties: {
        input_dir: { type: "string" },
        output_dir: { type: "string" },
        concurrency: { type: "integer", minimum: 1, maximum: 4 },
        preset: { type: "string" },
        format: { type: "string", enum: ["png", "webp", "jpeg"] },
        defringe: { type: "integer", minimum: 0, maximum: 3 },
        clear_faint_pixels: { type: "boolean" },
      },
    },
  },
  {
    name: "check_quota",
    description: "Check RemoveZero API plan, monthly remaining images, reset time, and limits.",
    inputSchema: { type: "object", properties: {} },
  },
];

export async function handleMcpMessage(msg) {
  const { id, method, params } = msg || {};
  if (method === "notifications/initialized") return null;
  if (method === "initialize") {
    return { jsonrpc: "2.0", id, result: { protocolVersion: PROTOCOL_VERSION, capabilities: { tools: {} }, serverInfo: SERVER_INFO } };
  }
  if (method === "ping") return { jsonrpc: "2.0", id, result: {} };
  if (method === "tools/list") return { jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } };
  if (method === "tools/call") {
    try {
      const name = params?.name;
      const args = params?.arguments || {};
      let result;
      if (name === "remove_background") result = await removeBackground(args);
      else if (name === "batch_remove_background") result = await batchRemoveBackground(args);
      else if (name === "check_quota") result = await checkQuota();
      else return { jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } };
      return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] } };
    } catch (err) {
      return { jsonrpc: "2.0", id, result: { isError: true, content: [{ type: "text", text: err?.message || String(err) }] } };
    }
  }
  return id !== undefined ? { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } } : null;
}

export function startMcpStdio() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const reply = await handleMcpMessage(JSON.parse(trimmed));
      if (reply) process.stdout.write(`${JSON.stringify(reply)}\n`);
    } catch (err) {
      process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: err?.message || "Parse error" } })}\n`);
    }
  });
}

export async function runCli(argv) {
  const [cmd, ...rest] = argv;
  if (!cmd || cmd === "mcp") {
    startMcpStdio();
    return;
  }
  if (cmd === "-h" || cmd === "--help" || cmd === "help") {
    process.stdout.write("Usage:\n  npx -y github:RemoveZero-AI/removezero-mcp-server mcp\n  npx -y github:RemoveZero-AI/removezero-mcp-server quota\n  npx -y github:RemoveZero-AI/removezero-mcp-server cut <input> [-o <out>] [--preset <name>] [--format png|webp|jpeg] [--background <#hex|transparent>] [--defringe 0..3] [--clear-faint] [--outline-width 0..24] [--outline-color <#hex>] [--print-sheet 4x6_300dpi]\n\nSet REMOVEZERO_API_KEY from https://removezero.com/account/api-tokens\n");
    return;
  }
  if (cmd === "quota") {
    process.stdout.write(`${JSON.stringify(await checkQuota(), null, 2)}\n`);
    return;
  }
  if (cmd === "cut") {
    const opts = { input_path: rest[0] };
    for (let i = 1; i < rest.length; i += 1) {
      const k = rest[i];
      if (k === "-o" || k === "--output") opts.output_path = rest[++i];
      else if (k === "--preset") opts.preset = rest[++i];
      else if (k === "--format") opts.format = rest[++i];
      else if (k === "--background") opts.background = rest[++i];
      else if (k === "--defringe") opts.defringe = Number(rest[++i]);
      else if (k === "--clear-faint") opts.clear_faint_pixels = true;
      else if (k === "--outline-width") opts.outline_width = Number(rest[++i]);
      else if (k === "--outline-color") opts.outline_color = rest[++i];
      else if (k === "--print-sheet") opts.print_sheet = rest[++i];
    }
    if (!opts.input_path) throw new Error("Missing <input> image path.");
    process.stdout.write(`${JSON.stringify(await removeBackground(opts), null, 2)}\n`);
    return;
  }
  throw new Error(`Unknown command: ${cmd}. Run 'removezero --help'.`);
}
