import { execFile } from "node:child_process";
import { promisify } from "node:util";
const run = promisify(execFile);
const checks = ["lscpu", "free", "lsblk", "lspci", "dmidecode"];
console.log("Hardware Q&A Assistant — environment check\n");
for (const cmd of checks) {
  try {
    const { stdout } = await run("which", [cmd], { timeout: 2000, shell: false });
    console.log(`OK      ${cmd}: ${stdout.trim()}`);
  } catch { console.log(`MISSING ${cmd}: install the package that provides it (see README).`); }
}
console.log("\nNo hardware inspection was run. This check only looks for command availability.");
