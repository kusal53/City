
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const windows = process.platform === "win32";
const binary = windows ? "php.exe" : "php";

const fallbacks = windows
  ? ["C:/xampp/php", "C:/wamp64/bin/php", "C:/laragon/bin/php", "C:/php", "C:/tools/php"]
  : ["/usr/local/bin", "/usr/bin", "/opt/homebrew/bin"];

function findPhp() {
  const dirs = [...(process.env.PATH ?? "").split(path.delimiter), ...fallbacks];

  for (const dir of dirs) {
    if (!dir) continue;
    const candidate = path.join(dir.replace(/^"|"$/g, ""), binary);
    if (existsSync(candidate)) return candidate;
  }

  return null;
}

const php = findPhp();

if (!php) {
  console.error("Could not find PHP. Install XAMPP, or add your PHP folder to PATH.");
  process.exit(1);
}

const child = spawn(php, process.argv.slice(2), { stdio: "inherit" });

child.on("error", (error) => {
  console.error(`Could not start PHP at ${php}: ${error.message}`);
  process.exit(1);
});

child.on("exit", (code, signal) => process.exit(signal ? 1 : (code ?? 0)));
