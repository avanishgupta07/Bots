import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs/promises";

const execFileAsync = promisify(execFile);

// Fixed command names and fixed arguments only. No shell and no user-controlled arguments.
const COMMANDS = Object.freeze({
  cpu: ["lscpu", []],
  memory: ["free", ["-b"]],
  disks: ["lsblk", ["-J", "-b", "-o", "NAME,PATH,SIZE,TYPE,ROTA,TRAN,MODEL,SERIAL,FSTYPE,MOUNTPOINTS"]],
  pci: ["lspci", ["-mm", "-nn"]],
  memorySlots: ["dmidecode", ["--type", "memory"]],
  memoryArray: ["dmidecode", ["--type", "17"]],
});

const FILES = Object.freeze({
  meminfo: "/proc/meminfo",
  osRelease: "/etc/os-release",
  cpuInfo: "/proc/cpuinfo",
  dmiProduct: "/sys/class/dmi/id/product_name",
  dmiVendor: "/sys/class/dmi/id/sys_vendor",
  dmiVersion: "/sys/class/dmi/id/board_version",
  boardName: "/sys/class/dmi/id/board_name",
  boardVendor: "/sys/class/dmi/id/board_vendor",
});

function cleanError(err) {
  if (err?.code === "ENOENT") return "command-not-installed";
  if (err?.code === "EACCES" || /permission|not permitted/i.test(err?.message || "")) return "permission-denied";
  return "command-failed";
}

async function runFixedCommand(key, allowSudo = false) {
  const spec = COMMANDS[key];
  if (!spec) throw new Error("Tool is not allow-listed.");
  const [command, args] = spec;
  try {
    const result = await execFileAsync(command, args, {
      timeout: 8000,
      maxBuffer: 2 * 1024 * 1024,
      windowsHide: true,
      shell: false
    });
    return { available: true, output: result.stdout.trim(), error: null };
  } catch (err) {
    if (allowSudo && key.startsWith("memory") && err?.code === "EACCES") {
      try {
        const result = await execFileAsync("sudo", ["-n", command, ...args], {
          timeout: 8000, maxBuffer: 2 * 1024 * 1024, windowsHide: true, shell: false
        });
        return { available: true, output: result.stdout.trim(), error: null, usedSudo: true };
      } catch (sudoErr) {
        return { available: false, output: "", error: cleanError(sudoErr) };
      }
    }
    return { available: false, output: "", error: cleanError(err) };
  }
}

async function readFixedFile(key) {
  const path = FILES[key];
  if (!path) throw new Error("File is not allow-listed.");
  try {
    return { available: true, output: await fs.readFile(path, "utf8"), error: null };
  } catch (err) {
    return { available: false, output: "", error: cleanError(err) };
  }
}

export async function inspect(toolName, { allowSudo = false } = {}) {
  const map = {
    cpu: () => runFixedCommand("cpu"),
    memory: async () => {
      const [free, meminfo] = await Promise.all([runFixedCommand("memory"), readFixedFile("meminfo")]);
      return { available: free.available || meminfo.available, output: JSON.stringify({ free: free.output, meminfo: meminfo.output }), error: free.error || meminfo.error };
    },
    disks: () => runFixedCommand("disks"),
    pci: () => runFixedCommand("pci"),
    memorySlots: () => runFixedCommand("memorySlots", allowSudo),
    memoryArray: () => runFixedCommand("memoryArray", allowSudo),
    system: async () => {
      const keys = ["osRelease", "dmiProduct", "dmiVendor", "boardName", "boardVendor", "dmiVersion"];
      const values = await Promise.all(keys.map(async k => [k, await readFixedFile(k)]));
      return { available: values.some(([,v]) => v.available), output: JSON.stringify(Object.fromEntries(values.map(([k,v]) => [k, v.available ? v.output.trim() : null]))), error: null };
    }
  };
  if (!Object.hasOwn(map, toolName)) throw new Error("Unknown inspection tool.");
  return map[toolName]();
}

export const ALLOWED_TOOLS = Object.freeze([
  { name: "cpu", description: "Read CPU model, architecture, core and thread counts using lscpu." },
  { name: "memory", description: "Read RAM totals and available memory using free and /proc/meminfo." },
  { name: "disks", description: "Read block-device type, size, model, transport and filesystem using lsblk." },
  { name: "pci", description: "Read PCI devices such as graphics and network controllers using lspci." },
  { name: "memorySlots", description: "Read DIMM slot details using dmidecode; may require administrator permission." },
  { name: "memoryArray", description: "Read memory-array capacity details using dmidecode; may require administrator permission." },
  { name: "system", description: "Read OS and motherboard identity from fixed /etc and /sys paths." }
]);
