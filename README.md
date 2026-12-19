# Family Hub

## Recover a household

Git stores the software. To recover accounts, settings, local content and integration sessions, keep an encrypted Docker volume snapshot and its matching key. Save the archive off the computer and the key separately in a password manager. Anyone with both can read the entire volume, including any old credentials. Never commit either file.

### Take a snapshot

With Node.js and Docker installed, run this from the repository root. Replace CONTAINER with the running dashboard name from `docker ps`. Use new filenames each time and existing parent directories. The dashboard briefly stops and restarts for a consistent snapshot. This in-memory tool is designed for small household volumes under 512 MiB compressed.

```sh
node tools/recovery.mjs backup ../home.fhbackup ../home.fhkey CONTAINER
git rev-parse HEAD
```

Record the commit alongside the backup. Repeat after important changes. External photos, browser preferences, host configuration, model downloads and external services are outside the volume. Provider sessions can expire.

### Restore on a replacement computer

Install Docker with Compose and Node.js. Clone the repository, check out the recorded commit and place both recovery files one directory above the repository. From the repository root run these commands in order **before starting the app**. Stop if any command fails. Restore requires a new or empty volume.

```sh
docker compose -p the-burrow build burrow
node tools/recovery.mjs restore ../home.fhbackup ../home.fhkey the-burrow_burrow-data the-burrow-burrow
docker compose -p the-burrow --profile reading up -d --build
docker compose -p the-burrow exec -T recap-ai ollama pull qwen2.5:1.5b
```

Open the [dashboard](http://localhost:7780/panel), sign in with the existing account and check integrations in Settings. Reconnect any expired sessions. Remove temporary copies of the key after verifying recovery.

## Fresh Docker installation

Clone the repository and run these commands from its root.

```sh
docker compose up -d --build burrow
docker compose exec burrow cat /app/var/initial-credentials.txt
```

1. On the Docker host, open [Settings](http://127.0.0.1:7780/admin#settings) and sign in as the generated administrator. Save the password securely and remove the generated credentials file after delivery. Add household accounts under **People**. A fresh container starts with one administrator and no demo sign-ins.
2. In **Household**, set your name, time zone (for example `America/New_York`), and reading audience. Save the form. Stored keys and tokens stay hidden. Use **Clear stored value** to remove one.
3. Connect Skylight using your email and password. If your account has several calendars, select one and reconnect. Only the resulting session is stored. The Skylight dashboard reads calendars, lists, tasks, rewards, meals, recipes and photos. Disable the Skylight dashboard to use standalone providers.
4. For Spotify, register the exact redirect shown in Settings (locally `http://127.0.0.1:7780/admin`), enter your app's public client ID, then authorize. No client secret is needed.
5. Configure Home Assistant, weather, speakers and other integrations as needed. Use JSON objects for the speaker and Alexa mappings, for example `{"Kitchen":"kitchen"}` for Alexa areas. Upload an optional floor plan and its room layout under **Floor plan**.
6. When prompted, run `docker compose restart burrow`. Reload the [wall](http://127.0.0.1:7780/panel). Point other household displays at the Docker host on port 7780.

For a remote Docker host, use an SSH port forward to the host's loopback port or configure a trusted HTTPS reverse proxy. Open Settings over that secure connection before signing in. The wall is designed for a trusted private network. Keep it off the public internet. Network bindings, proxy trust, allowed hosts, host mounts, and storage paths remain deployment settings. The default local account settings screen accepts administrator sessions only over loopback or trusted HTTPS.

The optional reading services can be started with `docker compose --profile reading up -d`. Configure their internal URLs in Settings as `http://recap-voice:8080/read` and `http://recap-ai:11434`. The AI service needs the model configured in `server/family-reading.ts`. Mounted local albums require a read-only mount at `/photos/shared`.

### Data and upgrades

Keep the **burrow-data** volume across upgrades. It contains the family database, encrypted `household.sqlite`, its private `.household-key`, and local media. Back up the whole stopped volume securely. The key is required to restore connections. A person with access to both the volume and key can decrypt settings. Normal family exports omit these connections. Never commit a volume, private floor plan, local override, or credentials file.

On first start the settings store imports supported environment values, household branding and existing Skylight and Spotify sessions from the volume. Later starts use the database, including explicit disconnections. Existing database users are preserved. For an upgrade, keep the original Compose project name, data volume, and provider environment for the first launch. Verify connections, then retire the old credential sources securely. Legacy files are retained for rollback. Do not run reset-family or remove the volume to update settings. Use `docker compose up -d --build burrow` to upgrade.

## Standalone development

For a local demo with sample accounts, run `bun install`, `bun run seed`, `bun run build` and `bun start`. The following reference covers the standalone modules. With Skylight enabled, the shared wall uses its read-only data for the corresponding features.

## What Ships in the Starter (The 8 Core Modules)

| Module | Wall Surface (`/panel`) | Family Portal (`/`) | Standalone vs. Connected |
|---|---|---|---|
| **Calendar** (`calendar`) | **Today Card** with face rings + **THE DAY** (Week & Month views, PIN/voice event add, automatic 60-day birthday & holiday countdowns) | `/calendar` schedule & countdown manager | Boots with relative-to-today demo events and supports standalone local SQLite event creation; optionally mirrors Google Calendar (`BURROW_CAL_*`). |
| **Tasks & Burrow Koin** (`tasks`) | **Tasks Card** with live progress rings, **Burrow Koin** balances, Zone Mode chore timer takeover, and PIN-gated reward shop (`FAMILY`) | `/tasks` parent task editor, coin pay table, & reward approvals | 100% local SQLite with append-only coin ledger (`tasks_koin`); optional Home Assistant `script.zone_mode` cues. |
| **Groceries & Dinner** (`grocery`) | **Tonight's Dinner** banner at the foot of Today + voice update door | `/grocery` shared shopping list & weekly dinner planner | 100% local SQLite (`grocery/dinner.md` export). |
| **Pensieve & The Daily Burrow** (`pensieve`) | **On This Day** tilted photo card, full-screen **Memories** album viewer, and **The Daily Burrow** moving-photo newspaper screen saver | `/pensieve` photo memories & face chooser | Boots with synthetic photos and looping H.264 MP4 motion clips; optionally connects to Immich (`BURROW_IMMICH_*`). |
| **The Owlery** (`owlery`) | Pinned yellow **Note Slip** beside today's photo + full-screen **finger-drawing Note Board** | `/owlery` ink pad & family owl mail | 100% local SQLite (`owlery_note_sheets` & `owlery_letters`). |
| **The Marauder's Map** (`map`) | **THE HOUSE** interactive 2-floor etched-ink floorplan with tap-to-toggle room candles, house spells, header **Weather**, and **Timers** | `/map` room & device controls | Ships with a 19-room, 2-floor sample house and demo weather; optionally connects to Home Assistant (`BURROW_HASS_*`). |
| **Music** (`music`) | **Music Card** on the home board with play/pause and room speaker picker | `/music` household favorites (`music_hearts`) & home speakers (`music_home_speakers`) | Boots with demo speaker queues; optionally connects to Music Assistant (`BURROW_MUSIC_ASSISTANT_*`, `BURROW_MUSIC_SPEAKERS`), with live speaker playback routed through Home Assistant speaker entities (`BURROW_HASS_URL` + `BURROW_HASS_TOKEN`). |
| **The Remembrall** (`scriptorium`) | **Verse / Memory Card** at bottom-right of the home board | `/remembrall` shared decks with per-person FSRS-6.0 spaced repetition | 100% local SQLite seeded from `data/family-verses.md` and `data/family-catechism.md`. |

### The Daily Burrow (Moving-Photo Front Page)

When the kitchen wall sits idle, it transforms into **The Daily Burrow**—a MinaLima-inspired broadsheet newspaper featuring "On This Day" family headlines and continuously looping H.264 motion clips. Touch anywhere on the glass to return instantly to the home board.

![The Daily Burrow Moving-Photo Newspaper](docs/screenshots/daily-burrow.png)

### The Two-Floor Sample Marauder's Map (`THE HOUSE`)

Tap **THE HOUSE** in the bottom dock to open the interactive two-floor architectural map (`Living Room`, `Kitchen`, `Dining Room`, `Entry`, `Study`, `Upstairs Hall`, `Primary Bedroom`, `Kids Room 1`, `Kids Room 2`, `Bath`). In demo mode, tapping any candle, spell, or TV remote button updates the in-memory house state immediately.

![The Two-Floor Marauder's Map](docs/screenshots/wall-map.png)

---

## Make It Yours with AI (`PROMPTS.md` & `AGENTS.md`)

The real point of Video 577 isn't that you should copy our exact house—it's that **software is now personal**. You can open an AI coding agent in this folder and reshape the entire app around your family in minutes:

1. **[`PROMPTS.md` — 6 Copy-Paste AI Customization Prompts](PROMPTS.md)**
   - **Prompt 1 (`Interview Me & Customize Our Family Portal`)**: Your AI interviews you about your family members, kids' ages, chore rewards, and screens, writes your personal roster to gitignored `data/family.local.json` (so public GitHub forks never commit real children's names, birthdays, or PINs!), and runs `bun run reset-family --yes` (or in Docker: `docker compose cp data/family.local.json burrow:/app/var/family.local.json && docker compose exec burrow bun run reset-family --yes`, or via `BURROW_FAMILY_CONFIG`).
   - **Prompt 2 (`Swap or Remove External Integrations`)**: Replace Immich with a local photo folder, replace Google Calendar with an `.ics` URL, or remove smart-home/music cards for a simpler board.
   - **Prompt 3 (`Draw Our House Map from a Floorplan Image`)**: Hand your AI a photo or sketch of your floorplan to generate custom etched-ink room SVGs in `client/public/map/plan/rooms/`.
   - **Prompt 4 (`Build a Brand-New Module`)**: Add a new module through the one-line `server/modules/index.ts` contract.
   - **Prompt 5 (`Mockup a New Screen First`)**: Generate a standalone HTML mockup before editing React components.
   - **Prompt 6 (`Optional Voice Assistant & Home Assistant Wiring`)**: Customize the Home Assistant YAML and voice webhooks for your entities.
2. **[`AGENTS.md` / `CLAUDE.md` — The AI Agent Operating Manual](AGENTS.md)**
   - Auto-loaded by Claude Code, Codex, Cursor, and Antigravity. Teaches your AI the `"shared content, per-person state"` SQLite pattern, the 1-line module contract, the 1920×1080 no-scroll wall geometry rules, and the CSS/React guardrails.
3. **`bun run verify-custom` (`tools/verify-custom.ts`)**
   - Automated validator that every prompt runs to verify `data/family.json` (and `data/family.local.json`), Map room/SVG parity, CSS token rules, `AGENTS.md` references, and TypeScript compilation.

---

## Optional: How NetworkChuck Built the Physical Wall in Video 577

Want to build the exact 27-inch kitchen touchscreen and "Hey Pat" local voice satellite from the video? Again, **this hardware is 100% optional**—an iPad on a stand or any browser works great—but everything from the video is documented and ready to use:

- **[`docs/VIDEO-577-BUILD.md`](docs/VIDEO-577-BUILD.md)** — Full walkthrough covering the Waveshare 27" capacitive touch monitor, Raspberry Pi 5 (8GB), Keyestudio ReSpeaker 2-Mic Pi HAT v1.0 (`wm8960-soundcard` overlay), PipeWire split HDMI-speaker / HAT-mic routing, Wayland Chromium kiosk flags, and Linux Voice Assistant pairing.
- **[`examples/video-577-pi-and-ha/wall/`](examples/video-577-pi-and-ha/wall/)** — Generic, env-driven `setup-pi.sh` (supports `--dry-run`), `kiosk.service`, `pipewire-wall.sh`, `lva_launch.py` (`WALL_ONE_ASK=1` + `cancel_run`), and `probe_cancel.py`.
- **[`examples/video-577-pi-and-ha/home-assistant/pat-and-zone-mode.yaml`](examples/video-577-pi-and-ha/home-assistant/pat-and-zone-mode.yaml)** — Ready-to-import Home Assistant `script.zone_mode` and `rest_command` webhooks for Pat's 3 voice webhook doors (`/api/m/grocery/dinner/voice`, `/api/m/calendar/countdowns/voice`, `/api/m/calendar/events/voice`) plus `/api/m/tasks/zone-mode/start` (using a parent-bound `tasks:keeper` token with `{"via": "voice"}`).

---

## Privacy, Network Traffic & LAN Security

The Burrow stores all durable data in a single local SQLite file (`var/burrow.sqlite`) and exports human-readable Markdown and JSON snapshots via `bun run export`. It contains **zero analytics, zero tracking beacons, and zero cloud phone-home calls**.

| Destination | Env Keys | When Called |
|---|---|---|
| **None (Default Demo / Standalone Mode)** | *(none, or `BURROW_DEMO_MODE=off`)* | **Zero outbound network requests.** Calendar, Tasks, Groceries, Owlery, Pensieve, Map, Music, and Remembrall run 100% locally. Demo mode is on by default when integrations are unconfigured; setting `BURROW_DEMO_MODE=off` disables all sample demo data immediately. |
| **Google Calendar API** (`oauth2.googleapis.com`, `www.googleapis.com`) | `BURROW_CAL_*` | Only when configured to mirror or add events to your Google Calendar. |
| **Home Assistant / Music Assistant** (Local LAN) | `BURROW_HASS_*`, `BURROW_MUSIC_ASSISTANT_*`, `BURROW_MUSIC_SPEAKERS` | Only when configured to sync local smart-home states, weather, or speakers (live Music Assistant playback routes through Home Assistant speaker entities via `BURROW_HASS_URL` + `BURROW_HASS_TOKEN`). |
| **Immich** (Local LAN) | `BURROW_IMMICH_*` | Only when configured to pull On-This-Day family photos and faces from your local Immich server. |
| **Optional AI Providers** (`server/ai.ts`: Anthropic, OpenAI, Gemini) | `BURROW_ANTHROPIC_KEY` (`ANTHROPIC_API_KEY`), `BURROW_OPENAI_KEY` (`OPENAI_API_KEY`), `BURROW_GEMINI_KEY` (`GEMINI_API_KEY`) | Only when explicitly configured and an admin triggers Remembrall study-question drafting or card illustration generation. |

- **Reverse-Proxy & Public-Tunnel Protection (`/api/panel*` → 404)**: `/api/panel` and `/api/panel/*` unconditionally block `cf-connecting-ip` with HTTP `404` and reject reverse-proxy headers (`x-forwarded-for`, `x-real-ip`, `forwarded`, `true-client-ip`) unless `BURROW_TRUST_PROXY=1` is set for a local LAN reverse proxy.
- **Trusted Wall Subnet Fence (`BURROW_WALL_NETS`)**: All login-free wall writes (Note pad saves, Timers, Burrow Koin requests, Calendar wall adds, Map/Music device controls, and Pat voice webhooks) and full photo album browsing are restricted to source IPs listed in `BURROW_WALL_NETS` (defaulting to loopback `127.0.0.1,::1` when unset, and supporting the `private` / `lan` shorthand for RFC1918 private networks such as `192.168.1.1/24` or `10.0.0.1/8`). See [`SECURITY.md`](SECURITY.md) for details.

---

## Useful Commands

```bash
bun start                        # Start the server on http://0.0.0.0:7780
bun run dev                      # Start with hot reload
bun run build                    # Build the React client (client/dist)
bun run seed                     # Seed initial database from data/family.local.json or data/family.json
bun run reset-family --yes       # Checkpoint WAL, archive var/burrow.sqlite, and reseed cleanly
bun run verify-custom            # Validate family config, Map rooms/SVGs, CSS tokens, AGENTS.md, and TypeScript
bunx tsc --noEmit                # Typecheck server, client, shared, and tools
bun test                         # Run the test suite
bun run export                   # Export all durable tables to human-readable Markdown/JSON
bun run restore-drill            # Rebuild a fresh DB from export/ and verify every table matches
bun run roundtrip                # Prove export -> restore -> export is byte-identical
```

---

## License

Released under the **[MIT License](LICENSE)** (`Copyright (c) 2026 NetworkChuck`). Fork it, point your AI at [`PROMPTS.md`](PROMPTS.md) (which writes your personal family roster to gitignored `data/family.local.json`), and make it your family's own.
