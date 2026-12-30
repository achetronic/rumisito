# Rumisito

Tile rummy P2P for 2-4 players. No ads, no sign-up, nothing else.

## Commands

Run `make help` to list the available targets.

## Run locally

```bash
make serve
```

Open `http://localhost:8090` and play. Two tabs are enough for a full game: press **Create room** in one and **Join room** with the code in the other. **Play here** runs a two-player game on a single screen.

The room key uses WebCrypto, which browsers only expose on secure origins. `http://localhost` counts as secure; a phone on the same LAN loading `http://<ip>:8090` does not, so the relay is unavailable there.

## How a turn is validated

The player sends the final layout of the table with the ids of every tile in it. The host engine checks that every set is valid, that no table tile disappeared, that at least one rack tile was used, that the first meld adds up to 30 points and that joker rules hold. Rejections come back with a reason.

## How players connect without an account

- One player creates a room. The room name is a random code by default; share it with the others. The rest pick Join and type it.
- The browsers try to talk to each other directly. If they cannot reach each other (mobile networks, firewalls, client isolation), the game switches to public MQTT brokers as a relay.
- Every relayed message is encrypted and authenticated (AES-GCM) with a key derived from the room name; the broker only sees a hash of the room.
- The player who created the room keeps the game state and decides what is valid. Everyone else sends moves and gets the updated board.
- No accounts, no database. Name, avatar emoji and language stay in this browser.

Everyone needs internet access. Nothing to install.

## Privacy and telemetry

No telemetry or analytics today. If added later, it will only count how many people use the app, with no game data or profiles.

## Tests

```bash
make test
```

| Target | Covers |
|:--|:--|
| `make test-engine` | Deck, sets, scoring, turns, draws, penalties, round winner |
| `make test-arrange` | Table arrangement solver against a brute-force reference, exhaustive small domains, shrinking, performance |
| `make test-crypto` | Room key, sealing, topic ids |
| `make test-session` | Handshake, snapshots, rejection, turn timer |
| `make test-game` | Full game loop between host and guest |
| `make test-ui` | Lobby, selection, set building, clock, curtain |

## Publishing

`.github/workflows/pages.yml` deploys `static/` to GitHub Pages when started by hand from the Actions tab, after enabling Pages in the repository settings.

---

From Canary Islands 🇮🇨 with love ❤️
