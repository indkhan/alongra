# 0016 — WhatsApp via WhatsApp Web

- Status: Superseded by [0027](0027-whatsapp-wacli-read-only.md)
- Date: 2026-12-06

## Context
Personal WhatsApp accounts have no official API; unofficial libraries risk bans. Driving the desktop app would borrow my screen.

## Decision
- WhatsApp Web runs in the agent's own Chrome profile (box-browser), linked once as a device via QR.
- Agents read chats and download media there.
- **Read receipts are acceptable** — contacts may see that I've "read" a message when an agent opens it.

## Consequences
- Works in the background without touching my desktop.
- UI automation of WhatsApp Web may break when WhatsApp changes its UI; agents adapt (breathing room) rather than relying on brittle selectors.
