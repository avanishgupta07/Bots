import readline from "node:readline";
import { gatherHardware } from "./knowledge.js";
import { localAnswer } from "./answer.js";
import { askOllama } from "./ollama.js";

const host = process.env.OLLAMA_HOST || "http://127.0.0.1:11434";
const model = process.env.OLLAMA_MODEL || "";
const allowSudo = process.env.HARDWARE_ALLOW_SUDO === "true";
const history = [];
console.log("\nHardware Q&A Assistant — local-first Linux edition");
console.log("Ask about CPU, RAM, disks, GPU, motherboard or laptop model.");
console.log("Type /help for examples, /privacy for data handling, /exit to quit.\n");
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: "you> " });
rl.prompt();
rl.on("line", async line => {
  const question = line.trim();
  if (!question) return rl.prompt();
  if (question === "/exit" || question === "/quit") return rl.close();
  if (question === "/help") {
    console.log("Examples: How much RAM do I have? | Is my SSD NVMe? | What GPU is installed? | How many CPU cores?");
    console.log("Follow-ups: ask another question; the optional Ollama model receives recent chat context.");
    return rl.prompt();
  }
  if (question === "/privacy") {
    console.log(model ? `Ollama is configured at ${host} with model ${model}. Prompts and hardware facts are sent to that local Ollama service. No cloud API is configured.` : "No LLM is configured. Inspection and answer generation run locally; no hardware data is sent over the network.");
    return rl.prompt();
  }
  rl.pause();
  try {
    const report = await gatherHardware(question, { allowSudo });
    let answer = null;
    if (model) {
      try { answer = await askOllama(question, history, report, { host, model, allowSudo }); }
      catch (e) { console.log(`[Ollama unavailable: ${e.message}; using local answer engine]`); }
    }
    answer ||= localAnswer(question, report);
    console.log(`\nassistant> ${answer}\n`);
    history.push({ role: "user", content: question }, { role: "assistant", content: answer });
  } catch (e) {
    console.log(`\nassistant> Inspection failed safely: ${e.message}\n`);
  } finally {
    rl.resume(); rl.prompt();
  }
});
rl.on("close", () => { console.log("\nGoodbye."); process.exit(0); });
