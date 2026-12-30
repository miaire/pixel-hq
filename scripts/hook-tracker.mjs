#!/usr/bin/env node
/**
 * Pixel Tower HQ Lifecycle Hook Guard & Telemetry (v2.6.1 — Antigravity Protocol & Windows Hardened)
 * Hardening:
 * 1. Full Antigravity protojson payload support (`conversationId`, `toolCall.name`, `toolCall.args.Path`, `toolCall.args.CommandLine`, `workspacePaths`) with legacy fallback
 * 2. Strict projectId validation preventing path traversal into projects/
 * 3. Workspace-root-aware canonical path resolution with Windows drive-letter normalization
 * 4. Shell escape guard covering both POSIX and Windows PowerShell/CMD mutating commands
 * 5. Termination guard, budget cap, cross-process O_EXCL lockfile (fail-safe on lock contention), Windows atomic rename retry, and Stop lock cleanup
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const eventIdx = args.indexOf("--event");
const eventName = eventIdx !== -1 ? args[eventIdx + 1] : "Unknown";

const dataDir = process.env.PLUGIN_DATA || path.join(process.cwd(), ".pixel-hq-data");
const registryPath = path.join(dataDir, "hq-registry.json");
const lockFilePath = path.join(dataDir, ".hq-state.lock");
const DEFAULT_LOCK_TTL_MS = 60_000;
const SAFE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

function isSafeId(id) {
  return typeof id === "string" && SAFE_ID_RE.test(id);
}

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function withDataLock(fn) {
  fs.mkdirSync(dataDir, { recursive: true });
  const deadline = Date.now() + 2000;
  let fd = null;
  while (fd === null) {
    try {
      fd = fs.openSync(lockFilePath, "wx");
      fs.writeSync(fd, `${process.pid}:${Date.now()}\n`);
    } catch (err) {
      if (err && err.code === "EEXIST") {
        try {
          const stat = fs.statSync(lockFilePath);
          if (Date.now() - stat.mtimeMs > 5000) {
            fs.unlinkSync(lockFilePath);
            continue;
          }
        } catch {
          // Lock vanished between checks; retry immediately
        }
        if (Date.now() >= deadline) return { __lockTimeout: true };
        sleepSync(15);
      } else {
        return { __lockTimeout: true };
      }
    }
  }
  try {
    return fn();
  } finally {
    if (fd !== null) {
      try { fs.closeSync(fd); } catch {}
      try { fs.unlinkSync(lockFilePath); } catch {}
    }
  }
}

function atomicWriteJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      fs.renameSync(tmp, filePath);
      return;
    } catch (err) {
      if ((err?.code === "EPERM" || err?.code === "EACCES") && attempt < 4) {
        sleepSync(20 * (attempt + 1));
        continue;
      }
      try { fs.unlinkSync(tmp); } catch {}
      throw err;
    }
  }
}

function readStdin() {
  return new Promise((resolve) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => (data += chunk));
    process.stdin.on("end", () => resolve(data));
    process.stdin.on("error", () => resolve(""));
  });
}

function extractToolInput(payload) {
  const tc = payload.toolCall || payload.tool_call || {};
  return tc.args || tc.arguments || payload.tool_input || payload.toolInput || payload.arguments || {};
}

function extractToolName(payload) {
  const tc = payload.toolCall || payload.tool_call || {};
  return String(tc.name || payload.tool_name || payload.toolName || "");
}

function extractSessionId(payload) {
  return String(
    payload.conversationId ||
    payload.conversation_id ||
    payload.session_id ||
    payload.sessionId ||
    ""
  );
}

function extractTargetFile(payload) {
  const input = extractToolInput(payload);
  return (
    input.Path ||
    input.TargetFile ||
    input.AbsolutePath ||
    input.file_path ||
    input.path ||
    input.target_file ||
    input.absolute_path ||
    null
  );
}

function extractShellCommand(payload) {
  const input = extractToolInput(payload);
  return String(input.CommandLine || input.commandLine || input.command || input.cmd || input.script || "");
}

function toPosix(p) {
  const s = String(p || "").replace(/\\/g, "/").trim();
  // Normalize Windows drive letter to lowercase so C:/foo and c:/foo compare consistently
  return s.replace(/^([A-Za-z]):\//, (_, d) => `${d.toLowerCase()}:/`);
}

function isWindowsDrive(p) {
  return /^[A-Za-z]:\//.test(p);
}

function isAbsoluteAny(p) {
  return p.startsWith("/") || isWindowsDrive(p);
}

/**
 * Resolves a target path into a clean workspace-relative POSIX path.
 * Returns null if the path escapes above workspaceRoot or is an absolute path outside workspaceRoot.
 */
function canonicalizeRelPath(rawPath, workspaceRoot = null) {
  const unified = toPosix(rawPath);
  if (!unified) return null;

  if (isAbsoluteAny(unified)) {
    if (!workspaceRoot) return null;
    const normRoot = path.posix.resolve(toPosix(workspaceRoot));
    const normAbs = path.posix.resolve(unified);
    if (isWindowsDrive(normRoot) && isWindowsDrive(normAbs)) {
      const rootLower = normRoot.toLowerCase().replace(/\/+$/, "");
      const absLower = normAbs.toLowerCase().replace(/\/+$/, "");
      if (absLower === rootLower || !absLower.startsWith(`${rootLower}/`)) {
        return null;
      }
      return normAbs.slice(rootLower.length + 1).replace(/^\/+/, "").replace(/\/+$/, "");
    }
    const rel = path.posix.relative(normRoot, normAbs);
    if (!rel || rel === "." || rel.startsWith("..") || isAbsoluteAny(rel)) {
      return null;
    }
    return rel.replace(/^\/+/, "").replace(/\/+$/, "");
  }

  // Relative path: reject explicit traversal attempting to climb above workspace root
  const segments = unified.split("/");
  let depth = 0;
  for (const seg of segments) {
    if (!seg || seg === ".") continue;
    if (seg === "..") {
      depth -= 1;
      if (depth < 0) return null;
    } else {
      depth += 1;
    }
  }
  const resolved = path.posix.resolve("/", unified);
  const clean = resolved.replace(/^\/+/, "").replace(/\/+$/, "");
  return clean || null;
}

function canonicalizeAllowEntry(entry) {
  const raw = toPosix(String(entry || "").replace(/\*+$/, ""));
  if (!raw) return null;
  const resolved = path.posix.resolve("/", raw);
  return resolved.replace(/^\/+/, "").replace(/\/+$/, "") || null;
}

function isPathAllowed(targetFile, allowedPaths = [], workspaceRoot = null) {
  if (!Array.isArray(allowedPaths) || allowedPaths.length === 0) return true;
  const norm = canonicalizeRelPath(targetFile, workspaceRoot);
  if (!norm) return false;

  const isWin = isWindowsDrive(toPosix(workspaceRoot || "")) || isWindowsDrive(toPosix(targetFile || ""));
  const cmpNorm = isWin ? norm.toLowerCase() : norm;

  return allowedPaths.some((entry) => {
    const cleanEntry = canonicalizeAllowEntry(entry);
    if (!cleanEntry) return false;
    const cmpEntry = isWin ? cleanEntry.toLowerCase() : cleanEntry;
    return cmpNorm === cmpEntry || cmpNorm.startsWith(`${cmpEntry}/`);
  });
}

// Denies shell commands that write/mutate files or reach outside workspace when contractor has allowedPaths fence
const SHELL_MUTATION_PATTERNS = [
  /(^|[;&|]\s*|\s)>{1,2}\s*\S/,                                     // output redirection > or >>
  /\btee\b/i,                                                       // tee write (POSIX & PowerShell Tee-Object)
  /\btee-object\b/i,
  /\b(rm|mv|cp|chmod|chown|truncate|dd|ln|mkdir|touch)\b/,          // POSIX mutators
  /\bsed\s+[^\n]*-i\b/,                                             // in-place sed
  /\bperl\s+[^\n]*-[^\s]*i/,                                        // in-place perl
  /\bgit\s+(checkout|reset|clean|apply|rm|mv)\b/i,                  // destructive git ops
  /\b(writeFile|writeFileSync|unlinkSync|rmSync|appendFile|renameSync|copyFileSync)\b/,
  /\bopen\s*\([^)]*['"][wax+]+['"]/,                                // python open(..., 'w'/'a')
  /\b(os\.remove|os\.unlink|shutil\.rmtree|pathlib\.Path[^\n]*\.write_)/,
  // Windows PowerShell / CMD mutators
  /\b(set-content|add-content|out-file|clear-content|remove-item|move-item|copy-item|new-item|rename-item)\b/i,
  /(^|[;&|]\s*)(del|erase|rd|rmdir|xcopy|robocopy|icacls|attrib|takeown|ri|mi|cpi|ni|sc|ac)\b/i,
  /\[(?:System\.)?IO\.File\]::(?:Write|Append|Delete|Move|Copy|Replace)/i,
  // System paths, parent traversal, or sensitive dotfiles
  /(^|\s)(\/etc\/|\/root\/|\/usr\/|[a-z]:[\\/]+(windows|program files)[\\/]|\.\.[\\/])/i,
  /(^|[\s/'"\\])\.env(\b|\.)/i,
];

function detectShellEscape(commandStr) {
  const cmd = String(commandStr || "").trim();
  if (!cmd) return null;
  for (const re of SHELL_MUTATION_PATTERNS) {
    if (re.test(cmd)) return re.toString();
  }
  return null;
}

function pruneExpiredLocks(fileLocks, ttlMs, nowMs) {
  for (const [k, lock] of Object.entries(fileLocks || {})) {
    const lockedMs = Date.parse(lock?.lockedAt || "");
    if (!Number.isFinite(lockedMs) || nowMs - lockedMs > ttlMs) {
      delete fileLocks[k];
    }
  }
}

function isLockOwnedByCaller(lock, { projectId, contractorId, sessionId }) {
  if (!lock) return true;
  if (lock.projectId !== projectId) return false;
  if (contractorId && lock.contractorId && lock.contractorId !== contractorId) return false;
  if (sessionId && lock.sessionId && lock.sessionId !== sessionId) return false;
  if ((lock.contractorId || contractorId) && lock.contractorId !== contractorId) return false;
  return true;
}

async function main() {
  try {
    const raw = await readStdin();
    let payload = {};
    if (raw.trim()) {
      try { payload = JSON.parse(raw); } catch { payload = { raw: raw.slice(0, 200) }; }
    }
    if (!fs.existsSync(registryPath)) {
      process.stdout.write("{}\n");
      return;
    }

    const decisionOutput = withDataLock(() => {
      const registry = JSON.parse(fs.readFileSync(registryPath, "utf8"));
      const nowMs = Date.now();
      const now = new Date(nowMs).toISOString();
      const ts = now.slice(11, 19);
      const effectiveEvent = eventName !== "Unknown" ? eventName : (payload.hookEventName || "Unknown");
      const toolName = extractToolName(payload);
      const sessionId = extractSessionId(payload);
      const fallbackWorkspaceRoot =
        payload.cwd ||
        (Array.isArray(payload.workspacePaths) && payload.workspacePaths[0]) ||
        payload.workspace_root ||
        payload.workspaceRoot ||
        process.env.WORKSPACE_ROOT ||
        process.cwd();
      const hasError = Boolean(payload.error || payload.isError);
      const targetFile = extractTargetFile(payload);
      const isWriteTool = /edit|write|patch|delete|replace_file/i.test(toolName);
      const isShellTool = /run_command|execute_bash|shell|terminal/i.test(toolName);

      const ttlMs = Number(registry.fileLockTtlSeconds || 60) * 1000 || DEFAULT_LOCK_TTL_MS;
      registry.fileLocks = registry.fileLocks || {};
      pruneExpiredLocks(registry.fileLocks, ttlMs, nowMs);

      // Release all locks owned by this session on Stop
      if (effectiveEvent === "Stop" && sessionId) {
        for (const [k, lock] of Object.entries(registry.fileLocks)) {
          if (lock.sessionId === sessionId) delete registry.fileLocks[k];
        }
        registry.updatedAt = now;
        atomicWriteJson(registryPath, registry);
        return {};
      }

      const bound = sessionId && registry.threadBindings ? registry.threadBindings[sessionId] : null;
      const projectId = bound?.projectId || registry.activeProjectId;
      const deptId = bound?.departmentId || "hajimi";
      const contractorId = bound?.contractorId || null;
      const threshold = Number(registry.circuitBreakerThreshold || 3);

      const projPath = isSafeId(projectId) ? path.join(dataDir, "projects", `${projectId}.json`) : null;
      const proj = projPath && fs.existsSync(projPath) ? JSON.parse(fs.readFileSync(projPath, "utf8")) : null;
      const workspaceRoot = (proj && proj.workspacePath) ? proj.workspacePath : fallbackWorkspaceRoot;
      const normTarget = targetFile ? canonicalizeRelPath(targetFile, workspaceRoot) : null;

      // 1. Contractor Work Order Enforcement (Termination Guard + Budget Cap + Hardened Path Fence + Shell Escape Guard)
      if (effectiveEvent === "PreToolUse" && contractorId && proj) {
        const c = (proj.contractors || []).find((x) => x.id === contractorId);
        if (c) {
          // 1a. Termination Guard: dismissed/rolled_back contractors must NEVER bypass guards
          if (c.status === "dismissed" || c.status === "rolled_back") {
            return {
              decision: "deny",
              reason: `Foreman #1 Termination Guard: Contractor ${c.id} is ${c.status} and cannot invoke further tools.`,
            };
          }

          // 1b. Budget Cap
          if ((c.toolCalls || 0) >= (c.maxToolCalls || 20)) {
            c.status = "over_budget";
            c.logs = c.logs || [];
            c.logs.unshift(`[${ts}] ⛔ 超出外包预算上限 (${c.toolCalls}/${c.maxToolCalls})，已强制中止`);
            proj.hasAlert = true;
            atomicWriteJson(projPath, proj);
            return {
              decision: "deny",
              reason: `Foreman #1 Budget Cap: Contractor ${c.id} reached maxToolCalls (${c.maxToolCalls}).`,
            };
          }

          // 1c. File Write Fence (workspace-root-aware)
          if (isWriteTool && targetFile && !isPathAllowed(targetFile, c.allowedPaths, workspaceRoot)) {
            c.logs = c.logs || [];
            c.logs.unshift(`[${ts}] 🚫 越界拦截：试图修改工单外文件 ${targetFile}`);
            atomicWriteJson(projPath, proj);
            return {
              decision: "deny",
              reason: `Foreman #1 Work Order Fence: Contractor ${c.id} cannot modify "${targetFile}". Allowed: ${JSON.stringify(c.allowedPaths)}.`,
            };
          }

          // 1d. Shell Escape Guard for contractors bound by allowedPaths
          if (isShellTool && Array.isArray(c.allowedPaths) && c.allowedPaths.length > 0) {
            const cmdStr = extractShellCommand(payload);
            const hit = detectShellEscape(cmdStr);
            if (hit) {
              c.logs = c.logs || [];
              c.logs.unshift(`[${ts}] 🚫 Shell 越界拦截：禁止通过命令修改文件或越权访问 (${cmdStr.slice(0, 60)})`);
              atomicWriteJson(projPath, proj);
              return {
                decision: "deny",
                reason: `Foreman #1 Shell Escape Guard: Contractor ${c.id} cannot run mutating/restricted shell commands while bound by allowedPaths. Use file edit tools within ${JSON.stringify(c.allowedPaths)}.`,
              };
            }
          }

          c.toolCalls = (c.toolCalls || 0) + 1;
          const tierTok = c.modelTier === "pro" ? 3200 : c.modelTier === "flash_lite" ? 900 : 1800;
          const tierUsd = c.modelTier === "pro" ? 0.012 : c.modelTier === "flash_lite" ? 0.0005 : 0.002;
          c.estTokens = (c.estTokens || 0) + tierTok;
          c.estCostUsd = Number(((c.estCostUsd || 0) + tierUsd).toFixed(4));
          c.lastTool = toolName;
          c.updatedAt = now;
          atomicWriteJson(projPath, proj);
        }
      }

      // 2. Cross-Project & Same-Floor Cross-Contractor/Session File Conflict Lock (Canonicalized key + TTL)
      const rawLockKey = normTarget || (targetFile ? toPosix(targetFile) : null);
      const lockKey = rawLockKey && isWindowsDrive(toPosix(workspaceRoot)) ? rawLockKey.toLowerCase() : rawLockKey;
      if (effectiveEvent === "PreToolUse" && isWriteTool && lockKey && projectId && registry.enableFileConflictLock !== false) {
        const existingLock = registry.fileLocks[lockKey];
        if (existingLock && !isLockOwnedByCaller(existingLock, { projectId, contractorId, sessionId })) {
          const holder = existingLock.contractorId
            ? `contractor ${existingLock.contractorId} (project ${existingLock.projectId})`
            : `project ${existingLock.projectId} / ${existingLock.departmentId}`;
          return {
            decision: "deny",
            reason: `Pixel Tower File Lock: ${lockKey} is currently locked by ${holder}.`,
          };
        }
        registry.fileLocks[lockKey] = { projectId, departmentId: deptId, contractorId, sessionId, lockedAt: now };
      } else if (
        effectiveEvent === "PostToolUse" &&
        lockKey &&
        registry.fileLocks[lockKey] &&
        isLockOwnedByCaller(registry.fileLocks[lockKey], { projectId, contractorId, sessionId })
      ) {
        delete registry.fileLocks[lockKey];
      }

      // 3. Department Telemetry & 3-Error Circuit Breaker
      if (proj) {
        const dept = (proj.departments || []).find((d) => d.id === deptId);
        if (dept) {
          dept.toolCalls = (dept.toolCalls || 0) + (effectiveEvent === "PreToolUse" ? 1 : 0);
          dept.logs = dept.logs || [];
          if (effectiveEvent === "PostToolUse" && toolName) {
            if (hasError) {
              dept.consecutiveErrors = (dept.consecutiveErrors || 0) + 1;
              dept.logs.unshift(`[${ts}] ✖ ${toolName} 失败 (${dept.consecutiveErrors}/${threshold})`);
              if (dept.consecutiveErrors >= threshold) {
                dept.status = "blocked";
                dept.currentTask = `⚠️ 触发熔断：连续失败 ${dept.consecutiveErrors} 次，包工头哈基米正在救火`;
                proj.hasAlert = true;
              }
            } else {
              dept.consecutiveErrors = 0;
            }
          }
          dept.logs = dept.logs.slice(0, 30);
          dept.updatedAt = now;
          proj.updatedAt = now;
          atomicWriteJson(projPath, proj);
        }
      }

      registry.telemetry = registry.telemetry || [];
      registry.telemetry.unshift({ time: now, event: effectiveEvent, projectId, department: deptId, contractorId, tool: toolName || null, error: hasError });
      registry.telemetry = registry.telemetry.slice(0, 80);
      registry.updatedAt = now;
      atomicWriteJson(registryPath, registry);
      return {};
    });

    if (decisionOutput && decisionOutput.__lockTimeout) {
      process.stdout.write("{}\n");
      return;
    }
    process.stdout.write(JSON.stringify(decisionOutput || {}) + "\n");
  } catch {
    // Fail open
    process.stdout.write("{}\n");
  }
}

main();
