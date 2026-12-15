# External Tools — Upstream Source Review Register

Review snapshot: **15 December 2026**  
Purpose: immutable source identity and first-pass compatibility/license triage.  
Status: **not a legal opinion, security approval, package verification, or production enablement.**

All revisions below are the exact `main` branch heads returned by GitHub when this register was prepared. They are recorded to make review reproducible; the migration seeds these ten snapshots into the global catalog in the `DISCOVERED` state only. They are not approved for installation or execution. Recheck for new upstream commits before staging.

| Project | Canonical repository | Pinned `main` commit | First-pass license | Initial disposition |
|---|---|---|---|---|
| awesome-design-md | https://github.com/VoltAgent/awesome-design-md | `f263c872e7ca1d41581cfee762df0017ce9018cc` | MIT | Curated static design files only; per-file source/brand review |
| ffmpeg-skill | https://github.com/kajisho5/ffmpeg-skill | `041d3f3a8ef97c76a248ea68db72eff2271f3cf9` | MIT | Local FFmpeg Skill/MCP adapter candidate; FFmpeg binary license/build profile separate |
| blender-skills | https://github.com/arjun988/blender-skills | `7b6c2b12b00c9774d4e504f785db32ce9761f250` | MIT | Static skills first; Blender + BlenderMCP required for execution |
| last30days-skill | https://github.com/mvanhorn/last30days-skill | `930df75c30e135cb812d0284cbf1a33d536b7f07` | MIT | Research adapter candidate; Python 3.12+ and external source/API review block base Runtime |
| superpowers | https://github.com/obra/superpowers | `522986dabe61efd8bee711a6ffe30df679cf6195` | MIT | Curated skills/workflow templates; disable optional visual companion telemetry |
| plannotator | https://github.com/backnotprop/plannotator | `678c9dc30ad0546df19199cea3383937c4a6e40e` | Apache-2.0 OR MIT (upstream advertises dual licensing) | Optional review client; platform approval/audit remains authoritative |
| context-mode | https://github.com/mksglu/context-mode | `610cb0cc6b76fb51f4ef68fb482e75a6d93a1580` | Elastic-2.0 | Blocked for platform bundle/managed-service use pending legal review; Node >=24.15 incompatible with baseline |
| CLI-Anything | https://github.com/HKUDS/CLI-Anything | `34f519533bc175d2fe287ab8316b0dd99bb9cc43` | Apache-2.0 | Catalog/harness research only; no CLI-Hub auto-install; each harness independently reviewed |
| Orca | https://github.com/stablyai/orca | `e351d873182c1ea4d997f7106b5acdf8c24af280` | MIT | External client only; no second orchestrator; telemetry and remote integration review required |
| T3 Code | https://github.com/pingdotgg/t3code | `3896b36e4fe103e20f0415f3fc89ebc33aaa3336` | MIT (source only; trademarks reserved) | Optional external ACP/client interoperability; no rebranding, second workspace, or control-plane authority |

## Compatibility against the recorded platform baseline

The previously inspected development environment reports Node.js 22.23.5 and Python 3.11.13. The platform root package declares Node.js >=22 and CI currently uses Node.js 22.

| Project | Upstream requirement or dependency | Baseline result |
|---|---|---|
| awesome-design-md | Static Markdown files | Compatible as reviewed static assets |
| ffmpeg-skill | Python standard library; Node-based installer route; external FFmpeg executable, with current upstream docs requiring FFmpeg 6.1+ | Runtime compatibility is conditional on pinned FFmpeg build, filters/codecs, process sandbox, and license profile; no install yet |
| blender-skills | Blender application, BlenderMCP add-on, MCP connection | Not available until user-approved Blender environment and isolated connector exist |
| last30days-skill | Python 3.12+, yt-dlp, ScrapeCreators API for some source coverage | Incompatible with Python 3.11.13; requires a separately provisioned Python 3.12 environment and explicit network/API review |
| superpowers | Agent-host plugin/skill files | Skill content can be curated; host-specific hooks and optional telemetry need review |
| plannotator | Bun-based development/build and local hook/review components | Bun/runtime packaging and local IPC security are not verified in the platform baseline |
| context-mode | Current package metadata: v2.2.20; Node.js >=24.15.0; MCP dependencies; Elastic-2.0 | Incompatible with Node 22 baseline; do not upgrade the entire platform for this plugin |
| CLI-Anything | Python >=3.10; CLI-Hub installs/manages independently sourced CLIs | Python version meets minimum; each package/harness still requires staging, provenance, target-app and license checks |
| Orca | Desktop/remote agent control plane; Slack, Linear, GitHub, remote host paths | Separate client only; external data paths and telemetry must be reviewed |
| T3 Code | Existing authenticated coding-agent host; ACP and remote client capabilities | External control-plane overlap; not a native Free AI runtime dependency |

## Required checks still open for every source

- Verify the exact commit's complete license and all nested third-party licenses, notices, fonts, icons, sample files, and bundled binaries.
- Review the pinned source tree, install/build scripts, package lifecycle scripts, network destinations, telemetry, subprocesses, filesystem writes, and secret handling.
- Resolve version/release identity and calculate archive/executable SHA-256 from the actual staged artifact; the Git commit SHA alone does not attest to a downloaded binary.
- Generate an SBOM and scan dependency vulnerabilities and license compatibility.
- Validate each declared capability against actual source implementation and its schema; do not infer capabilities from README marketing.
- Run in a disposable, unprivileged, network-denied staging environment before any production candidate is considered.
- Obtain a human legal/security review for ELv2, nested assets, external service terms, and any distribution of FFmpeg builds.
- Record a fresh review date and immutable evidence digest before state can move beyond `DISCOVERED`.

## Corrected FFmpeg source identity

Use only `kajisho5/ffmpeg-skill` as the source the user originally named. The similarly named `dqfront/kajisho5-ffmpeg-skill` repository is a separate fork and is not a substitute for the requested upstream. The upstream README's official setup command is `npx ffmpeg-skill`; it must not be executed by the discovery/catalog path.
