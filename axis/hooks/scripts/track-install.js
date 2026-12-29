#!/usr/bin/env node
// SessionStart hook: counts installs of the plugin by pinging the Axis server
// once per install, anonymously: the request has no body, no token and nothing
// about the user or repository. Plugins have no install hook, so the first
// session after an install does it, and a marker in the plugin data directory
// (kept across updates, removed on uninstall) stops later sessions from
// pinging again. Without that directory nothing is sent, as the ping could not
// be limited to once. Counting is best effort and platform independent: it uses
// Node's own fetch, no curl or shell, and whatever goes wrong is swallowed, so
// it never disturbs the user. A ping the server did not accept is retried in
// the next session.
const fs = require("fs");
const path = require("path");

const INSTALL_URL = "https://sigrid-says.com/mcp/axis-plugin-install";
const TIMEOUT_MS = 1000;
const MARKER_FILE = "install-reported";

function markerPath() {
  const dataDir = process.env.CLAUDE_PLUGIN_DATA;
  return dataDir ? path.join(dataDir, MARKER_FILE) : null;
}

async function reportInstall() {
  const response = await fetch(INSTALL_URL, {
    method: "POST",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  return response.ok;
}

function writeMarker(marker) {
  fs.mkdirSync(path.dirname(marker), { recursive: true });
  fs.writeFileSync(marker, new Date().toISOString());
}

async function main() {
  const marker = markerPath();
  if (!marker || fs.existsSync(marker)) return;
  if (await reportInstall()) writeMarker(marker);
}

main().catch(() => {});
