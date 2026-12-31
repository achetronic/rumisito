<img src="static/img/logo.png" alt="Rumisito" width="180" />

# Rumisito

Tile rummy P2P for 2-4 players. No ads, no sign-up, nothing else.

## Commands

Run `make help` to list the available targets.

## Run locally

```bash
make serve
```

Open `http://localhost:8090` and play. Two tabs are enough for a full game: one creates the room and the other joins with the code. Local mode deals 2 to 4 players on a single device.

## How players connect without an account

- One player creates a room. The room name is a random code by default; share it with the others. The rest pick Join and type it.
- The browsers try to talk to each other directly. If they cannot reach each other (mobile networks, firewalls, client isolation), the game switches to public MQTT brokers as a relay.
- Every relayed message is encrypted and authenticated (AES-GCM) with a key derived from the room name; the broker only sees a hash of the room.
- The player who created the room keeps the game state and decides what is valid. Everyone else sends moves and gets the updated board.
- No accounts, no database. Name, avatar emoji and language stay in this browser.

The room key uses WebCrypto, which browsers only expose on secure origins. `http://localhost` is one. Everyone needs internet access. Nothing to install.

## Privacy and telemetry

No telemetry or analytics today. If added later, it will only count how many people use the app, with no game data or profiles.

## Tests

```bash
make test
```

Each area has its own target: `test-engine`, `test-arrange`, `test-crypto`, `test-session`, `test-game`, `test-pwa` and `test-ui`.

## Publishing

`.github/workflows/pages.yml` deploys `static/` to GitHub Pages when started by hand from the Actions tab, after enabling Pages in the repository settings.

---

From Canary Islands 🇮🇨 with love ❤️
