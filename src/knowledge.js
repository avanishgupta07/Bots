import { parseCpu, parseMemory, parseDisks, parsePci, parseDmiMemory, parseSystem } from "./parsers.js";
import { inspect } from "./commands.js";

const TOPIC_TOOLS = {
  cpu: ["cpu"], processor: ["cpu"],
  ram: ["memory", "memorySlots", "memoryArray", "system"],
  memory: ["memory", "memorySlots", "memoryArray", "system"],
  disk: ["disks"], ssd: ["disks"], storage: ["disks"],
  gpu: ["pci"], graphics: ["pci"],
  motherboard: ["system", "memoryArray", "memorySlots"],
  system: ["system"]
};
export function detectTopics(question) {
  const q = question.toLowerCase();
  const topics = new Set();
  if (/\b(cpu|processor|cores?|threads?|clock|ghz)\b/.test(q)) topics.add("cpu");
  if (/\b(ram|memory|dimm|ddr[345]?)\b/.test(q)) topics.add("ram");
  if (/\b(ssd|nvme|disk|drive|storage|hdd)\b/.test(q)) topics.add("disk");
  if (/\b(gpu|graphics|graphic|video card|nvidia|amd radeon)\b/.test(q)) topics.add("gpu");
  if (/\b(motherboard|mainboard|system model|laptop model|manufacturer|vendor)\b/.test(q)) topics.add("motherboard");
  if (topics.size === 0) topics.add("system");
  return [...topics];
}
function parseTool(name, result) {
  if (!result.available) return { available: false, error: result.error, data: null };
  switch (name) {
    case "cpu": return { available: true, data: parseCpu(result.output) };
    case "memory": return { available: true, data: parseMemory(result.output) };
    case "disks": return { available: true, data: parseDisks(result.output) };
    case "pci": return { available: true, data: parsePci(result.output) };
    case "memorySlots": return { available: true, data: parseDmiMemory(result.output) };
    case "memoryArray": return { available: true, data: result.output };
    case "system": return { available: true, data: parseSystem(result.output) };
    default: return { available: false, error: "unknown-tool", data: null };
  }
}
export async function gatherHardware(question, options = {}) {
  const topics = detectTopics(question);
  const needed = [...new Set(topics.flatMap(t => TOPIC_TOOLS[t] || []))];
  const results = await Promise.all(needed.map(async name => [name, parseTool(name, await inspect(name, options))]));
  return { topics, facts: Object.fromEntries(results), collectedAt: new Date().toISOString() };
}
