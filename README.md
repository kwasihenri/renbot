# renbot

A modular WhatsApp automation bot built on [whatsapp-web.js](https://github.com/pedroslopez/whatsapp-web.js).

Focus: superpower normal users with automation, group tools, recovery features, and utilities.

---

## Features (current)

- **Core & System**
  - Prefix-based commands (default: `.`; runtime changeable via `setprefix`)
  - `.help`, `.ping`, `.info`, `.uptime`, `.setprefix`
- **Anti-Delete & View-Once**
  - Anti-delete: recover deleted messages (text + media), to same chat or sudo chat
  - `.vv` to recover view-once media when replying to it
- **Utilities**
  - `.echo` – echo back any text
  - `.calc` – evaluate simple math expressions
  - `.qrcode` – generate a public QR-code URL for text/links
- **Downloader (via external API)**
  - `.yt <url>` – get a download link for a YouTube video
  - `.yta <url>` – get a download link for YouTube audio
  - Requires `YT_API_BASE` in `.env` pointing to your own downloader API
- **AI / Chat (via external API)**
  - `.ai <prompt>` – ask an AI backend a question or request
  - Requires `AI_API_BASE` in `.env` pointing to your own AI API
- **Group / Admin Tools**
  - `.tagall` – mention all members in a group
  - `.mute` / `.unmute` – set group to admins-only / restore normal chatting (admin only)
  - `.botmute` / `.botunmute` – mute/unmute bot responses in a group
  - `.kick`, `.add`, `.promote`, `.demote` – admin-only group management
- **Moderation**
  - `.warn`, `.warns`, `.ban`, `.unban`
  - In-memory warn counts with `WARN_LIMIT` and global ban check
- **Greetings**
  - `.welcome on|off`, `.goodbye on|off`, `.greetstatus`
  - Per-group welcome/goodbye messages on join/leave

All command implementations are split into focused modules under `commands/` and helpers (e.g. `groupGreetings.js`, `antiDelete.js`).

---

## Requirements

- Node.js 18+ (recommended)
- A WhatsApp account on your phone

This project uses a **local session** via `LocalAuth`, so QR scan is usually only needed once per environment.

---

## Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Create your `.env`**

   Copy the example and edit values:

   ```bash
   cp .env.example .env
   ```

   Important variables:

   ```env
   PORT=3000              # HTTP healthcheck port

   BOT_NAME=renbot
   BOT_VERSION=1.0.0
   PREFIX=.               # default command prefix

   # Anti-Delete / message recovery
   ANTI_DELETE=true
   ANTI_DELETE_MODE=sudo  # chat | sudo | off

   # View-once recovery
   VV_ENABLED=true
   VV_SEND_TO=chat        # chat | sudo

   # Sudo / owner (no +, or full JID like 233XXXXXXXXX@c.us)
   SUDO=233XXXXXXXXX

   # Moderation
   WARN_LIMIT=3
   ```

3. **First run & QR pairing**

   ```bash
   npm start
   ```

   - Watch the terminal for an ASCII QR code.
   - On your phone: WhatsApp → Linked devices → Link a device → scan the QR.
   - After pairing, you should see `renbot WhatsApp client is ready.`

---

## Usage overview

> Replace `.` below with your current prefix if you changed it via `setprefix`.

- **System & Info**
  - `.help` – list commands and current prefix
  - `.ping` – check that the bot is alive
  - `.info` – show bot name/version/prefix/uptime
  - `.uptime` – show how long the bot has been running
  - `.setprefix !` – change command prefix at runtime

- **Utilities**
  - `.echo hello world`
  - `.calc (2+3)*4`
  - `.qrcode https://example.com`

- **Anti-Delete & View-Once**
  - Configure via `ANTI_DELETE*` and `VV_*` env vars.
  - Reply to a view-once message with `.vv` to recover it.

- **Group Commands** (group-only, many are admin-only)
  - `.tagall` – mention all group members
  - `.mute` / `.unmute` – mute/unmute bot in that group
  - `.kick @user` – remove mentioned user(s) (admin only)
  - `.add 233XXXXXXXXX` – add number(s) to group (admin only)
  - `.promote @user` / `.demote @user` – admin role changes

- **Moderation** (group-only)
  - `.warn @user` – increment warns, auto-ban on `WARN_LIMIT`
  - `.warns @user` – show current warns
  - `.ban @user` – ban a user from using the bot
  - `.unban @user` – unban and reset warns

- **Greetings** (group-only)
  - `.welcome on|off` – toggle welcome messages on join
  - `.goodbye on|off` – toggle goodbye messages on leave
  - `.greetstatus` – show current welcome/goodbye status

All moderation, greeting, and bot mute state is persisted to a JSON file via `stateStore.js`.

---

## Notes

- This bot relies on WhatsApp Web and may break if WhatsApp changes its internals.
- Avoid aggressive or spammy automation to reduce risk of account restrictions.
- Most advanced features from `MY_TEMPLATE.md` are still to be implemented; the codebase is structured to make adding them straightforward via new command modules.
