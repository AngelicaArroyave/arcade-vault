// Hook PostToolUse: corre Prettier y ESLint sobre el archivo editado/creado.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const LINT_EXT = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);
const SKIP_DIRS = new Set([
  "node_modules",
  ".next",
  "out",
  "build",
  "references",
  ".git",
]);

let raw = "";
for await (const chunk of process.stdin) raw += chunk;

let input;
try {
  input = JSON.parse(raw);
} catch {
  process.exit(0);
}

const filePath = input?.tool_input?.file_path;
if (!filePath) process.exit(0);

const root = path.resolve(process.env.CLAUDE_PROJECT_DIR || process.cwd());
const file = path.resolve(filePath);
const rel = path.relative(root, file);

// Solo archivos dentro del proyecto, existentes y fuera de carpetas ignoradas.
if (rel.startsWith("..") || path.isAbsolute(rel)) process.exit(0);
if (!existsSync(file)) process.exit(0);
if (rel.split(path.sep).some((p) => SKIP_DIRS.has(p))) process.exit(0);

const run = (args) =>
  spawnSync("npx", args, {
    cwd: root,
    encoding: "utf8",
    shell: true,
  });

// 1. Prettier (ignora tipos desconocidos y respeta .prettierignore)
const pr = run(["prettier", "--write", "--ignore-unknown", `"${file}"`]);
if (pr.status !== 0) {
  process.stderr.write(`Prettier falló en ${rel}:\n${pr.stderr || pr.stdout}`);
  process.exit(2);
}

// 2. ESLint con autofix, solo para código
if (LINT_EXT.has(path.extname(file).toLowerCase())) {
  const es = run(["eslint", "--fix", `"${file}"`]);
  if (es.status !== 0) {
    process.stderr.write(
      `ESLint encontró errores en ${rel}:\n${es.stdout}${es.stderr}`,
    );
    process.exit(2);
  }
}

process.exit(0);
