# The World Beyond: Odyssey

A first-person fantasy adventure for learning **Go, Crypto/Web3 and Gno** through exploration, lessons, quizzes and puzzles.

> This is a separate evolution of the original World Beyond project. The original repository is not modified.

## Current build

- Original game logic and eight puzzle chambers copied into this repository.
- Gno realm package and its tests copied into `realm/`.
- **Odyssey Academy** now has a clearer study layout, topic tabs, lesson progress indicator, and quiz feedback:
  - Go foundations: variables, types, operators, conditions, loops, functions, slices, maps, structs, pointers, interfaces and errors.
  - Crypto/Web3: blockchain basics, keys, wallets, transactions, smart contracts, gas, consensus, hashing and security.
  - Gno: realms, persistent state, caller validation, determinism and testing.
  - Knowledge-check quizzes with explanations.
- - The final treasure screen now has a dedicated completion reveal, a warm treasure glow, and a direct route to the Academy.

## Run locally

Serve the `docs/` directory over HTTP (ES modules do not work reliably from a `file://` URL). For example:

```bash
cd docs
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Important status

This is an active migration and upgrade, not a finished hackathon release. The 3D assets and Three.js runtime have been copied into this repository. The browser game is currently playable in practice mode. Adena wallet signing is NOT yet integrated, and the Gno realm address/network configuration has not been verified as a live deployment. On-chain progress and rewards must not be claimed until the realm is tested and deployed and wallet transactions are confirmed.

## Safety

- Never enter a seed phrase or private key into the game.
- Wallet connection and transaction approval must remain separate.
- Show transaction details in the wallet and verify confirmed on-chain state before unlocking rewards.
- Use test wallets and test networks during development.

## Structure

- `docs/`: browser game and learning content
- `realm/`: Gno realm source and tests
