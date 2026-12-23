#!/usr/bin/env node
/**
 * OPTIONAL local print bridge for automatic (silent) thermal printing.
 *
 * Why it exists: a website on Vercel cannot talk to a USB/network printer, and browsers
 * always show a print dialog. This small program runs on the restaurant's own computer,
 * asks your website for queued print jobs, and sends them straight to the printer.
 * It makes OUTBOUND requests only, so no ports need to be opened on your network.
 *
 * Requires Node 18+. No npm packages needed.
 *
 * Configure with environment variables:
 *   SITE_URL            e.g. https://your-restaurant.com
 *   PRINT_BRIDGE_TOKEN  same value as in Vercel
 *   PRINTER_MODE        "network" (default) | "file"
 *   PRINTER_HOST        network printer IP, e.g. 192.168.1.50   (network mode)
 *   PRINTER_PORT        default 9100                             (network mode)
 *   PRINTER_FILE        e.g. /dev/usb/lp0 (Linux) or \\.\\COM3    (file mode, USB/serial)
 *   PAPER_WIDTH_CHARS   default 42 (80mm). Use 32 for 58mm.
 *   POLL_SECONDS        default 3
 */
import net from "node:net";
import fs from "node:fs";

const SITE_URL = (process.env.SITE_URL ?? "").replace(/\/$/, "");
const TOKEN = process.env.PRINT_BRIDGE_TOKEN ?? "";
const MODE = process.env.PRINTER_MODE ?? "network";
const WIDTH = Number(process.env.PAPER_WIDTH_CHARS ?? 42);
const POLL_MS = Number(process.env.POLL_SECONDS ?? 3) * 1000;

if (!SITE_URL || !TOKEN) {
  console.error("Set SITE_URL and PRINT_BRIDGE_TOKEN first. See print-bridge/README.md");
  process.exit(1);
}

// ESC/POS: initialise, text, feed 4 lines, partial cut.
const INIT = Buffer.from([0x1b, 0x40]);
const FEED_AND_CUT = Buffer.from([0x0a, 0x0a, 0x0a, 0x0a, 0x1d, 0x56, 0x42, 0x00]);
const toBytes = (text) => Buffer.concat([INIT, Buffer.from(text.replace(/\u20a6/g, "N") + "\n", "latin1"), FEED_AND_CUT]);

function printBytes(bytes) {
  if (MODE === "file") {
    return new Promise((resolve, reject) =>
      fs.writeFile(process.env.PRINTER_FILE, bytes, (err) => (err ? reject(err) : resolve()))
    );
  }
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: process.env.PRINTER_HOST, port: Number(process.env.PRINTER_PORT ?? 9100) }, () => {
      socket.end(bytes);
    });
    socket.setTimeout(8000, () => socket.destroy(new Error("Printer connection timed out")));
    socket.on("close", (hadError) => (hadError ? undefined : resolve()));
    socket.on("error", reject);
  });
}

const headers = { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" };

async function report(id, status, error) {
  await fetch(`${SITE_URL}/api/bridge/jobs/${id}`, { method: "POST", headers, body: JSON.stringify({ status, error }) }).catch(() => {});
}

async function tick() {
  try {
    const res = await fetch(`${SITE_URL}/api/bridge/jobs?width=${WIDTH}`, { headers });
    if (res.status === 401) return console.error("Unauthorized: check PRINT_BRIDGE_TOKEN");
    if (!res.ok) return;
    for (const job of await res.json()) {
      try {
        await printBytes(toBytes(job.text));
        await report(job.id, "PRINTED");
        console.log(new Date().toLocaleTimeString(), "printed", job.type);
      } catch (e) {
        await report(job.id, "FAILED", String(e.message ?? e).slice(0, 200));
        console.error("Print failed:", e.message);
      }
    }
  } catch (e) {
    console.error("Cannot reach website:", e.message);
  }
}

console.log(`Print bridge running. Polling ${SITE_URL} every ${POLL_MS / 1000}s (${MODE} mode).`);
setInterval(tick, POLL_MS);
tick();
