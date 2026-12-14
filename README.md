# The World Beyond: Odyssey

A first-person fantasy adventure for learning **Go, Crypto/Web3 and Gno** through exploration, lessons, quizzes and puzzles.

> This is a separate evolution of the original World Beyond project. The original repository is not modified.

## Current build

- Original game logic and eight puzzle chambers copied into this repository.
- Gno realm package and its tests copied into `realm/`.
- **Odyssey Academy** added to the game UI:
  - Go foundations: variables, types, operators, conditions, loops, functions, slices, maps, structs, pointers, interfaces and errors.
  - Crypto/Web3: blockchain basics, keys, wallets, transactions, smart contracts, gas, consensus, hashing and security.
  - Gno: realms, persistent state, caller validation, determinism and testing.
  - Knowledge-check quizzes with explanations.
- The Academy pauses movement while it is open.

## Run locally

Serve the `docs/` directory over HTTP (ES modules do not work reliably from a `file://` URL). For example:

```bash
cd docs
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Important status

This is an active migration and upgrade, not a finished hackathon release. The original binary 3D model/texture assets and Three.js vendor files still need to be migrated and verified. The current copied wallet flow is not yet a finished Adena signing integration. Do not treat the existing realm address or network configuration as proof of a live deployment.

## Safety

- Never enter a seed phrase or private key into the game.
- Wallet connection and transaction approval must remain separate.
- Show transaction details in the wallet and verify confirmed on-chain state before unlocking rewards.
- Use test wallets and test networks during development.

## Structure

- `docs/`: browser game and learning content
- `realm/`: Gno realm source and tests
