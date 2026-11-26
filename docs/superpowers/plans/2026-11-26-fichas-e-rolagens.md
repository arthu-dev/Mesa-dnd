# Fichas de imagem, cor de dono e rolagens salvas — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Image minis as flat round tokens, a fixed color per person shown on every piece, and per-browser saved dice rolls.
**Architecture:** Server gains `room.colors` (assigned on join, sent in every snapshot) and accepts image minis (`format: 'imagem'`). Client draws image minis as a textured disc + colored ring, colors 3D bases by owner, and keeps saved rolls in localStorage, validating with the dice parser moved to `shared/`.
**Tech Stack:** existing (Node, Socket.IO, three, vitest, playwright-core).
**Spec:** `docs/superpowers/specs/2026-11-26-fichas-e-rolagens-design.md`

## Global Constraints
- DM color `#e0a84f`. Player palette, in order: `#4f8fe0 #5fc27a #9b6fe0 #e0605a #4fc7c7 #e07bb8 #e0904f #a8d24f`; after 8 players, reuse from the start.
- Image minis: png/jpg/jpeg/webp, mini limit 100 MB, magic-byte checked like maps.
- Saved rolls: localStorage key `mesa:rolagens`, value `[{nome, expr}]`; every storage access in try/catch.
- Unowned piece color = DM color.

## Review Focus
1. Non-square portrait → cropped to a circle without stretching (test in Task 3).
2. Owner changed by the DM → ring color updates without reloading (Task 3).
3. Corrupt/unavailable localStorage → dice panel still works, save shows a warning (Task 4).
4. A 9th distinct player name → still gets a color (Task 1).
5. Player leaves and rejoins → same color (Task 1).

---
### Task 1: Server — colors and image minis
**Files:** `server/room.js`, `server/visibility.js`, `server/index.js`, `server/uploads.js`, move `server/dice.js` → `shared/dice.js` (update imports), tests `tests/room.test.js`, `tests/uploads.test.js`, `tests/socket.test.js`.
**Produces:** `assignColor(room, user) => string` (DM always `#e0a84f`; stores players in `room.colors[name]`); `viewFor(...).colors: {[name]: color}`; `mini.add` accepts `format: 'imagem'`; upload `tipo=mini` accepts image extensions.
- [ ] Tests: DM color fixed; first two players get palette[0], palette[1]; same name again keeps its color; 9th player gets palette[0]; snapshot has `colors`; `mini.add` with `format:'imagem'` ok; png upload as mini → 200; join assigns color (socket test). RED → implement → GREEN; `npx vitest run`. Commit.

### Task 2: Owner colors on 3D minis and people bar
**Files:** `client/js/mesa/minis.js`, `client/js/ui/barra.js`, `client/js/cores.js` (`ownerColor(state, mini) => string`), `tests/e2e/cores.test.js`.
- [ ] E2E: base of a player's mini has that player's color; DM's mini has `#e0a84f`; DM changes owner → base color changes; people bar chip shows a color dot. RED → implement → GREEN. Commit.

### Task 3: Image tokens
**Files:** `client/js/mesa/minis.js` (branch for `format==='imagem'`), `client/js/ui/soltar.js` (images: DM drop on table → map as today; "Adicionar miniatura" accepts images; player dropping an image → token), `tests/e2e/fichas.test.js`.
- Token: `CircleGeometry(r=0.45·footprint)` lying flat at y=0.02, texture cropped to center square (UV repeat/offset by aspect), `RingGeometry` border width 0.06·footprint in owner color.
- [ ] E2E: 400×200 image → token loaded, flat (height < 0.1), width ≈ 0.9 footprint, texture repeat < 1 on the long axis (no stretch); drag snaps like 3D; hidden ghost for DM; owner change updates ring color. RED → implement → GREEN. Commit.

### Task 4: Saved rolls
**Files:** `client/js/ui/dados.js`, `tests/e2e/rolagens.test.js`.
- UI: `#nome-rolagem` input, `#salvar-rolagem` button, list `#rolagens-salvas` with buttons `[data-rolagem]` and ✕ `[data-apagar]`.
- [ ] E2E: save "Ataque" `1d20+5` → button appears, survives reload, click rolls `1d20+5`; empty name uses the formula; invalid formula not saved + error; ✕ removes; localStorage throwing → panel works and save shows warning. RED → implement → GREEN. Commit.

### Task 5: Docs, full suites, push
- [ ] README usage lines; `npm test` + `npm run test:e2e` green; merge to master; push.
