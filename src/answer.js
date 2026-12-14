function gb(bytes) { return bytes == null ? "unknown" : `${(bytes / 1024 ** 3).toFixed(1)} GB`; }
export function localAnswer(question, report) {
  const q = question.toLowerCase();
  const f = report.facts;
  const lines = [];
  const cpu = f.cpu?.data;
  const mem = f.memory?.data;
  const disks = f.disks?.data;
  const pci = f.pci?.data;
  const sys = f.system?.data;
  const slots = f.memorySlots?.data;
  if (/\b(cpu|processor|core|thread|ghz)\b/.test(q) && cpu) {
    lines.push(`CPU: ${cpu.model || "Model name not reported"}. ${cpu.logicalCpus == null ? "Logical CPU count is unknown." : `${cpu.logicalCpus} logical CPUs`}${cpu.coresPerSocket != null ? `, ${cpu.coresPerSocket} cores per socket` : ""}${cpu.architecture ? `, ${cpu.architecture} architecture` : ""}.`);
  }
  if (/\b(ram|memory|dimm|ddr[345]?)\b/.test(q) && mem) {
    lines.push(`Installed memory detected by the OS: ${mem.totalGiB == null ? "unknown" : `${mem.totalGiB} GiB`}. ${mem.availableGiB == null ? "Currently available memory is unknown." : `${mem.availableGiB} GiB is currently available.`}`);
    if (slots?.length) {
      const installed = slots.filter(s => s.size && s.size > 0);
      const empty = slots.filter(s => s.size === 0);
      lines.push(`Firmware reports ${slots.length} memory-device slot entries: ${installed.length} populated and ${empty.length} explicitly empty. ${slots.some(s => s.size == null) ? "Some slot capacities were not reported." : ""}`);
      const types = [...new Set(installed.map(s => s.type).filter(Boolean))];
      if (types.length) lines.push(`Reported memory type: ${types.join(", ")}.`);
    } else if (f.memorySlots?.error === "permission-denied" || f.memorySlots?.error === "command-not-installed") {
      lines.push("I could not read firmware DIMM-slot details. The OS-reported RAM total does not tell me how many slots are free or the motherboard's maximum supported capacity.");
    }
  }
  if (/\b(ssd|nvme|disk|drive|storage|hdd)\b/.test(q) && disks) {
    if (!disks.length) lines.push("No block-device details were returned by lsblk.");
    for (const d of disks.filter(x => x.type === "disk")) {
      const size = d.sizeBytes == null ? "unknown size" : `${(d.sizeBytes / 1e9).toFixed(0)} GB`;
      const kind = d.rotational === false ? "non-rotational (SSD/flash)" : d.rotational === true ? "rotational (typically HDD)" : "drive type unknown";
      const bus = d.transport ? `, transport ${d.transport}` : "";
      lines.push(`${d.name}: ${size}, ${kind}${bus}${d.model ? `, model ${d.model}` : ""}.`);
      if (/nvme/.test(q)) lines.push(d.transport?.toLowerCase() === "nvme" || d.name?.startsWith("nvme") ? "This device appears to be NVMe." : "NVMe status is not confirmed by the available lsblk fields.");
    }
  }
  if (/\b(gpu|graphics|graphic|video card|nvidia|radeon)\b/.test(q) && pci) {
    const gpus = pci.filter(d => /vga compatible controller|3d controller|display controller/i.test(d.class || d.raw || ""));
    lines.push(gpus.length ? `Graphics devices found: ${gpus.map(d => [d.vendor,d.device].filter(Boolean).join(" ")).join("; ")}.` : "No graphics controller was identified in the PCI output. This does not rule out an integrated GPU.");
  }
  if (/\b(motherboard|mainboard|system model|laptop model|manufacturer|vendor)\b/.test(q) && sys) {
    lines.push(`System vendor: ${sys.systemVendor || "not reported"}. Product: ${sys.product || "not reported"}. Motherboard: ${[sys.motherboardVendor,sys.motherboard].filter(Boolean).join(" ") || "not reported"}.`);
  }
  if (!lines.length) {
    lines.push("I collected available hardware facts, but this question is not specific enough for the local answer rules.");
    lines.push("Try asking about CPU, RAM, SSD/NVMe, GPU, motherboard, or laptop model.");
  }
  lines.push("I report only values returned by the system tools. Missing or permission-restricted information is marked unknown rather than guessed.");
  return lines.join("\n\n");
}
