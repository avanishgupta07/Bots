function numberFrom(text, regex) {
  const m = text.match(regex);
  return m ? Number(m[1].replaceAll(",", "")) : null;
}
function valueLine(text, label) {
  const line = text.split(/\r?\n/).find(x => x.toLowerCase().startsWith(label.toLowerCase() + ":"));
  return line ? line.split(":").slice(1).join(":").trim() : null;
}
export function parseCpu(raw) {
  const t = raw || "";
  return {
    model: valueLine(t, "Model name") || valueLine(t, "Processor") || null,
    architecture: valueLine(t, "Architecture"),
    sockets: numberFrom(t, /^Socket\(s\):\s*(\d+)/mi),
    coresPerSocket: numberFrom(t, /^Core\(s\) per socket:\s*(\d+)/mi),
    logicalCpus: numberFrom(t, /^CPU\(s\):\s*(\d+)/mi),
    threadsPerCore: numberFrom(t, /^Thread\(s\) per core:\s*(\d+)/mi),
    maxMHz: numberFrom(t, /^CPU max MHz:\s*([\d.]+)/mi),
    minMHz: numberFrom(t, /^CPU min MHz:\s*([\d.]+)/mi)
  };
}
export function parseMemory(raw) {
  let data = {};
  try { data = JSON.parse(raw || "{}"); } catch {}
  const free = data.free || "";
  const meminfo = data.meminfo || "";
  const totalBytes = numberFrom(free, /^Mem:\s+(\d+)/m);
  const usedBytes = numberFrom(free, /^Mem:\s+\d+\s+(\d+)/m);
  const availableBytes = numberFrom(free, /^Mem:\s+\d+\s+\d+\s+\d+\s+\d+\s+(\d+)/m);
  const memTotalKb = numberFrom(meminfo, /^MemTotal:\s+(\d+)/mi);
  const memAvailableKb = numberFrom(meminfo, /^MemAvailable:\s+(\d+)/mi);
  const total = totalBytes ?? (memTotalKb == null ? null : memTotalKb * 1024);
  const available = availableBytes ?? (memAvailableKb == null ? null : memAvailableKb * 1024);
  return {
    totalBytes: total,
    usedBytes,
    availableBytes: available,
    totalGiB: total == null ? null : +(total / 1024 ** 3).toFixed(2),
    availableGiB: available == null ? null : +(available / 1024 ** 3).toFixed(2)
  };
}
export function parseDisks(raw) {
  try {
    const parsed = JSON.parse(raw || "{}");
    const flatten = (items = []) => items.flatMap(d => [
      { name: d.name, path: d.path, sizeBytes: d.size ?? null, type: d.type, rotational: d.rota == null ? null : Boolean(d.rota), transport: d.tran || null, model: d.model || null, filesystem: d.fstype || null, mountpoints: d.mountpoints || (d.mountpoint ? [d.mountpoint] : []) },
      ...flatten(d.children || [])
    ]);
    return flatten(parsed.blockdevices || []);
  } catch { return []; }
}
export function parsePci(raw) {
  return (raw || "").split(/\r?\n/).filter(Boolean).map(line => {
    const parts = line.split('"');
    return { class: parts[1] || null, vendor: parts[3] || null, device: parts[5] || null, raw: line };
  });
}
export function parseDmiMemory(raw) {
  const blocks = (raw || "").split(/(?=Memory Device\s*\n)/g).filter(x => /Memory Device/.test(x));
  return blocks.map(block => {
    const get = key => {
      const m = block.match(new RegExp("^\\s*" + key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ":\\s*(.+)$", "mi"));
      return m ? m[1].trim() : null;
    };
    const sizeText = get("Size");
    const sizeMatch = sizeText?.match(/^(\d+)\s*(GB|MB|KB)/i);
    return {
      locator: get("Locator"),
      bankLocator: get("Bank Locator"),
      size: sizeMatch ? Number(sizeMatch[1]) : (sizeText === "No Module Installed" ? 0 : null),
      sizeUnit: sizeMatch?.[2]?.toUpperCase() || null,
      type: get("Type"),
      speed: get("Speed"),
      configuredSpeed: get("Configured Memory Speed"),
      manufacturer: get("Manufacturer"),
      partNumber: get("Part Number"),
      formFactor: get("Form Factor")
    };
  });
}
export function parseSystem(raw) {
  try {
    const obj = JSON.parse(raw || "{}");
    const parseRelease = s => Object.fromEntries((s || "").split(/\r?\n/).filter(x => x.includes("=")).map(x => {
      const i = x.indexOf("="); return [x.slice(0,i), x.slice(i+1).replace(/^"|"$/g,"")];
    }));
    return {
      os: parseRelease(obj.osRelease),
      product: obj.dmiProduct,
      systemVendor: obj.dmiVendor,
      motherboard: obj.boardName,
      motherboardVendor: obj.boardVendor,
      boardVersion: obj.dmiVersion
    };
  } catch { return {}; }
}
