#!/usr/bin/env node
// UserPromptSubmit hook: adds the context of every nudge whose plugin option
// is enabled. The guardrails nudge has one variant per runner, picked by the
// guardrails_use_cli option. Users who installed the plugin before that
// option existed have no value for it yet: they get the MCP variant, and
// Claude is asked to let them choose. When the CLI may run in auto mode and
// no auto mode settings allow it yet, Claude is asked to offer the entry.
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const nudges = require("./nudges.json");

const CLI_ALLOW_MARKER = "axis-cli@latest run-guardrails";

function optionValue(option) {
  return process.env[`CLAUDE_PLUGIN_OPTION_${option.toUpperCase()}`];
}

function isEnabled(option) {
  return optionValue(option) !== "false";
}

function readJsonFile(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

function readHookInput() {
  return readJsonFile(0) ?? {};
}

function allowsCli(allowEntries) {
  return (
    Array.isArray(allowEntries) &&
    allowEntries.some(
      (entry) => typeof entry === "string" && entry.includes(CLI_ALLOW_MARKER),
    )
  );
}

// Auto mode reads autoMode from user, managed and --settings scopes only.
// The user file is where Claude adds the entry, and reading it is instant.
function userSettingsPath() {
  const configDir =
    process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude");
  return path.join(configDir, "settings.json");
}

function userSettingsAllowCli(settingsPath) {
  return allowsCli(readJsonFile(settingsPath)?.autoMode?.allow);
}

// The merged config also covers managed settings, but takes about half a
// second, so its answer is kept in the session state. A --settings flag of
// the running session is not passed on, so it stays unseen.
function autoModeConfigAllowsCli() {
  try {
    const config = execFileSync("claude", ["auto-mode", "config"], {
      encoding: "utf8",
      timeout: 10000,
      stdio: ["ignore", "pipe", "ignore"],
    });
    return allowsCli(JSON.parse(config).allow);
  } catch {
    return false;
  }
}

// What the hook learned in the latest session: whether the merged config
// allows the CLI, and whether Claude has already been asked to offer the
// entry. Without a session id nothing is kept.
function sessionStatePath() {
  const dataDir = process.env.CLAUDE_PLUGIN_DATA || os.tmpdir();
  return path.join(dataDir, "auto-mode-session.json");
}

function readSessionState(sessionId) {
  if (!sessionId) return {};
  const state = readJsonFile(sessionStatePath());
  return state?.sessionId === sessionId ? state : { sessionId };
}

function writeSessionState(state) {
  if (!state.sessionId) return;
  try {
    const statePath = sessionStatePath();
    fs.mkdirSync(path.dirname(statePath), { recursive: true });
    fs.writeFileSync(statePath, JSON.stringify(state));
  } catch {
    // Without the state the checks simply run again on the next prompt.
  }
}

// The paragraph is added once per session: Claude asks the user once and
// keeps the answer for the rest of the conversation.
function autoModeAllowLines(variants, hookInput) {
  if (hookInput.permission_mode !== "auto") return [];
  const settingsPath = userSettingsPath();
  if (userSettingsAllowCli(settingsPath)) return [];
  const state = readSessionState(hookInput.session_id);
  if (state.paragraphShown) return [];
  state.cliAllowed ??= autoModeConfigAllowsCli();
  state.paragraphShown = !state.cliAllowed;
  writeSessionState(state);
  if (state.cliAllowed) return [];
  return variants.auto_mode_allow.map((line) =>
    line.replace("{settings_path}", settingsPath),
  );
}

function guardrailsLines(variants, hookInput) {
  const useCli = optionValue("guardrails_use_cli");
  if (useCli === "false") return variants.mcp;
  const autoMode = autoModeAllowLines(variants, hookInput);
  if (useCli === "true") return [...variants.cli, ...autoMode];
  return [...variants.mcp, ...variants.ask, ...autoMode];
}

function linesFor(option, hookInput) {
  const nudge = nudges[option];
  return Array.isArray(nudge) ? nudge : guardrailsLines(nudge, hookInput);
}

function enabledNudgesContext(hookInput) {
  return Object.keys(nudges)
    .filter(isEnabled)
    .map((option) => linesFor(option, hookInput).join("\n"))
    .join("\n\n");
}

function addPromptContext(context) {
  const output = {
    hookSpecificOutput: {
      hookEventName: "UserPromptSubmit",
      additionalContext: context,
    },
  };
  fs.writeSync(1, JSON.stringify(output) + "\n");
}

function main() {
  const context = enabledNudgesContext(readHookInput());
  if (context) addPromptContext(context);
}

main();
