import test from "node:test";
import assert from "node:assert/strict";
import { parseCpu, parseMemory, parseDisks, parseDmiMemory } from "../src/parsers.js";

test("parses lscpu fields", () => {
  const cpu = parseCpu("Architecture: x86_64\nCPU(s): 8\nThread(s) per core: 2\nCore(s) per socket: 4\nModel name: Example CPU");
  assert.equal(cpu.logicalCpus, 8);
  assert.equal(cpu.model, "Example CPU");
  assert.equal(cpu.coresPerSocket, 4);
});
test("parses memory byte counts", () => {
  const mem = parseMemory(JSON.stringify({ free: "Mem: 17179869184 4294967296 100 0 0 12884901888", meminfo: "MemTotal: 16384000 kB\nMemAvailable: 12288000 kB" }));
  assert.equal(mem.totalBytes, 17179869184);
  assert.equal(mem.totalGiB, 16);
});
test("parses nested lsblk JSON", () => {
  const disks = parseDisks(JSON.stringify({ blockdevices: [{ name:"nvme0n1", type:"disk", size:512000000000, rota:0, tran:"nvme", children:[{name:"nvme0n1p1",type:"part",size:1000,rota:0}]}] }));
  assert.equal(disks.length, 2);
  assert.equal(disks[0].transport, "nvme");
});
test("parses dmidecode DIMM slot data", () => {
  const slots = parseDmiMemory("Memory Device\n\tSize: 16 GB\n\tLocator: DIMM 0\n\tType: DDR4\n\nMemory Device\n\tSize: No Module Installed\n\tLocator: DIMM 1");
  assert.equal(slots.length, 2);
  assert.equal(slots[0].size, 16);
  assert.equal(slots[1].size, 0);
});
