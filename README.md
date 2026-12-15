# The World Beyond: Learning Odyssey

A browser-based fantasy learning experience with separate, focused academies for **Python** and **Go**, alongside the original first-person 3D adventure.

> This is a separate evolution of the original World Beyond project. The original repository is not modified.

## Learning experiences

- **Python Academy** — a calm, beginner-friendly interface covering first programs, variables, data types, operators, conditions, loops, strings, lists and dictionaries, functions, and debugging.
- **Go Developer Lab** — a distinct technical interface covering Go basics, variables, types, operators, conditions, loops, functions, slices, maps, structs, pointers, interfaces and error handling.
- Each academy has lesson explanations, code examples, output-prediction quizzes, guided code-writing tasks, debugging challenges, hints and browser-local progress.
- The 3D fantasy adventure remains available as a separate experience, with Go logic challenges and collectible parchment lessons.

## Important implementation notes

- This learning edition does not connect to a wallet, faucet, cryptocurrency token, RPC endpoint or blockchain.
- The code-writing exercises use guided checks for key concepts. They do not execute arbitrary code or replace a real Python/Go compiler.
- AI tutoring is not connected yet. Current hints are prewritten learning hints; a real AI mentor requires a secured backend service.
- Progress is stored locally in the learner's browser.

## Run locally

Serve the `docs/` directory over HTTP (ES modules do not work reliably from a `file://` URL):

```bash
cd docs
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Structure

- `docs/index.html`: 3D game and learning entry point
- `docs/python.html`: separate Python Academy
- `docs/go.html`: separate Go Developer Lab
- `docs/game.js`, `docs/chambers.js`: 3D adventure and Go challenges
- `docs/assets/`, `docs/lib/`: game assets and Three.js runtime
