# Mesa virtual de D&D — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A self-hosted 3D virtual tabletop for D&D 5e (DM + up to 5 players) with maps+grid, 3D minis, server dice, DM audio broadcast and PDFs.

**Architecture:** One Node.js process serves static client files and a Socket.IO endpoint. All game logic lives in pure server modules (`room`, `dice`, `grid`, `visibility`) that are unit-tested; `index.js` only wires sockets/HTTP to them. The server is authoritative and sends each client a state already filtered for its role. The browser client is plain ES modules (no build step) using an import map that points at files served from `node_modules`.

**Tech Stack:** Node.js ≥ 20, Express 4, Socket.IO 4, multer, three (r16x), pdfjs-dist 4, vitest, socket.io-client (tests).

**Spec:** `docs/superpowers/specs/2026-11-26-mesa-virtual-design.md`

## Global Constraints
- UI text in Portuguese (pt-BR).
- One server = one table. Data dir: `./dados` (state `dados/mesa.json`, files `dados/arquivos/`). Override with env `MESA_DADOS`.
- Port from env `PORT`, default `3000`.
- All traffic over one HTTP/WebSocket origin (Cloudflare Tunnel friendly). No peer-to-peer.
- Limits: map 50 MB (png/jpg/webp), mini 100 MB (glb/gltf/stl), PDF 200 MB. Max 6 connected people. Max 100 dice per roll.
- Square = 1.5 m; diagonal = 1.5 m (Chebyshev distance).
- Size categories: `pequeno`/`medio` = 1, `grande` = 2, `enorme` = 3, `imenso` = 4 squares.
- Hidden things are never sent to players (filtered server-side), not just hidden in the UI.
- Desktop Chrome/Edge/Firefox. DM audio capture requires Chrome/Edge.

## Review Focus
1. Player joins or reconnects while music plays → hears it within ~3 s (server caches the audio header chunk). Test in Task 7.
2. A hidden mini moved by the DM → no event or state reaches players that reveals it. Test in Task 3 and Task 5.
3. Wrong file type or oversize upload → clear pt-BR error, server keeps running. Test in Task 6.
4. Server killed mid-save → `mesa.json` still valid (write tmp + rename). Test in Task 4.
5. A player requests another player's private PDF URL directly → 403. Test in Task 6.

---

### Task 1: Project scaffold + dice
**Files:** Create `package.json`, `server/dice.js`, `tests/dice.test.js`, `.gitignore` (`node_modules`, `dados`).
**Interfaces — Produces:** `rollDice(expr: string, rng?: () => number) => { expr, rolls: number[], kept: number[], modifier: number, total: number }`; throws `Error` with pt-BR message on invalid input. Supported: `NdX`, `NdX+M`, `NdX-M`, `dX` (N=1), `2d20kh1`, `2d20kl1`. X ∈ {4,6,8,10,12,20,100}. N 1..100.
- [ ] Tests: `rollDice('2d6+3', fixedRng)` total matches; `'1d20-1'`; `'d8'` → 1 roll; `'2d20kh1'` keeps max, `'2d20kl1'` keeps min; `'101d6'` throws "máximo de 100 dados"; `'2d7'` throws; `'abc'` throws "rolagem inválida"; whitespace and uppercase `' 2D6 + 1 '` accepted; every roll in 1..X over 1000 random rolls.
- [ ] Run `npx vitest run tests/dice.test.js` → FAIL; implement; → PASS. Commit.

### Task 2: Grid math
**Files:** `server/grid.js` (also imported by the client — keep it dependency-free ESM), `tests/grid.test.js`.
**Interfaces — Produces:** `snapToCell(x, z, grid) => {col, row}`; `cellCenter(col, row, grid, size=1) => {x, z}`; `distanceMeters(a:{col,row}, b:{col,row}) => number` (Chebyshev × 1.5); `SIZE_SQUARES = {pequeno:1, medio:1, grande:2, enorme:3, imenso:4}`. `grid = { cellSize: number (world units), offsetX, offsetZ, color, opacity, visible }`. World units: 1 unit = 1 square at default `cellSize: 1`.
- [ ] Tests: snap of a point just inside a cell; negative coordinates; offset shifts cells; `distanceMeters({0,0},{3,1}) === 4.5`; diagonal `{0,0}->{2,2}` = 3; size-2 center lies on a grid line intersection. FAIL → implement → PASS. Commit.

### Task 3: Room model, permissions, visibility
**Files:** `server/room.js`, `server/visibility.js`, `tests/room.test.js`, `tests/visibility.test.js`.
**Interfaces — Produces:**
- `createRoom() => Room` where `Room = { maps: Map[], activeMapId, minis: Mini[], docs: Doc[], diceLog: Roll[], tokens: { dm, player } }`.
- `Map = { id, name, file, grid, locked }`, `Mini = { id, name, file, format:'glb'|'gltf'|'stl', color, size, col, row, rotation, ownerName|null, hidden, locked, mapId }`, `Doc = { id, name, file, uploader, visibleTo: 'todos' | <playerName> }`, `Roll = { id, who, expr, rolls, kept, total, secret, at }`.
- `applyAction(room, user:{name, role:'dm'|'player'}, action:{type, ...}) => { ok:true, events: Event[] } | { ok:false, error: string }`. Action types: `map.add, map.activate, map.grid, map.lock, map.remove, mini.add, mini.move{id,col,row}, mini.rotate, mini.update{id, patch}` (DM: hidden/locked/ownerName/size/color/name), `mini.remove, doc.add, doc.remove, dice.roll{expr, secret}, focus{x,z}`.
- Rules: player may `mini.move/rotate` only when `ownerName===user.name && !locked && !hidden`; player may `mini.add` (becomes owner, hidden:false); player `dice.roll` secret forced false; `doc.remove` by uploader or DM; everything else DM only. Errors in pt-BR ("sem permissão").
- `viewFor(room, user) => PublicState` (DM sees all; player: no hidden minis, docs only `todos` or own name or own uploads, diceLog without other people's secret rolls, no tokens). `eventVisibleTo(event, room, user) => boolean`.
- [ ] Tests: player moves own mini OK; moves other's → error; moves locked → error; DM hides mini → `viewFor(player)` lacks it and `eventVisibleTo(moveEvent)` false for player; secret DM roll invisible to player; private doc visible only to target + uploader + DM; player cannot `map.activate`; tokens never in player view. FAIL → implement → PASS. Commit.

### Task 4: Persistence
**Files:** `server/store.js`, `tests/store.test.js`.
**Interfaces — Produces:** `loadRoom(dir) => Room` (creates with fresh tokens if missing; tokens = 24 random bytes base64url); `saveRoom(dir, room) => Promise<void>` (writes `mesa.json.tmp` then `rename`); `createSaver(dir, room, delayMs=300) => { schedule(), flush() }` (debounced).
- [ ] Tests: round-trip; a leftover garbage `mesa.json.tmp` doesn't break `loadRoom`; `mesa.json` unchanged until rename (simulate by checking file content during write via mocked fs or by writing invalid tmp and loading); tokens persist across loads. FAIL → implement → PASS. Commit.

### Task 5: Server wiring (HTTP + sockets)
**Files:** `server/index.js`, `server/config.js`, `tests/socket.test.js`.
**Interfaces — Consumes:** Tasks 1–4. **Produces:** `startServer({ dataDir, port }) => Promise<{ url, close() }>`. Socket handshake `auth: { token, name }` → role from token (`dm`/`player`), reject wrong token and empty/duplicate name ("nome já em uso") and 7th person ("mesa cheia"). Client→server: `acao` (Action) with ack `(result)`. Server→client: `estado` (PublicState, on join), `evento` (Event, filtered by `eventVisibleTo`), `pessoas` (list of `{name, role}`). On start prints and writes `dados/LINKS.txt` with `http://localhost:PORT/?k=<dm token>` and `...?k=<player token>`. Route `POST /api/nova-chave` (DM token in header `x-chave`) regenerates player token. Static: `client/` at `/`, `node_modules/three` at `/vendor/three`, `node_modules/pdfjs-dist` at `/vendor/pdfjs`.
- [ ] Integration tests (real server on random port, socket.io-client): DM and player join; player receives `estado` without hidden minis; DM `mini.update hidden` then `mini.move` → player gets no `evento` for it; wrong token rejected; 7th connection rejected; duplicate name rejected; state survives `close()` + restart. FAIL → implement → PASS. Commit.

### Task 6: Uploads and file serving
**Files:** `server/uploads.js`, `tests/uploads.test.js`.
**Interfaces — Produces:** routes `POST /api/upload/:tipo` (`tipo` ∈ `mapa|mini|pdf`, auth header `x-chave` + `x-nome`, multipart field `arquivo`) → `{ file, name }`; checks extension and magic bytes (PNG/JPEG/WEBP/`glTF`/PDF; STL any); limits from Global Constraints; errors `{erro}` pt-BR with status 400/413. `GET /arquivos/:file?k=&n=` streams the file; for PDFs checks the doc's visibility for that user → 403. Upload only stores; the client then sends the matching `acao` (`map.add`/`mini.add`/`doc.add`).
- [ ] Tests: valid png accepted; `.exe` renamed to `.png` rejected; 51 MB map → 413 (use a stream, don't allocate); player fetching another player's private PDF → 403; DM can fetch it; server still answers after a rejected upload. FAIL → implement → PASS. Commit.

### Task 7: Audio relay
**Files:** `server/audio.js`, wire in `server/index.js`, `tests/audio.test.js`.
**Interfaces — Produces:** socket events: DM emits `audio:inicio {mime}` then `audio:pedaco <ArrayBuffer>` repeatedly, `audio:fim`. Server: keeps `{mime, header: first chunk, recent: last 3 s of chunks}`; forwards each chunk to players as `audio:pedaco`; on player join while live sends `audio:inicio {mime}` + header + recent. Only DM may send audio.
- [ ] Tests: player joining mid-stream receives `audio:inicio` then header chunk first; player cannot send `audio:pedaco` (ignored); `audio:fim` forwarded. FAIL → implement → PASS. Commit.

### Task 8: Client shell and connection
**Files:** `client/index.html` (import map for `three`, `three/addons/`, `pdfjs`), `client/css/app.css`, `client/js/main.js`, `client/js/net.js`, `client/js/ui/entrada.js`.
**Interfaces — Produces:** `net.connect(token, name) => Promise<Net>`; `Net = { state, role, me, send(action) => Promise<result>, on(evt, fn) }`; `Net` applies `evento`s to `state` locally (same reducer shape as server events) and emits `mudou`. Layout per spec sketch: table left, right column (Dados, Música, Documentos), bottom bar (pessoas, vista de cima, DM tools). Entry screen asks name (remembered in localStorage) and reads `?k=`.
- [ ] Manual check (`npm start`, open DM and player links in two windows): both see each other in the people bar; error text shows for wrong link. Commit.

### Task 9: 3D table, map and grid
**Files:** `client/js/mesa/cena.js`, `client/js/mesa/mapa.js`, `client/js/mesa/grade.js`.
**Interfaces — Produces:** `createScene(container) => { scene, camera, renderer, controls, setTopView(bool), focus(x,z) }` (OrbitControls; top view = orthographic-like overhead with rotate disabled); `showMap(map, url)` (plane sized from image aspect, `cellSize` world units per square); `drawGrid(grid, mapSize)` (line segments, color/opacity, toggle). Handles `focus` events (camera tween ~0.6 s).
- [ ] Manual: upload a map (Task 14 UI or temporary console), grid aligns with a printed-grid battle map after adjusting size/offset; resize window keeps aspect. Commit.

### Task 10: Minis
**Files:** `client/js/mesa/minis.js`.
**Interfaces — Consumes:** `grid.js` (`snapToCell`, `cellCenter`, `distanceMeters`, `SIZE_SQUARES`). **Produces:** `syncMinis(minis, state)`; loaders GLTFLoader / STLLoader (STL gets `MeshStandardMaterial` with `mini.color`); normalize: bounding box height → 1.2 × footprint, footprint = size squares; drag with raycast on the table plane, ghost + label "4,5 m" while dragging, send `mini.move` on drop; reject drag for not-owned/locked (cursor not-allowed). DM sees hidden minis semi-transparent. Selected mini shows small panel: rotate (Q/E), and for DM: esconder/revelar, travar, dono, tamanho, cor, apagar.
- [ ] Manual: glb, gltf and stl load; player can't drag DM's goblin; hidden goblin invisible on player screen; distance label correct for a 3-square diagonal (4,5 m). Commit.

### Task 11: Dice UI
**Files:** `client/js/ui/dados.js`. Buttons d4…d100, text field, Vantagem/Desvantagem buttons (send `2d20kh1`/`2d20kl1`), DM "secreta" checkbox, history list (newest on top; shows who, expr, each die, total; secret marked 🔒). Errors shown inline.
- [ ] Manual with two windows. Commit.

### Task 12: Music UI
**Files:** `client/js/ui/musica.js`. DM: button "Transmitir som" → `getDisplayMedia({audio:true, video:true})`, drop video track, `MediaRecorder` with `audio/webm;codecs=opus` (fallback `audio/webm`), timeslice 250 ms → `audio:pedaco`; "Parar". Shows hint "marque Compartilhar áudio da aba" if no audio track. Player: on `audio:inicio` create `MediaSource` + `SourceBuffer(mime)`, append chunks queued, keep playback ≤ 2 s behind live (if buffered end − currentTime > 2.5, jump); volume slider + "Parar de ouvir"; first-play needs a click ("Clique para ouvir a música") due to autoplay rules.
- [ ] Manual: DM plays a YouTube tab; player in Firefox and Chrome hears it; player reloads page and hears again within 3 s. Commit.

### Task 13: Documents UI
**Files:** `client/js/ui/documentos.js`, `client/js/ui/janela.js` (draggable/resizable window). Upload PDF (drag onto page or button) with visibility select (Todos / each person); list visible docs; open in a window with pdf.js (`/vendor/pdfjs/build/pdf.mjs`, worker `pdf.worker.mjs`), page nav and zoom; uploader/DM can remove.
- [ ] Manual: 300-page PDF opens fast (render on demand); private doc not listed for the third person. Commit.

### Task 14: DM tools
**Files:** `client/js/ui/mestre.js`. Map library (drag-drop image onto table = upload + `map.add`), activate, remove, lock; grid panel (size, offset X/Z, color, opacity, on/off) with live preview, sends `map.grid`; "Olhem aqui" mode (click table → `focus`); "Nova chave dos jogadores" (calls route, shows new link); drag-drop of a 3D file onto the table = upload + `mini.add` at drop cell. Players also get drag-drop of minis (own) and PDFs.
- [ ] Manual: full DM flow from empty table to a battle in under 2 minutes. Commit.

### Task 15: Install guide, manual test script, final check
**Files:** `README.md` (pt-BR, short), `docs/INSTALACAO.md` (Ubuntu: Node 20 via NodeSource, clone/copy, `npm ci --omit=dev`, systemd service `mesa-dnd.service`, Cloudflare Tunnel quick + named tunnel, where links are), `docs/TESTE-MANUAL.md` (checklist covering Tasks 8–14 and Review Focus 1–5).
- [ ] `npm test` all green; run through TESTE-MANUAL in a local browser; fix; commit.
