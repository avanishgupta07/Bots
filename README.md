# Hardware Q&A Assistant for Linux

A local-first CLI chatbot that answers questions about the current Linux machine using **read-only, allow-listed inspection tools**. It parses command output into structured facts and can optionally use a local Ollama model for natural-language tool calling and follow-up context.

## Features

- CLI chat interface with follow-up context when Ollama is enabled.
- Fixed tool allow-list: `lscpu`, `free`, `lsblk`, `lspci`, `dmidecode`, plus fixed `/proc` and `/sys` files.
- No shell execution, no user-supplied command arguments, no writes to system configuration.
- Structured parsers for CPU, memory, disks, PCI devices, DIMM slots and system identity.
- Local deterministic answer engine works without any LLM.
- Optional Ollama integration; prompts and hardware facts remain on the local machine.
- Missing commands and permission errors are surfaced rather than guessed.

## Requirements

- Linux (Ubuntu/Debian/Fedora/Arch and other distributions with the listed utilities).
- Node.js 20 or newer.
- Optional: Ollama and a model that supports tool calling.

## Install

Ubuntu/Debian:

```bash
sudo apt update
sudo apt install -y util-linux pciutils dmidecode
```

`lscpu`, `lsblk`, and `free` are normally supplied by `util-linux`/procps packages.

Clone and start:

```bash
git clone https://github.com/YOUR_USERNAME/hardware-qa-assistant.git
cd hardware-qa-assistant
npm test
npm run doctor
npm start
```

No npm dependencies are required.

## Example questions

```text
How much RAM do I have?
What CPU is installed and how many logical CPUs?
Is my SSD NVMe?
What GPU do I have?
What motherboard is in this laptop?
```

Follow-up examples:

```text
you> How much RAM do I have?
you> How many slots are free?
you> What about my GPU?
```

The local rule-based engine handles common questions. For richer language understanding and follow-up context, configure Ollama.

## Optional local LLM (Ollama)

Install Ollama from https://ollama.com and pull a tool-capable model, for example:

```bash
ollama pull llama3.2
ollama serve
```

In another terminal:

```bash
cp .env.example .env
# Set OLLAMA_MODEL=llama3.2 in .env (the app currently reads environment variables directly)
OLLAMA_MODEL=llama3.2 npm start
```

The assistant provides the model with a strict list of inspection tools. Tool calls are mapped to fixed commands and fixed arguments. The model cannot run arbitrary shell commands.

If the selected Ollama model does not support tool calling, leave `OLLAMA_MODEL` unset; the deterministic local answer engine still works.

## Permissions and safety

- Normal inspection runs without root.
- `dmidecode` may require administrator privileges. The app does **not** prompt for a password or run `sudo` by default.
- If you explicitly choose to enable non-interactive sudo for the two read-only DMI tools, set `HARDWARE_ALLOW_SUDO=true`. This only attempts `sudo -n dmidecode ...`; it will fail closed if passwordless sudo is not configured.
- Prefer running the app as your normal user. Do not run the whole chatbot as root.
- Every process uses `execFile` with `shell: false`, fixed executable names and fixed argument arrays. File reads are restricted to explicit `/proc`, `/sys`, and `/etc/os-release` paths.
- Commands have timeouts and output size limits.

To inspect DIMM slot information manually if permitted:

```bash
sudo dmidecode --type memory
```

Do not paste serial numbers or other identifying hardware details into public issue reports.

## Accuracy limitations

- The OS-reported memory total is not proof of free RAM slots or the maximum supported memory.
- `dmidecode` values are firmware-provided and may be absent or inaccurate on some devices/virtual machines.
- `lsblk` can identify transport as NVMe on many systems, but device naming and transport reporting vary by distro and storage controller.
- PCI enumeration may omit or label integrated graphics in unexpected ways.
- This project deliberately says “unknown” when evidence is missing. It does not claim a motherboard's maximum RAM capacity unless firmware reports it (future enhancement).
- It does not determine physical upgrade compatibility, soldered memory, BIOS limits, or warranty conditions from installed RAM alone.

## Portability

The assistant checks for optional commands with `npm run doctor`. If a utility is missing or permission denied, the relevant answer reports that rather than inventing data. On non-Debian distributions, install `pciutils`, `util-linux`, `procps` and `dmidecode` using the distribution's package manager.

## Privacy

Default mode has no cloud API and no outbound network requests. Hardware inspection and deterministic answers are local. If Ollama is configured, the prompt and collected facts are sent only to the configured Ollama endpoint (normally localhost). The `/privacy` command reports the active mode. Do not expose a network-accessible Ollama endpoint to untrusted networks.

## Tests

```bash
npm test
```

Tests use fixture strings and do not inspect the machine.

## Project structure

```text
src/
  answer.js       deterministic grounded answer generation
  cli.js          interactive terminal interface
  commands.js     allow-listed read-only inspection
  doctor.js       utility availability check
  knowledge.js    topic detection and fact collection
  ollama.js       optional local LLM tool calling
  parsers.js      raw-output normalisation
test/
  parsers.test.js
```

## Roadmap

- Better motherboard maximum-memory parsing across DMI variants.
- JSON Schema validation for model tool arguments.
- More distro-specific probes and non-PCI GPU discovery.
- Optional local web UI and hardware report export.

## License

MIT.
