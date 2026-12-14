import { ALLOWED_TOOLS } from "./commands.js";
import { inspect } from "./commands.js";

const tools = ALLOWED_TOOLS.map(t => ({
  type: "function",
  function: { name: `inspect_${t.name}`, description: t.description, parameters: { type: "object", properties: {}, additionalProperties: false } }
}));

// The model may request only named tools. Each request is dispatched through inspect(),
// which maps to fixed executable names/arguments or fixed /proc and /sys paths.
export async function askOllama(question, history, facts, { host, model, allowSudo = false }) {
  if (!host || !model) return null;
  const messages = [
    { role: "system", content: `You are a cautious Linux hardware assistant. Use tools for factual hardware claims. Never guess. If facts are missing or permissions prevent inspection, say so clearly. Do not infer upgrade compatibility from capacity alone. Explain NVMe only when lsblk transport/type supports it; otherwise say unknown. Use plain language. The collected facts are: ${JSON.stringify(facts)}. You may call only the provided read-only inspection tools.` },
    ...history.slice(-8),
    { role: "user", content: question }
  ];
  for (let i = 0; i < 4; i++) {
    const response = await fetch(`${host.replace(/\/$/,"")}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model, messages, tools, stream: false })
    });
    if (!response.ok) throw new Error(`Ollama returned HTTP ${response.status}`);
    const payload = await response.json();
    const message = payload.message || {};
    messages.push(message);
    if (!message.tool_calls?.length) return message.content || "I could not produce a grounded answer.";
    for (const call of message.tool_calls) {
      const fn = call.function?.name || "";
      const name = fn.startsWith("inspect_") ? fn.slice(8) : "";
      if (!ALLOWED_TOOLS.some(t => t.name === name)) {
        messages.push({ role: "tool", content: "Rejected: tool is not allow-listed.", name: fn });
        continue;
      }
      const result = await inspect(name, { allowSudo });
      messages.push({ role: "tool", content: result.available ? result.output.slice(0, 12000) : `Unavailable: ${result.error}`, name: fn });
    }
  }
  return "I stopped after four tool-call rounds to keep inspection bounded. Please narrow the question.";
}
