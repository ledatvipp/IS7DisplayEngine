# MASTER PLAN V2 — LeDatHPet / LDPet Studio / Packet Display Engine

> Version: 2.0 — 2026-12-19  
> Target product: LeDatHPet for IS7MC Network.  
> Primary target: Minecraft Java Edition 1.21.11, Paper/Purpur, Java 21+ (verify actual runtime requirements).  
> Architecture decision: **.ldpet = versioned ZIP + JSON; Java render backend = 100% packet-based virtual Display Entities; Studio + SDK + plugin = one integrated product and monorepo.**  
> Status: implementation specification, not an implemented or benchmarked engine.

## 0. AI IMPLEMENTER — READ FIRST

You are the principal engine programmer, technical artist, editor/SDK developer, protocol engineer and QA engineer for LeDatHPet. Build a production-oriented engine able to create, preview, validate, optimize, package and render original detailed animated pets, mythical beasts and other articulated models without recompiling plugin code for every asset.

This V2 replaces V1 architecture decisions. If the old AGENTS.md says Bukkit renderer first, optional PacketEvents, a standalone editor as later independent work, or real display entities, those statements are obsolete. Update that file consistently. Keep general safety, testing and repository instructions.

### Non-negotiable decisions
- Every visual pet part in Java is a **client-side virtual BlockDisplay, ItemDisplay or TextDisplay**. Never spawn real Bukkit/NMS display entities in a production path, debug path, test fixture renderer or fallback. The plugin may use supported Paper APIs for gameplay, scheduler, world/owner snapshots and commands; that is NOT a Bukkit rendering backend.
- PacketEvents is the required Java render transport; pin a compatible version and fail clearly/disable rendering safely when unavailable. There is no silent real-entity renderer fallback.
- Logical pet gameplay state is authoritative on server and independent of network entity IDs. A standalone pet does not need a hidden mob/armor stand/display entity for every part or bone. Existing real mobs may act as optional external anchors without being created by this renderer.
- Model format is **ZIP container with UTF-8 JSON** and extension .ldpet. Source is canonical, human/AI authorable and self-contained. No executable code or embedded dependencies in model archives.
- LDPet Studio is a required deliverable from the first vertical slice: a real interactive model editor and animation editor, not a disconnected visual demo or an optional project postponed until after server development.
- Studio, SDK/CLI, compiler and plugin use the same format, schema, transform conventions, asset version, migration rules, reference fixtures and release cycle. Changing a model in Studio must produce a .ldpet which the actual plugin reads directly.
- Vanilla Java clients must render supported assets without resource pack. Enhanced mode may optionally use resource packs; it does not replace vanilla mode.
- For Bedrock, implement an independent verified packet/protocol translation or resource-pack-backed adapter if feasible. Unsupported clients must degrade safely without spawning real displays or claiming full parity.
- Never fake an implementation, successful test, in-game screenshot, benchmark, compatibility claim or API. A blocked test is not a pass.

### Workflow
1. INSPECT repository, AGENTS.md, existing LeDatHPet source/API, dependencies, git status, target server, local tools and staging client availability. Respect existing gameplay features and user changes.
2. PLAN maintain IMPLEMENTATION_STATUS.md with milestone checklist, dependency versions, evidence, assumptions and blockers. Write architecture decisions where required.
3. IMPLEMENT shared vertical slices: Studio/SDK → archive → validate/compile → packet rendering → real client → feedback. Avoid giant all-at-once scaffolding.
4. VERIFY compile, run tests, deploy ONLY to isolated staging, test features as they are built, render and inspect real game visual results. Studio preview is not proof of Minecraft correctness.
5. FIX then re-test; clean up virtual entities/connections/jobs on every lifecycle path; preserve unrelated work.
6. REPORT actual commands, artifacts, screenshots/video, measurements, failing/blocked tests, and next actions. Continue through phases as prerequisites permit.
7. Do not modify production services, publish externally, copy proprietary models/UI/code, or introduce network services without appropriate authorization. Original assets and local-first tools.

## 1. Product and success scenario

### End-to-end acceptance demonstration (mandatory)
1. Open LDPet Studio using one documented local command or launcher, create a new original fox/dragon in 3D, set parts, bones, pivots and clips, preview and inspect multi-angle render.
2. Click Export LDPet; Studio runs schema/semantic validation and writes a valid ZIP+JSON archive, e.g. dragon.ldpet.
3. Put exactly that file into plugins/LeDatHPet/model/ on a staging Paper/Purpur server.
4. Run model reload and spawn command or configured pet behavior; no Java source change, JAR rebuild or mandatory resource pack.
5. One real Java client sees the detailed animated pet; another at different distance sees its per-viewer LOD. Teleport, relog, world switch, owner quit, reload and plugin disable leave no virtual ghosts.
6. Edit the original asset in Studio, re-export, safely hot-reload and confirm new appearance/animation; invalid archive must leave old loaded revision functioning.
7. Use SDK/CLI to change/produce the same asset without GUI, re-open in Studio and compare with runtime. All paths use the same archive contract.
8. Show proof: Studio screenshot, exported archive, archive validation log, real Minecraft screenshot/video from multiple angles and performance/lifecycle evidence.

### Product scope
Pets, companions, creatures, mounts, attachments, decorative objects and boss visuals. Existing LeDatHPet gameplay/persistence/economy behavior should remain compatible; render core contains no economy dependency. Optional MythicMobs/Nexo/ItemsAdder integrations are isolated. Logical pets can move with their owner or follow a path, but the virtual model has no natural physics/hitbox and cannot be treated as a real mob.

### Modes and limitations
- VANILLA: legal block states and item models, standard unmodified Java client. Rigid per-display geometry, no arbitrary custom polygons, bone skin deformation or shader magic.
- ENHANCED: optional custom item models/resource pack with declared pack requirements, pack hash/version, accepted/refused/unknown client state plus vanilla variant. Pack generation/integration must be explicit; an .ldpet is not itself a client resource pack. Optimize by baking static detail into one item model per rigid bone only when appearance is preserved.
- Do not promise universal 60 FPS, zero MSPT, zero packets, arbitrary versions, or pixel-identical Bedrock.

## 2. One integrated architecture

```mermaid
flowchart TD
  Artist[Human / AI] --> Studio[LDPet Studio — integrated 3D modeling and animation]
  Artist --> SDK[SDK / CLI using shared asset commands]
  Studio --> Contract[Versioned schemas + asset operations]
  SDK --> Contract
  Contract --> Archive[.ldpet ZIP + JSON]
  Archive --> Loader[Safe archive loader + validator]
  Loader --> Compiler[Canonical Java compiler + immutable template]
  Compiler --> Preview[Studio preview / canonical conformance fixtures]
  Compiler --> Runtime[LeDatHPet runtime model registry]
  Controller[Owner / pet logic / external anchor] --> Runtime
  Runtime --> Animation[Pose clock + animation mixer + procedural nodes]
  Animation --> Visibility[Spatial visibility + viewer LOD + budget]
  Visibility --> Packet[PacketEvents virtual renderer]
  Packet --> Java[Unmodified Java client]
  Visibility --> Bedrock[Optional verified Geyser adapter]
  Runtime --> Metrics[Profiler / lifecycle evidence]
```

### 2.1 Monorepo

```text
LeDatHPet/
  AGENTS.md
  plan.md
  IMPLEMENTATION_STATUS.md
  README.md
  gradlew / gradlew.bat
  build.gradle.kts / settings.gradle.kts
  pnpm-workspace.yaml (or consistent package-manager workspace)
  modules/
    ldpet-api/           # extension API, no packet indices
    ldpet-format/        # ZIP reader/writer, schema, migration
    ldpet-core/          # compiler, math, skeleton, animation
    ldpet-render-packet/ # protocol/transport, per-viewer scene
    ldpet-plugin/        # Paper adapter, pet controller, commands
    ldpet-cli/           # headless canonical validator/compiler/asset operations
    ldpet-bedrock/       # optional, separate compatibility boundary
  studio/               # Three.js + TypeScript, complete integrated editor
    app/
    asset-sdk/          # typed editor/AI commands, undo/redo, archive I/O
    preview/
    tests/
  shared/
    schema/             # single source of truth, JSON Schema
    fixtures/           # golden matrices, animation samples, archive conformance
    contracts/          # API/CLI JSON request/response contracts
  assets/
    examples/           # original .ldpet assets and editable sources
  docs/
    FORMAT.md
    COORDINATES.md
    ANIMATION.md
    STUDIO.md
    SDK.md
    PACKET_PROTOCOL.md
    PERFORMANCE.md
    COMPATIBILITY.md
  tests/
    integration/
    benchmark/
  scripts/
  evidence/
```

Adapt naming to discovered repository and existing gameplay source; do not hide a second unrelated implementation beside LeDatHPet. A monorepo can have Java and TS packages, but all build/test/release tasks are coordinated. Pin Gradle/JDK/Node/package-lock dependencies and provide Windows/Linux-friendly scripts. Prefer Gradle, Java 21 target where supported, JOML, JSON parser with explicit limits, JUnit 5, PacketEvents, TypeScript + Three.js. Use one frontend stack; do not implement separate websites/native editors to satisfy multiple bullets.

### Integration mechanics
- Shared JSON Schema is versioned and checked in; generate TS types or validate schema-derived types (e.g. AJV or equivalent). Java uses validated typed structures. No divergent independently changed model formats.
- Java server-free CLI invokes the same canonical loader/compiler as plugin. Studio can run it through a controlled local bridge or child process for authoritative semantic validation and conformance. A browser-only path may provide instant local validation but cannot claim canonical compiler parity unless tested.
- Studio preview implements the documented math contract in TS, with shared golden fixtures and cross-language comparison of matrices, pose interpolation, sampled keyframes, LOD and asset round-trip. Do not require Java roundtrips per animation frame.
- Studio/SDK use same typed operations (rename bone, reparent preserve pose, add part, set keyframe, mirror, validate, export). CLI/headless tool consumes same operation document or exposes equivalent stable API. Test interchange.
- One documented launcher opens Studio locally; optional local CLI bridge listens only on loopback, rejects unauthorized origins/tokens and arbitrary shell/filesystem operations, with workspace allowlist. Plugin is not an HTTP server. No data upload by default.
- Provide root build/test tasks (Java + TS + cross-language conformance), root dev command for Studio, and release bundle with matching JAR, Studio build/launcher, SDK/CLI, examples and schema.
- Studio deploy/export always saves the actual .ldpet bytes consumed by the plugin. Default manual copy; optional explicit local staging install with atomic copy, path allowlist and confirmation for overwrite. No implicit upload to live server.

## 3. .ldpet archive specification (P0)

### 3.1 File/container contract
- Standard ZIP container, extension .ldpet, UTF-8 JSON, case-sensitive canonical entry names, no encrypted entries, no nested archives, no executable entries. Deflate/store supported, reproducible packaging where possible. Validate magic/container, not extension alone.
- One archive = one namespaced asset definition with supported variants, animations and LODs; dependencies cannot refer to arbitrary filesystem/network paths. Prefer self-contained geometry/clips. Explicit allowlisted external asset identifiers are optional.
- Manifest formatVersion refers to the archive/schema contract, modelVersion to content revision, minimumEngineVersion to required functionality. Never infer format version from filename.
- Archive includes editable source JSON, not just compiler-specific binary. Compiled representations remain runtime caches, not required for portability.
- Source archive content hashes (canonical entry hashes + source/archive SHA-256) and verified compiler/target version key cached data; hash proves integrity/change, not author identity. Optional signature is a distinct future feature.
- Store model id by manifest, not filename. Duplicate ids fail with deterministic diagnostic; no silent last-one-wins. IDs, named clips and sockets use normalized bounded identifiers.
- Document all required/optional fields, defaults, bounds, unknown fields, extensions, migration behavior and deprecation. JSON Schema + semantic validator, cross-file references resolved before publication. All required files validated even if variant currently unused.

```text
dragon.ldpet (ZIP)
  manifest.json                 # required
  model.json                    # required: parts, sockets, variants, bounds
  skeleton.json                 # required: bones / bind pose
  animations/
    idle.json
    fly.json
    attack.json
  lod/
    medium.json
    low.json
    minimal.json
  thumbnail.png                 # optional, checked size/dimensions
  preview/                      # optional bounded metadata/images, not needed at runtime
  extensions/                   # allowlisted versioned extension JSON only
```

Animations can be empty for static assets. No mandatory thumbnails. The plugin must not decompress optional preview entries unnecessarily. Resource-pack asset references are explicitly declared, not arbitrary pack installation instructions.

### 3.2 Example draft manifest
```json
{
  "format": "ldpet",
  "formatVersion": 1,
  "id": "is7mc:emberfox",
  "displayName": "Ember Fox",
  "modelVersion": "1.0.0",
  "minimumEngineVersion": "1.0.0",
  "units": "block",
  "basis": "engine_y_up_z_forward",
  "packPolicy": "vanilla",
  "files": {
    "model": "model.json",
    "skeleton": "skeleton.json",
    "animations": ["animations/idle.json", "animations/walk.json"],
    "lods": ["lod/medium.json", "lod/low.json"]
  },
  "requiredCapabilities": ["block_display", "item_display", "rig_v1"]
}
```

### 3.3 Example draft skeleton + geometry
```json
{
  "bones": [
    {"id": "root", "parent": null, "translation": [0,0,0], "rotation": [0,0,0,1], "scale": [1,1,1]},
    {"id": "body", "parent": "root", "translation": [0,0.42,0], "rotation": [0,0,0,1]},
    {"id": "head", "parent": "body", "translation": [0,0.15,0.42]},
    {"id": "tail_01", "parent": "body", "translation": [0,0.05,-0.39]},
    {"id": "tail_02", "parent": "tail_01", "translation": [0,0,-0.25]}
  ]
}
```
```json
{
  "parts": [
    {
      "id": "body_fur", "bone": "body", "type": "block",
      "blockState": "minecraft:orange_wool",
      "translation": [0,0,0], "rotation": [0,0,0,1],
      "scale": [0.40,0.34,0.72], "origin": "center", "lodGroup": "base"
    },
    {
      "id": "eye_left", "bone": "head", "type": "block",
      "blockState": "minecraft:black_concrete",
      "translation": [-0.13,0.09,0.18], "scale": [0.045,0.05,0.025],
      "origin": "center", "lodGroup": "detail"
    }
  ],
  "sockets": [{"id": "head_top", "bone": "head", "translation": [0,0.24,0]}],
  "bounds": {"min": [-0.4,0,-1.0], "max": [0.4,1.1,0.8]}
}
```

These are illustrative partial draft data; final implementation delivers complete valid archives and schema-generated fixtures, not these fragments alone.
- All part types: block state registry ID/properties; item material, item model/component/context and pack fallback; optional text payload and safe presentation formatting. No arbitrary NBT/command execution.
- Bone tree, parent-space joint offset, bind quaternion and positive scale; per-part offset/origin/rotation/scale and bounds.
- Brightness, glow, shadows, render properties, attachment sockets, material variants, visibility and authored model variants.
- LOD file supports independent compatible simplified geometry attached to the same bones, groups/masks and optional update policy hints. Preserve primary silhouette; server config limits override asset hints.
- Reuse deterministic named references, validate unknown materials/capabilities against target version. Studio imports unsupported asset components with clear errors or explicit lossy conversion.

### 3.4 Bounded safe archive I/O
- Prefer in-memory bounded stream reading; never extract archive entry paths to arbitrary disk. Reject absolute paths, traversal, symlinks, duplicate normalized paths, case collisions, nested archives, unsupported entries, malformed ZIP, encrypted archives, resource bombs, invalid UTF-8, excessive JSON nesting, duplicate JSON keys and oversized image dimensions.
- Configurable initial limits: 16 MiB compressed archive, 64 MiB total decompressed bytes, 4 MiB max JSON entry, 256 entries, 128 bones, 256 parts per LOD, bounded clips/keys/events. These are safety guardrails not demonstrated server capacities. Account actual bytes while streaming, not just untrusted ZIP metadata. Reject compression anomalies with measured policy; bound total registry/cache size and concurrent compilation.
- Reject invalid/cyclic bone tree, nonfinite numbers, zero quaternions, invalid values, missing refs, illegal block/material state, unsupported target, unsafe text/URLs/commands. Typed events only through registered handlers.
- Use atomic Studio export to temp file then rename; plugin file scan ignores temporary/incomplete files and symlinks/nested paths unless explicitly supported.
- Stable CLI output: structured errors with archive filename, entry, JSON path and code. One bad asset never crashes plugin.
- Source revision/manifest does not itself establish trust. Do not load arbitrary executable code.

### 3.5 Compiler + cache
- Scan plugins/LeDatHPet/model/*.ldpet at startup/reload. No live reparse per pet or tick, no file operations in hot render loop.
- Parse/validate pure data asynchronously with bounded executor; perform version/platform registry access on correct execution context.
- Topologically sort hierarchy, resolve strings to indices, normalize quaternions, precompute bind transforms, compile clip curves, part descriptors, LOD sets, material mappings and conservative animation bounds.
- CompiledModel immutable shared across all instances of same id/revision. Pose state, logical position, animation state and viewer caches are independent; do not allocate full model JSON per player.
- Optional on-disk compiled cache keyed by canonical content hash, format version, compiler ABI, Minecraft/protocol registry version, renderer capability and relevant config. Cache data untrusted, bounded, strictly validated; never Java object serialization of imported data. Delete/rebuild corrupt or stale cache automatically. Cache is derived data; .ldpet remains portable.
- Publish new model registry transactionally: validate candidate, then atomic reference replacement. Existing instances keep old revision until safe migration or respawn at current root/clip/state. Old handles removed first or via controlled swap; never duplicate viewer scene. Failed update keeps old asset working.
- File watcher optional, off by default: debounce, verify stable bytes and transaction; manual /ldpet model reload remains authoritative.
- Version migration: support at least previous supported format when feasible with explicit migration fixtures; reject unknown required capabilities/newer incompatible archives. Studio offers migration preview and saves a new revision/backup, never silently rewrites originals.

**Gate:** same archive round-trips through Studio and CLI, validates via canonical compiler, loads from real plugin directory, compiles once per revision, rejects malformed archives, and preserves old working revision on bad reload.

## 4. Geometry, coordinate system and transform math (P0 critical)

Define COORDINATES.md before renderer implementation. Minecraft coordinates are Y-up; choose engine local +Z forward, +Y up and +X right, and explicitly map editor/asset/root yaw conventions. Validate signs in the actual game instead of assuming Three.js and Minecraft yaw behave identically.

Use column-vector matrices and a documented multiplication order. For each bone:

```text
M_local = T(jointOffset) * R(localRotation) * S(localScale)
M_global = M_parent * M_local
M_world = M_root * M_global
M_part = M_world * T(partOffset) * R(partRotation) * S(partScale) * M_origin
```

Here jointOffset is the child's pivot measured relative to its parent's rest coordinate frame; parts are relative to the attached bone. For a centered unit BlockDisplay whose local geometry is [0,1]^3, M_origin = T(-0.5,-0.5,-0.5) in unit-block model space, placed after part scale/rotation. ItemDisplay origin and intrinsic orientation differ by context/model; normalize per render type with an explicit tested adapter. If supporting rotation around an arbitrary geometry point p, encode T(p)*R*T(-p) with documented units rather than mixing pivot units.

- Use quaternions normalized with shortest-path slerp (handle q and -q), no cumulative Euler drift. Euler input in the editor converts to canonical quaternion on export.
- Keep world translation as double precision where needed; use local float matrices for display metadata. Avoid feeding huge world coordinates into a float local transform.
- Keep root position/orientation coherent: either bake root yaw into local model pose or apply entity yaw; never apply both accidentally.
- Handle parent nonuniform scale + child rotation carefully: may create shear. Prefer uniform bone scale and leaf nonuniform scale; if using full affine transforms, validate the actual Minecraft representation/decomposition and test it. Do not claim arbitrary affine support from a naïve TRS conversion.
- Convert pure matrices into the exact Display metadata wire representation through the version-specific packet codec (translation, scale, left/right rotation, if required). Do not construct/spawn actual Bukkit Display objects. Verify order, basis, decomposition stability and matrix equivalence against actual client.
- Re-anchor runtime displays on root movement rather than encoding large travel as metadata translation. Prevent double movement or one-tick root/pose mismatch.
- Use explicit AABB for logical model bounds; configure Minecraft's render/culling properties so parts do not disappear unexpectedly.
- No collision assumptions: displays are visual; logical collision/hit tests handled separately.

**Golden tests:** translation, rotation X/Y/Z, 90-degree root yaw, parent-child composition, non-zero pivot, center of BlockDisplay, fixed ItemDisplay context, mirrored geometry, large world coordinates, quaternion sign, and repeated looping with no cumulative drift. Compare preview projected reference points versus actual Minecraft screenshots at known camera locations.

## 5. Skeleton, animation and procedural movement (runtime + Studio)

### 5.1 Rigging
- Arbitrary acyclic parent/child tree with cached parent indices and topological evaluation.
- Name-based authoring and index-based runtime evaluation.
- Rest pose, local pose buffers, world/model-space transforms, parent/child groups and sockets.
- FK first. Add IK only after FK and pivots pass golden tests.
- Constraints: hinge, swing/twist limits, look-at, spring; apply in a fixed documented order.
- Visibility for individual parts/branches and attachments. Bone transforms must keep child parts rigidly connected.

### 5.2 Animation format (draft)
```json
{
  "clipFormatVersion": 1,
  "id": "idle",
  "durationSeconds": 2.4,
  "loop": true,
  "tracks": [
    {
      "bone": "head",
      "channel": "rotation",
      "interpolation": "slerp",
      "keys": [
        {"t": 0.0, "value": [0, 0, 0, 1]},
        {"t": 1.2, "value": [0.043619, 0, 0, 0.999048]},
        {"t": 2.4, "value": [0, 0, 0, 1]}
      ]
    }
  ],
  "events": []
}
```

Specify whether keyframes are absolute local pose values or deltas from bind pose. Default: local animation channels are absolute local values; omitted channels inherit bind pose. Add explicit additive layers using a reference pose, not ad hoc mixed semantics. Seconds in asset format, server ticks/runtime clock conversion at runtime. Sort keys at authoring or reject invalid source. Loop boundaries should match for seamless idle/walk cycles.

### 5.3 Clip player and mixer
- Play/pause/stop/seek, speed, looping, once, crossfade, fade in/out, clip events.
- Linear/spline/easing for scalar and vector curves; shortest-path slerp for quaternions. Evaluate non-linear curves at sufficient intervals; interpolation in the game is not a complete custom timeline player.
- Blend transforms, never interpolate component-wise arbitrary matrices as though they were rotations.
- State machine: IDLE, WALK, RUN, TURN, JUMP, FALL/LAND, SIT, SLEEP, FLY, ATTACK, HURT, SPECIAL. Model declares supported states; missing state falls back safely.
- Use velocity, grounded state, orientation and owner state as parameters; hysteresis prevents flickering.
- Layering: locomotion base, head-look, additive breathing/tail/ears, action override with bone mask, transitions back to locomotion.
- Events emitted once when crossing event time, including loops, speed changes and seeks; cap event catch-up during lag. Server-authoritative gameplay events never triggered multiple times by individual viewers.
- A shared scheduler/update manager, no repeating task for each part. Allow model-level tick selection.
- Advance logical timing deterministically; configurable slow/catch-up policy under lag. Do not rely on wall clock per-part.
- Root motion is optional: extract movement intent to gameplay controller, never secretly change movement or collision via visual displays.
- Keep transition state independent of viewer and LOD; a far/late viewer re-enters at correct current pose, not the start of the animation.

### 5.4 Procedural animation and IK (after working keyframes)
- Sine/oscillator nodes for breathing, tail waves, wing flapping and idle ears; amplitudes/frequency/phase are typed and bounded.
- Damped springs for secondary motion. Use stable integration/fixed step or bounded dt; constraints and reset after teleport or large dt.
- Two-bone analytical IK for legs, configurable knee direction, reach clamp and joint limits; use raycast/ground samples via gameplay/platform adapter. Handle stairs/slabs/uneven terrain; use fallback on no ground.
- Contact phase of walk cycle keeps planted feet reasonably stable; adjust stride to measured movement speed; minimize foot sliding, no promise of perfect locomotion.
- Head-look target with turn/pitch clamp and smooth tracking; never rotate whole model unexpectedly.
- Flight state: bank, wing cycle, glide, takeoff, landing, tail steering.
- Dragon/long body: chain solver or phase-lag procedural movement with bounded joint angles.
- Procedural inputs deterministic per instance; avoid allocations and unbounded work every tick.

### 5.5 Client interpolation
- Java Display clients support interpolation of transformation and position. Encode the correct protocol metadata for interpolation duration, start/delay and teleport duration for the target version. Verify wire types, valid ranges, application timing and reset semantics in actual clients; do not assume Bukkit setters are available on virtual entities.
- Send target poses/metadata consistently at chosen sample rate (e.g. every 2 ticks near; adjust by measured quality). Set interpolation window to update cadence when appropriate. Do not restart interpolations so often that the pose never catches up.
- Initial spawn: establish correct starting pose and tracking metadata before motion; no flash at origin or default cube.
- Interpolate translation/rotation correctly; break long spins into intermediate angles so shortest-path interpolation does not reverse a full rotation.
- Teleports/dimension changes: snap/rebuild when needed and clear interpolation history, rather than visually moving through buildings/worlds.
- New or returning viewers receive complete current snapshot, not missed old deltas.
- Smooth render at client frame rate is achievable for supported interpolation paths; server evaluation is not 60 Hz and complex motion may need more frequent samples.

**Acceptance:** in real game, idle loops without jumps, turning head carries eye/ear parts, walk/idle transitions do not snap, body/tail rotate around correct joints, foot contact is plausible after IK, no visible root/part desynchronization on follow/teleport.

## 6. Pure packet rendering, viewer state and lifecycle (P0)

### 6.1 Hard architecture boundary
- No world entity created for visual geometry. Do not implement Bukkit renderer as fallback, not even debug bones. A packet-displayed bone may have zero visual parts. Use packet particles/virtual debug geometry when authorized; no real temporary Display entities.
- Paper/Purpur plugin obtains owner/anchor/world state via correct APIs. Gameplay is logical; external real mob anchors optional. Text, particles, status, interaction are optional presentation channels through supported packets or documented platform messaging; no hidden real entity required for cosmetic pet.
- PacketEvents is a runtime requirement, not soft-dependent optional renderer. Detect API/protocol capability at enable; fail closed with clear admin diagnostics if incompatible. Do not patch actual server protocol handlers with undocumented reflection.
- Validate target native Java 1.21.11 before supporting ViaVersion-translated versions. Protocol metadata indices, serializer types, registry IDs, spawn packet types and interpolation fields live in versioned codec modules, never model data or domain code.
- Resolve material, item components, block states and metadata types through correct protocol registry/context. Cannot blindly use Material ordinals, server-only raw IDs or invented wrappers.
- Use supported PacketEvents transport/codec; verify where in Via pipeline packets are injected/transformed. Never assume server protocol and client protocol are identical; unsupported client capabilities disable/degrade model visibility without disconnecting clients.

### 6.2 Runtime structures
- ModelHandle: logical UUID, model revision, world/root anchor, unique generation, globally shared animation state, state flags.
- ViewerSession: connection identity/token, world/dimension epoch, protocol capability, tracking/chunk state, budget, per-viewer queue.
- ViewerModelState: model UUID + revision + generation + LOD, map partIndex to WireEntity, baseline/dirty snapshot, visible state (ABSENT, SPAWNING, ACTIVE, REMOVING), last update timestamp, pending commands.
- WireEntity: virtual numeric ID, unique spawn UUID where needed, part type, owner session, last transmitted metadata and world state, allocation generation.
- Only renderer owns wire IDs; do not persist them into model, database, pet state or cross-server transfers.
- Use immutable or safely owned PoseFrame and RenderCommand snapshots. Copy/reuse carefully; never let mutable pose buffers change while network queue consumes them.
- Pure core calculates model-space bone pose once per instance and sample time. Viewer contexts only select parts/LOD and convert/delta network state.

### 6.3 Entity ID allocation and collision prevention
Mandatory proof-of-correctness task before broad renderer rollout:
- Research target PacketEvents/Paper/other active plugin ecosystem for a supported allocator or demonstrably noncolliding virtual ID strategy. Do NOT casually choose negative IDs, massive values, offsets from a global counter, or UUID hashes without testing client/protocol acceptance and conflicts.
- Scope IDs to client session where valid; identify real server-spawned IDs and other cooperating virtual entity IDs. Prefer a shared allocator/registry and authoritative reservation. If supported allocator requires platform integration, isolate it and document lifecycle; no real Display spawn to obtain ID.
- Validate interaction with other packet plugins, ViaVersion, real entity spawns, reconnect and ID reuse.
- If collision detected, retire/destroy old owned handle in safe ordered manner, remap/resend full baseline; never send destroy to unrelated real/virtual entity. Define recovery protocol and disable path when ownership ambiguous. Do not assume observing all other plugins guarantees global uniqueness.
- Exhaustion/failure must degrade safely (hide new cosmetic model, log bounded diagnostic); never evict real entity or send duplicate spawn.
- Prove ID uniqueness for all active engine handles per viewer with automated tests and real coexistence tests. Reserve/release IDs only after ordered lifecycle; protect against delayed stale updates with generations.

### 6.4 Packet sequence
Use version-specific tested wrappers/metadata definitions, with no guessed hardcoded numeric indices.

Spawn:
1. Confirm current viewer connection/world epoch, chunk readiness and budget.
2. Allocate owned IDs and initialize full current pose, model type/material, render properties and transform snapshot.
3. Send spawn in correct order, complete baseline metadata and required initial positioning. Ensure first visible pose is not default block/origin flash.
4. Mark ACTIVE only when send path has accepted ordered baseline; network enqueue success is not proof client has rendered.
5. Later updates only apply to current generation.

Update:
- Compute logical pose and root precisely; select LOD and stable part set.
- Compare per-viewer last-sent snapshot using meaningful translation/rotation/scale epsilons. Do not omit a necessary interpolation restart or property reset merely because matrix was equal.
- Send minimal changed metadata and motion updates with interpolation durations that match cadence. Avoid mixing entity yaw and baked world yaw.
- Coalesce outgoing updates when intermediate states are obsolete; never coalesce away required lifecycle, initial metadata or discontinuity snaps. New viewer receives full fresh baseline, not historical deltas.
- Group safe packets/bundles only where documented and tested; one aggregated network write is not necessarily one Minecraft protocol packet.
- Distinguish position/teleport updates from transformation metadata; record both packet counts/bytes and changed part counts. Prefer nearby local anchoring to avoid huge floats; re-anchor on movement with correct continuity.
- Camera/player frustum is optional approximation; avoid aggressively dropping pets when camera turns. Distance/world/chunk tracking are primary.

Remove:
- Transition to removing, invalidate queued deltas by generation, send destroy for owned IDs only, clear viewer state/queues and release reservation safely.
- No sends to stale disconnected sessions or prior dimensions. On respawn, world switch, chunk transition, replacement connection or plugin disable, reset session state with correct ordering and full new baseline when visible.

### 6.5 LOD changes and reliability
- Per-viewer LOD is first-class, not a mutable global model. Reuse retained parts with stable compatible ids; remove only changed parts, spawn new shapes with matching current pose. Phase/animation remains shared and continuous.
- Hysteresis, cooldown and minimum lifetime reduce repeated spawns when crossing borders. Budget downgrade may prioritize removing cosmetic detail. Queue lifecycle and removals ahead of cosmetic updates.
- Handle invalid owner, anchor teleport, owner death/quit, changed permissions, viewers joining late, loading/unloading chunks, world changes, reload with different part counts and plugin shutdown.
- Maintain capability gate for client protocol and pack acceptance. Vanilla fallback uses virtual displays only. If enhanced data unavailable, choose declared vanilla geometry or hide with clear diagnostics.
- Interaction optional: receive supported virtual interaction packets via listener, map connection-local ID to logical model, validate ownership, permissions, distance, world, line of sight/rate, and packet generation. Ignore stale or spoofed IDs; no fake mob collision or trusted client-position claims. Prefer existing pet gameplay/UI invocation for interactions until verified.
- Do not intercept unrelated entity movement/metadata or disrupt other plugins. If a listener must observe tracking packets, keep minimal bounded logic.

### 6.6 Concurrency and scheduling
- Paper/Purpur: get world, player, owner and block samples on correct server thread. Folia: implement scheduler adapter using region/entity/player/global tasks; cross-region copies via immutable snapshots and generation tokens. Never declare Folia support just because a scheduler wrapper compiles.
- Use bounded pure-math/canonical compile workers only if profiling justifies. Main/region thread captures input, workers evaluate pose without Bukkit world calls, network dispatcher owns immutable output. Reject stale generation/time on return.
- Packet sends follow documented PacketEvents thread-safety and connection ordering; do not invent arbitrary off-thread sends. Per-session order must be deterministic across all lifecycle paths. Avoid global coarse lock or unlimited executor queues.
- Per-model state uses stable logical clock; no repeating task per display part, no per-viewer full skeleton recomputation for identical pose/time, no shared mutable matrices across worker threads.
- On overload degrade cosmetic update cadence, LOD or density, not required cleanup. Stop schedulers, unregister listeners and destroy owned handles on disable.
- Tests: zero actual pet visual entities in server world, ID collision/reuse, order, late viewer, world switch, teleport, chunk readiness, repeated reload, same-name registry conflicts, rapid visibility changes, plugin compatibility, disconnect mid-spawn, generation invalidation and graceful disable. Record real client video plus packet traces/counters.

**Gate:** real client successfully views virtual block/item geometry, transformations and animation; server world entity inspection confirms zero real render entities; two independent viewers receive different LODs; all owned handles clear, no ghost models after real lifecycle tests. Do not gate core on a real-entity fallback.

## 7. Performance, scaling and capacity engineering (P0/P1)

### 7.1 Cost model — do not confuse entities, packets and FPS
Logical model count, parts per LOD, viewer relationships and sample frequency are separate. Approximate:
```text
pose work              ≈ active model instances × bones × pose samples/s
visible wire handles   = Σ over viewer-model relationships(parts in selected LOD)
changed-part updates/s = Σ(parts × updates/s × dirty fraction) across relationships
network bandwidth      ≈ measured serialized bytes/s after actual transport
```
Examples, **hypothetical not benchmarks**:
- 100 owners with one 120-part pet, average 6 viewers/pet, 10 Hz full updates: 72,000 visible wire handles and 720,000 changed-part updates/s if all parts change. This is not a packet count guarantee; each part may have multiple protocol updates.
- One near viewer (120 parts × 10 Hz), two medium (40 × 5 Hz), three distant (12 × 2 Hz) per pet: 100 × (1200+400+72) = 167,200 potential updates/s (~76.8% lower). Visible handles: 100 × (120+80+36) = 23,600. Actual traffic depends on dirty state, lifecycle, codecs and grouping.
- Dense lobby of 100 players all seeing 100 pets at full detail is ~1.2 million wire handles and ~12 million potential updates/s at 10 Hz. All-to-all visibility is NOT acceptable by default; enforce per-viewer/global budgets and priorities, no unlimited stress behavior.
- Virtual entities eliminate real world-display tracking/ticking/persistence costs, not packet serialization, animation computation, bandwidth, GPU/CPU draw calls or client memory.
- Texture/mesh baking via optional enhanced models can reduce parts if each rigid bone needs one complex item rather than tens of cuboids. Animated parts across different bone transforms cannot be blindly merged.

### 7.2 Shared memory and animation optimizations
- Cache compiled model templates by asset id/revision/content hash; e.g., 100 pets of same type share data, not pose buffers. Per-instance state is compact indexed arrays/primitive buffers.
- Compile material/state resolution, clip curves, part masks and hierarchy once. Tiny hot-loop data; no JSON/ZIP/disk/regex/string lookup/material reparse, no unbounded maps or object churn.
- Skip static bones/parts; dirty propagation, root-relative transforms, cached bind pose. If root moves, send appropriate position/transform updates; do not assume moving root automatically moves independent client entities.
- Cache pose samples only for identical clip/time bucket/parameters/rig and LOD-independent data; share stateless looping idle where safe. Do not reuse IK/head-look or unique spring state across different owners.
- Budgeted sampling per active model; lazily evaluate invisible models, preserve logical animation phase. Idle animation can update at validated lower cadence; fast action uses higher rate only when visible.
- Stable adaptive epsilon and quantization for metadata. Reject visible stutter from overaggressive thresholds; test camera close-up and motion. Never interpolate action teleports across world boundaries.
- Profile before pooling/parallelizing; avoid unsafe caches and unconditional object churn.

### 7.3 Per-viewer visibility and LOD
Provisional candidate defaults, adjustable by model and admin, not promised:
| LOD | Distance | Example parts | Pose/metadata target |
|---|---:|---:|---:|
| L0 | 0–8 blocks | 120 | 10–20 Hz where needed |
| L1 | 8–16 | 60 | 5–10 Hz |
| L2 | 16–32 | 20 | 2–5 Hz |
| L3 | 32–48 | 8 | static/2 Hz |
| Hidden | beyond range | 0 | no updates |

- Grid/chunk spatial index for candidate relationships; avoid players × models every tick. Track/refresh on movement threshold/world/owner events and bounded periodic reconciliation.
- Prioritize owner pet, relevant boss/gameplay models, distance, then decorations; stable sorting/tie-break. Optional visibility per owner/group/world for lobby/game modes.
- Per viewer caps: visible virtual handles, visible pets, bytes/s estimate/observed, queue depth, update rate. Global caps: total active instances, total relationships, shared pose time, total network work/s, compiler concurrency/cache. Enforce hard upper bounds before allocating.
- Do not immediately restore high LOD after one healthy tick; EWMA/rolling MSPT/queue-pressure hysteresis and cooldown. Set adaptive quality based on measured server+network budgets, not MSPT alone. Preserve near owner quality where possible.
- During overload remove/degrade far decorations, coalesce stale deltas and reduce sampling; never skip destroy or baseline. No unauthorized forced chunk loading for cosmetic pets.
- Studio shows LOD silhouette side-by-side with part counts and per-distance estimates. Compiler accepts explicit alternate geometry and can suggest/model-aware simplification. No random part removal. Automatic merge must preserve geometry/material/pivot/clip appearance; show before/after and allow undo.

### 7.4 Performance/efficiency benchmark matrix
Use real comparable baseline on named staging hardware (for example IS7MC staging node, not production). Record CPU/JDK/server/build, memory, client hardware/settings, plugins, world, view/simulation distance, network, warmup and sample duration. Repeat identical workloads and report actual p50/p95/p99. Test stationary, walking, flight and frequent LOD changes. Bot clients isolate protocol stress but do not certify real graphics FPS.

| Case | Active models | Full nominal parts/model | Viewers | Evidence |
|---|---:|---:|---:|---|
| B0 | 0 | 0 | 1/10/50 | baseline MSPT and packets/client FPS |
| B1 | 10 | 60 | 1/10 | near quality, animation and overhead |
| B2 | 50 | 100 | 10/25 | spread-out visibility and movement |
| B3 | 100 | 120 | 50/100 | dense + dispersed, caps engage |
| B4 | 300 | 120 | representative/bots | capped stress, no OOM/queue growth |
| B5 | 500 | 150 | representative/bots | optional bounded extreme only, staged escalation |
| B6 | 100+ spawn/remove cycles | 60 | multiple | no retained handles/ghosts/tasks |
| B7 | realistic configured peak | mixed | representative | 30–60+ minute soak, ordinary gameplay |
| B8 | model migration/reload | varied | multiple | safe swap, invalid archive rollback |

Stop escalation if staging stability/limits breached. Never run this on live production without explicit approval. Measure engine pose/visibility/codec CPU, GC/heap, active shared templates, instance states, viewer relationships, real-world display count (must remain 0 for pet visuals), wire handles, spawns/destroys/metadata/teleports, actual bytes and network queue, total/incremental MSPT, client FPS/frame time and visual quality. Distinguish raw vs compressed traffic and proxy overhead if measured.

Initial engineering target subject to validation: total p95 MSPT < 50 ms when baseline has headroom, aim incremental engine p95 <= 3 ms at representative staging load; no unbounded memory, stale queues or orphan virtual IDs. Numbers are goals, not claims. Calibrate default caps from measurements, publish supported capacity with named hardware/conditions, and lower caps if goals fail.

### 7.5 Profiling UI and diagnostics
- Server commands /ldpet stats, /ldpet debug <model>, /ldpet benchmark (staging feature flag, permission/caps) and bounded diagnostic export.
- Per viewer visible parts/LOD, throttle reasons, model sizes, clip timing, sampled CPU, spawn/destroy count, wire allocation failures, queue depth, pack capability, load/cache hits, errors.
- Studio performance panel shows actual archive/compiler stats plus clearly labeled estimated viewer cost; not fabricated server metrics. Optional import of real diagnostic JSON from plugin to compare estimates with measured tests, no live network dashboard required.
- Use spark/JFR or appropriate profiler, staged repeated measurements and named reference device. No false assertion of zero lag/zero allocations.

## 8. LeDatHPet gameplay integration and public API

Integrate existing LeDatHPet source, not an independent pet plugin per model. First discover current pet config, persistence, spawn/ownership and existing API. Preserve old pet ids/behavior and migrate config intentionally. If empty repo, implement minimal ownership/controller/demo without designing unnecessary economy systems.

- Each logical pet: persistent pet id, owner id, optional model id/revision, position/controller, animation state, variant and settings. Do not persist session handles or entity IDs.
- Controllers: owner-follow, static, attached to existing external mob/player, ground/flying. Use existing authoritative movement/physics where possible; no actual hidden display or backing mob per standalone pet by default.
- Bounded ground height/raycast sampling, obstacle-aware movement, turn smoothing, velocity-based idle/walk/run, fly/glide and teleport catch-up. Separate root motion intent from visual skeleton pose. A virtual pet has no collision/hitbox; implement logical region/distance checks if required.
- Gameplay actions send animation intents/events through engine API; action clips can be visual-only. Attack/damage/reward must be server-authoritative and not triggered by a client metadata update.
- Socket attachment uses logical pose, supports cosmetics, particles and another asset with recursion/count limits. No unpredictable recursive asset nesting.
- Optional MythicMobs/Nexo/ItemsAdder/CraftEngine integrations through documented capabilities and soft integration modules. No assumption a named integration currently exposes the exact functionality; verify APIs.
- Existing Velocity network: plugin runs on each applicable backend, never render across proxy server boundaries. Transfer persistent pet id/model preference through established system if requested, not wire IDs or queued packets. Clear viewer session on server transfer/respawn.

Example intended public API (final signatures documented):
```java
ModelInstance pet = engine.spawn(assetId, ownerAnchor, options);
pet.animation().play("idle");
pet.animation().transition("walk", Duration.ofMillis(180));
pet.setParameter("speed", 0.8f);
pet.attach("head_top", attachmentId);
pet.destroy();
```
Define execution context, failure behavior, invalid assets/clips/sockets and idempotent destruction. Native plugin API consumers do not need access to packet internals.

## 9. LDPet Studio — integrated required editor (P0 through P1)

### 9.1 Product UX and layout

Build **one complete local-first Studio**, not multiple loosely connected standalone sites. It is a real model editor, not a static preview gallery. Use an original visually clear game-tool interface, substantial viewport, compact relevant labels, dark and light theme as practical. No mandatory sign-in, subscription, AI API or public web hosting.

```text
┌───────────────────────────────────────────────────────────────────────────┐
│ LDPet Studio | New Open Save Export .ldpet | Undo Redo | Validate Preview │
├────────────────┬───────────────────────────────────┬──────────────────────┤
│ Model tree     │ 3D viewport (orbit, front, top)   │ Inspector            │
│ root           │                                   │ Transform / pivot    │
│  body          │ Selected geometry, bone gizmos    │ Material / state     │
│   head         │ Grid, safe bounds, animation pose │ Bone / constraints  │
│   left_leg     │                                   │ LOD / properties     │
│   tail_01      │                                   │ Pack fallback        │
├────────────────┴───────────────────────────────────┴──────────────────────┤
│ Animation Timeline | tracks | keys | transport | blend/playback controls  │
├───────────────────────────────────────────────────────────────────────────┤
│ Validation / part count / LOD cost estimate / asset id and format         │
└───────────────────────────────────────────────────────────────────────────┘
```

### 9.2 First Studio vertical slice (do not postpone)
Minimum real UI: New/Open .ldpet; inspect and edit bone tree; add/edit BlockDisplay and ItemDisplay; select, translate, rotate, scale, pivot; preview with exact documented coordinate conventions; add basic animation clip/keyframes, playback; validate; export .ldpet. Demo from exported archive in real Minecraft. A useful thin Studio evolves with runtime in same milestone, not after all protocol work.

### 9.3 Model authoring tools
- Viewport orbit/pan/zoom and free/orthographic front/back/left/right/top views; grid, snap increments, transform gizmo local/global modes; vertex/pivot helpers for cuboids; selection box and isolate.
- Hierarchy tree with bone/part distinction, search, expand, clone, delete, reparent with preserve world transform, visibility, grouping, multi-select; stable ids and reference-safe rename.
- Material palette from legal target Minecraft blocks/items and state selector. Represent supported block/item model rotations/origins/contexts correctly. Locally supplied authorized asset resource packs where available; no redistribution of unlicensed packs or third-party models. Label approximated geometry/textures explicitly; actual Minecraft parity validated with fixtures.
- Inspector exposes local/world transform, rotation/quaternion conversion, pivot, bounds, part type, block/item state, brightness, glow, shadow, sockets, lod group, variant.
- Symmetry/mirror, duplicate with offsets, array/chain generators, parametric cuboid/tapered tail, feather, horn and limb helpers. Proper mirrored orientations and asymmetric states; never use accidental negative scale.
- Undo/redo transaction stack, autosave/recovery workspace, unsaved changes, import/export, history snapshots and version preview. Backups are source archive revisions; preserve .ldpet data and unknown supported extension fields on round-trip.
- Model statistics, thumbnail/camera, variants, LOD editor and side-by-side comparisons. Estimate parts/viewer and update costs using configured factors, mark estimates clearly.
- Optional Blockbench import after canonical contract stable: report unsupported polys, mesh deformation, texture requirements, rotations/materials and animation losses. Do not claim arbitrary .bbmodel can be faithfully converted to vanilla displays. Import is another pipeline input, not required to design .ldpet.

### 9.4 Animation/rigging workspace
- Bone/part animation tracks with translation/rotation/scale, clips/timeline/playback scrub, keyframe add/remove/move/copy, frame/time display, interpolation/easing curves, loop and looping seam preview.
- Normal/slow playback, play selected ranges, inspect rest pose versus animated pose, ghost/onion previews and compare poses. Keys apply same local/absolute/additive conventions as Java runtime.
- Blend test UI (e.g. idle → walk), masks/layers, animation event markers; procedural node editor for typed bounded look-at, breathing, tail wave, springs, wing motion, IK targets and joint limits. Display unsupported node state rather than silently approximating.
- Show bone axes, pivot, constraints, IK contact position and bounds; optional timeline event effects preview without executing server gameplay commands.
- Fixtures test Java and TS matrix/time equivalence in representative complex hierarchical rotations, centered/corner geometry, mirrored bones, root yaw, loops, LOD; capture six-view comparisons and real-game reference.
- Real Minecraft interpolation differs from Three.js per-frame rendering. Studio has "packet sampling preview" mode with chosen update cadence, client interpolation approximation, packet/change-count estimate and latency simulation for design review; explicitly not a protocol emulator or proof of actual client behavior.

### 9.5 AI asset workflow integrated into Studio
- Studio includes an SDK/CLI-driven asset generation workspace: open an AI-authored .ldpet, import operation document, apply validated changes with undo/redo and see modified viewport in same editor.
- Expose headless API for automation and a local tool adapter (optional MCP wrapper only after core CLI works). AI never needs to click thousands of UI elements.
- Tool commands update project state through stable asset operations with deterministic IDs and atomic commit; support structured diff, dry-run and rollback. Make operations composable and safe. Server plugin does not call LLM APIs.
- Render tools output actual image files from viewport/headless renderer: multi-view PNG/contact sheet, selected frames and animation MP4/GIF where tooling available. Record camera, rig, clip, timestamp, count and render settings. No fake placeholder image output or mislabeled screenshots.
- Test operation-to-Studio-to-archive round-trip. AI can iterate render → watch/review → patch → rerender → export.
- Canonical compiler validation from Studio must return path-specific error messages and prevent exporting a corrupt asset; if local Java bridge unavailable, clearly distinguish provisional validation vs canonical validated output.
- Studio release fully functional without an AI account. AI integrations optional, no hidden network, no asset exfiltration. Keep any keys outside repo and never in .ldpet.

### 9.6 Studio operational integration
- Export directly to chosen file; optional local staging install path is explicit/validated and uses atomic replacement. Show exact archive id/version/hash and validator result. No public endpoint, automatic production deployment or remote arbitrary command execution.
- Manual testing loop: export .ldpet → copy to staging server's model folder → run /ldpet model reload asset → inspect actual game. Optional explicit local development test harness may automate controlled staging commands if existing environment permits; credentials never embedded or stored in model.
- Editor diagnostics can import server-produced JSON and video/screenshots for visual/performance review. A filename/version/hash mismatch must be shown.
- Build tests: rendering snapshots from defined camera, browser end-to-end flows New → edit → undo → keyframe → export → reopen, malformed ZIP import and version migration, TypeScript/Java conformance, UI usability at normal desktop resolutions. A static mock editor is failure.

## 10. Shared AI SDK and canonical CLI

Tool names below are intended API, not already implemented methods. Provide stable machine-readable JSON responses, non-zero exit on failure, deterministic ordering and meaningful structured diagnostics. Studio uses these same asset operations and schema, not a separately invented format.

| Operation | Contract |
|---|---|
| create_model | new asset project with manifest and root |
| add_bone / reparent_bone | manipulate rig, preserve/reference-safe transforms |
| add_part / edit_part | add BlockDisplay/ItemDisplay/TextDisplay descriptor |
| mirror / group / primitive_chain | parametric geometry aids, reversible |
| set_pivot / define_socket | correct local joint and attachment |
| add_clip / set_keyframe / set_layer | typed animation data |
| generate_lod / edit_lod | compare simplification, preserve original |
| render_preview / record_animation | documented actual render files, multi-view/clip |
| inspect / validate / compile | canonical metadata, errors, cost statistics |
| diff / apply_patch | transactional asset operations, undoable |
| export_ldpet / import_ldpet | same canonical ZIP archive and version checks |
| benchmark_report | compare estimated stats with supplied real metrics, no fake data |

Suggested commands (adapt real syntax and document):
```text
ldpet studio
ldpet init is7mc:dragon --out workspace/dragon
ldpet patch workspace/dragon --ops changes.json
ldpet validate workspace/dragon
ldpet preview workspace/dragon --views six --out evidence/dragon
ldpet record workspace/dragon --clip fly --out evidence/dragon-fly.mp4
ldpet export workspace/dragon --out dragon.ldpet
ldpet validate dragon.ldpet --target 1.21.11
ldpet inspect dragon.ldpet --json
```
CLI preview may use the same TS renderer in headless browser; archive validate/compile uses Java core to ensure parity. Do not expose arbitrary shell execution or unrestricted path access. Every command actual and tested before documenting as supported; no flags which silently do nothing.

### Asset-quality workflow
1. Define original creature silhouette, anatomical proportions, palette, size, leg/wing/tail anatomy and budget.
2. Build coarse shapes + skeleton first; model parts on correct pivot (no disconnected decoration).
3. Render six orthographic/3/4 views, inspect and fix body proportions, symmetry, color and silhouette.
4. Add details purposefully (eyes, muzzle, horns, claws, feather/fur layers) within budgets.
5. Create appropriate clips, animation blending, procedural motions and state transitions. Inspect normal/slow playback, loop seams, joint overlap, foot contact and clipping.
6. Author LOD geometry, maintain silhouette, compare part stats; use enhanced packed item geometry if chosen and authorized, with vanilla fallback.
7. Validate/export .ldpet, run staging client test, record evidence and fix discrepancies. Studio is an authoring tool, in-game renderer is final visual acceptance.
8. Keep original archive source, version, screenshots/video, bone/part counts and test evidence together.

## 11. Compatibility and maintainability

### 11.1 Compatibility strategy
| Target | Status required |
|---|---|
| Paper/Purpur Java 1.21.11 | mandatory native protocol, real test |
| Other Java versions | capability gates; version-specific codec fixtures and actual compatibility test before claims |
| Velocity | plugin per backend, staging transfer/reconnect test |
| ViaVersion/ViaBackwards | inspect injection/translation path, test each advertised protocol; unsupported clients hidden/degraded |
| Folia | scheduler adapter; isolated region migration and shutdown tests |
| Geyser/Floodgate | separate protocol adapter, real Bedrock client proof; no fake parity |
| MythicMobs / external assets | optional compatibility module, test only supported versions |

Paper APIs remain limited to allowed platform tasks. Protocol version change should require adapter/codec updates, not rewrites of clips/geometry/Studio and canonical .ldpet source. Maintain a matrix of supported server versions, client protocol, PacketEvents, optional Via and Geyser with release, verified status, known differences, evidence and date. Pin dependencies and use deliberate update PRs with regression tests. Do not mark unsupported version merely as "works on all 1.19.4+".

### 11.2 Bedrock capability
Bedrock has no native equivalent to Java Display Entities. Verify current Geyser custom entity APIs and extensions; do not assume an extension supports full BlockDisplay, ItemDisplay, transformations or animation parity. Design optional compile output for supported rigid bones/geometry/animation controllers + Bedrock resource pack and adapter mapping logical state/params to verified custom entity protocol. Unsupported runtime IK/materials may need approximation; pack accepted/refused/unknown and version/hash must be tracked. If adapter or permission cannot support virtual models, safely hide or show a verified virtual alternative, not spawn real fallback mobs/displays. Test actual Bedrock client on Geyser/Floodgate for join, movement, resource pack acceptance/refusal, reconnection, world switch, appearance and FPS. Keep unimplemented adapter P2 feature-flagged without weakening Java release.

### 11.3 Long-term maintenance
- Change isolation: core math/format vs protocol codecs vs platform scheduler vs Studio UI vs gameplay. No version checks scattered outside adapter.
- Public API and archive format use documented semantic/versioned contracts; enforce tests for older assets and migrator. Avoid brittle reflected metadata, hardcoded IDs and player-supplied executable content.
- Shared conformance fixtures must run in CI for any format/math/animation change. Studio build and server jar release share compatible schema version; display compatibility indicator in Studio and startup.
- Design transactional update/rollback of asset registry and release bundles; build dependency/license inventory and release hashes; document how to update PacketEvents, rebuild, run regression suite and roll back incompatible JAR/asset.
- Error diagnostics id/entry/version/adapter without leaking sensitive info; telemetry optional local, no remote analytics by default.
- Separate feature flags for enhanced pack, Bedrock and experimental nodes. Turning off optional feature cannot cause real renderer fallback.
- Per-model isolation: invalid file cannot corrupt unrelated loaded model, trigger unsafe work or terminate server. Admin can inspect and disable only the failing asset.
- Add architecture decision records for codec/allocator choice, coordinate basis/format version, local Studio bridge, LOD scheduling and compatibility decisions.

## 12. Runtime file layout, configuration and administration

```text
plugins/
  LeDatHPet/
    config.yml
    pets.yml
    model/
      dragon.ldpet
      phoenix.ldpet
      emberfox.ldpet
    cache/             # generated, safely rebuildable
    diagnostics/       # opt-in local exports
```

Example pet mapping (adapt to existing config):
```yaml
dragon:
  name: "Thanh Long"
  model: "is7mc:dragon"   # manifest ID, optional file alias resolved explicitly
  scale: 1.0
  movement: FLYING
  animations:
    idle: idle
    moving: fly
    attack: attack
```

Example engine policy (provisional, validated configuration):
```yaml
models:
  directory: model
  extension: ".ldpet"
  transactional-reload: true
  file-watcher: false
  compiled-cache: true
renderer:
  backend: packet
  max-view-distance: 48
  near-update-ticks: 2
  middle-update-ticks: 4
  far-update-ticks: 10
  lod-hysteresis-blocks: 3
  max-parts-per-model: 256
  max-bones-per-model: 128
  # Configure per-viewer/global handle, relationship, byte and update budgets
  # using validated staging benchmark results.
bedrock:
  enabled: false
  unsupported-client-policy: hide
performance:
  adaptive-quality: true
metrics:
  enabled: true
  verbose: false
```
No backend selection which silently creates real Display entities; packet is the only Java renderer. Default budgets must be conservative bounded values before release, documented after tests.

Permissioned commands with bounded inputs/tab-completion/clear status:
- /ldpet model list
- /ldpet model inspect <model>
- /ldpet model validate <model/file>
- /ldpet model reload [model] (transactional, shows old/new revision and failure)
- /ldpet spawn <model>
- /ldpet despawn <pet>
- /ldpet animation <pet> <clip>
- /ldpet variant <pet> <variant>
- /ldpet debug <pet> <bones|bounds|packets|off> (packet only)
- /ldpet stats [player|world]
- /ldpet diagnostics export
- /ldpet cleanup (owned virtual handles only)
- /ldpet benchmark (explicit staging flag, bounded)
- /ldpet studio-info (local instructions, compatible format version, no public editor URL requirement)

Normal players cannot invoke unrestricted file paths, asset commands, protocol actions or admin diagnostics. Existing gameplay commands preserved/remapped with explicit compatibility plan. Handle enable/disable/reload cleanly without plugin-wide server reload. No unsafe broad entity deletion.

## 13. Original sample assets and visual quality

| Model | Suggested L0 budget | Required demonstration |
|---|---:|---|
| Calibration cube + articulated arm | <= 8 parts | block/item origin, parent pivot, root yaw, movement |
| Ember Fox | 45–85 | eyes/ears/jaw/tail and four-leg idle/walk/run/sit |
| Jade Eagle | 60–100 | segmented wings, tail, takeoff/fly/glide/land |
| Frost Wolf | 50–90 | four-legged idle/walk/run/attack |
| Azure Spirit Dragon | 100–180 | body chain, fins/horns/jaw; idle/fly/attack |
| Nine-tailed Spirit Fox | 120–220 | independently timed nine tails, idle/walk/special |

Production quality is not part count alone. Aim for intentionally detailed recognizable silhouettes, consistent palette, eyes and facial detail, proportion, coordinated stride and secondary motion. Author original assets in integrated Studio/SDK. Each asset requires LODs appropriate to silhouette, correct pivots and supported clips, thumbnail and measured part/bone counts. Final release should contain cube/arm, excellent fox and at least one flight/chain creature; remaining asset targets continue through release scope or explicitly marked unfinished. Do not generate many low-quality placeholders.

Per asset: six-view Studio images, actual Minecraft screenshot/video, close-up pivots, animation slow/normal playback, loop/transition review, different LOD comparison and measured parts. If actual client unavailable, mark visual acceptance blocked. Preserve actual .ldpet source and revision/hash. No proprietary copy.

## 14. Implementation phases — integrated vertical slices

### Phase 0 — Inspect and foundation
- [ ] Inspect current LeDatHPet repository and gameplay integration, AGENTS.md and dependencies; reconcile V1 instructions.
- [ ] Pin verified Java/Paper/PacketEvents and Node/TS toolchain. Set up monorepo, root build/test tasks, CI, local Studio launcher, staging environment with Java client.
- [ ] Design format spec/security limits, coordinates/fixtures, packet ID allocator/protocol strategy, scheduler and viewer state ADRs.
- [ ] Record baseline server metrics and existing behavior, not fabricated benchmark.
**Gate:** reproducible clean build and local Studio shell opens with real editable test scene plumbing; plan status and dependencies recorded. No production changes.

### Phase 1 — Full vertical slice (packet only + real Studio)
- [ ] ZIP+JSON reader/writer, manifest/schema/semantic validator, shared fixtures/types, canonical compiler.
- [ ] ID allocation and version-specific packet codec; per-viewer baseline spawn/update/remove on actual Java client. Verify zero real Bukkit/NMS display entities.
- [ ] Studio viewport, editable bone/part tree, block/item primitives, transforms/pivots, import/export real .ldpet and canonical validate.
- [ ] Export calibration cube/arm directly from Studio, drop in plugin/model, reload and spawn, rotate and move parent, remove. CLI inspect/validate same bytes.
- [ ] Lifecycle baseline tests, actual game screenshots, matrix conformance Java/TS.
**Gate:** Studio → file → actual Minecraft virtual geometry is proven. Not a mock, no Bukkit renderer.

### Phase 2 — Animation pipeline and polished pet
- [ ] Clip format/player/mixer, interpolation metadata, state machine, events, root anchor and owner follow.
- [ ] Studio timeline/keyframe editor, playback, scrub, easing, loop, export/reopen clips, core/preview parity.
- [ ] Ember Fox rig and detailed visuals, idle/walk/run/sit, procedural tail/ears, transitional playback.
- [ ] CLI asset ops/render multi-view, actual in-game capture (first pose, transitions, root movement, late viewer, teleport).
**Gate:** smooth animated asset made and edited in Studio without plugin rebuild; real game validation; no ghost entities.

### Phase 3 — Authoring ecosystem and reload
- [ ] Integrated Studio inspector, gizmos, undo/redo, symmetry, material/state palette, snapshots, attachment sockets/variants, deterministic preview and recording.
- [ ] Shared Asset SDK atomic ops, CLI and optional local AI bridge, structured diagnostics, source edits → Studio → .ldpet.
- [ ] Archive security tests, migration, content-hash cache, transactional registry and safe hot reload; old model remains on bad export.
- [ ] Author Jade Eagle or Azure Dragon using Studio/SDK, prove actual clips and geometry.
**Gate:** new original pet created via AI tools and refined in Studio, exported to same plugin and rendered; invalid update safely rejected. No separate disconnected editor.

### Phase 4 — Performance and runtime scale
- [ ] Spatial visibility, per-viewer LOD, dirty metadata, shared pose/compiler cache, budgets, lifecycle-aware queue, adaptive cadence.
- [ ] Studio LOD editor, original alternative geometry, side-by-side previews and estimate panel.
- [ ] Advanced animation layers, procedural constraints, IK, flight, spring motion and foot tests as appropriate.
- [ ] Real two-viewer LOD demonstration; run B0–B8 at safe staging load and record actual results; optimize bottlenecks and re-test.
**Gate:** measured defaults, same asset rendered differently per viewer, stability under configured workload, no unbounded queue, packet ID collisions, parts or memory leaks.

### Phase 5 — Platform hardening and compatibility
- [ ] Paper and Purpur real tests, optional Via/Velocity staging, actual region scheduler/Folia tests before claim.
- [ ] Optional enhanced resource pack mode and vanilla fallback; refusal/acceptance tests.
- [ ] Evaluate verified packet-based Bedrock adapter; if not achievable, record specific scope/limitations and hide safe unsupported visuals; never create real fallback display entities.
- [ ] Existing LeDatHPet compatibility, permissions, abuse protection, shutdown and release rollback.
**Gate:** matrix with real evidence; unsupported features clearly marked, Java core independently stable.

### Phase 6 — Integrated release
- [ ] Finish release-scope original models and quality review; package plugin JAR, Studio, CLI/SDK, format schemas, examples and docs together.
- [ ] Complete cross-language fixtures, automated CI, real client regression, soak benchmark, release hashes, deployment/rollback guide.
- [ ] Final import/export round-trip; create/edit/export a brand-new model, install manually and animate in staging. Prove all mandatory requirements.
**Gate:** one coherent product, not a plugin and editor that only work independently. All mandatory gates PASS, or report release blocked/not verified; optional unsupported features explicitly excluded. Do not auto-deploy to production.

## 15. Test matrix and evidence gates

| Category | Required cases |
|---|---|
| Build | clean Gradle + TS build/test, dependencies pinned, plugin enable/disable, Studio launch |
| Archive | magic/version, CRC/invalid ZIP, duplicates/case/traversal, nested/oversize/zip bomb, malformed JSON, unknown required capability, cyclic bones, invalid materials, cache corrupt/stale |
| Format | Studio import/export and CLI round-trip, canonical schema and migration old fixtures, deterministic archive entries, same exported bytes used by plugin |
| Math | joint origin, parent-child, root yaw, large position, mirror, item context, quaternion q/-q, cross-language golden matrices and pose samples |
| Animation | loop seam, clip speed, transitions, layers, missing channels, typed events once, procedural dt, unreachable IK, reset on teleport |
| Packet | native version metadata and serializers, spawn-before-baseline, root movement, valid IDs, real/virtual coexistence, duplicate/stale generations, destroy ownership, unsupported client and fallback |
| Client | real Java screenshots/video, correct initial pose, idle/walk/fly, late viewer, independently chosen LOD, world/respawn/quit/reload/shutdown, no ghost or accidental real entities |
| Studio | actual New/edit bone/material/transform/keyframe/playback/undo/redo/validate/export/reopen, timeline, LOD, errors, no dummy/nonfunctional features |
| SDK | deterministic safe operations, dry-run/rollback, same contract as Studio, headless render actual files, imported patch undo |
| Gameplay | existing pet workflow, owner quit/death/teleport, permissions and server-authoritative interactions |
| Security | local bridge auth/origin/path restrictions, no commands in assets, caps and bounded parser/queues, spoofed/stale ID rejected, no unrelated entity destruction |
| Performance | baseline, B0–B8, dense/dispersed, actual bytes and client FPS, steady memory/queues, adaptive degradation, supported capacity with evidence |
| Compatibility | native Paper/Purpur required, separately evidenced optional Via/Velocity/Folia/Bedrock/pack integrations |
| Maintenance | corrupted archive reload retains old revision, migration, incompatible client fail-safe, compiler cache invalidate, dependency upgrade regression |

Use tests without game for pure compiler/math/format, protocol sequence tests with fake transport for ordering only, staged actual server/client for wire+visual behavior, browser UI E2E for Studio. Fake transport cannot establish compatibility. Record exact commands, output/build hash/environment, screenshots or video and hash/revision of asset. PASS / FAIL / BLOCKED / NOT RUN. No unsupported blanket claims.

## 16. Required final deliverables

- Existing/new LeDatHPet source monorepo, root build/test commands, Gradle wrapper, locked Node dependencies, reproducible build versions.
- Packet-only LeDatHPet plugin JAR(s), required PacketEvents dependency setup, permissions/config, SHA-256 and tested target versions. No generated real-display renderer code path.
- **LDPet Studio working full editor** (local launcher/build), live preview, rigging, timeline/animation, LOD, model stats, validated .ldpet import/export; SDK/CLI usable from same repository with documented command contract.
- Canonical ZIP/JSON specification, shared schemas/types/fixtures, Java compiler/caches, migration rules, compatible source archives, generated original examples.
- Source models, actual exported .ldpet files, thumbnails and real-game evidence for release models.
- Benchmark report (real measurements + validated resource limits), compatibility/security/maintenance docs, update and rollback procedures, staging quick-start.
- IMPLEMENTATION_STATUS.md with linked evidence per gate, optional unimplemented items, test statuses and reasons.
- End-to-end user guide: open Studio, build/edit model, animate, validate/export dragon.ldpet, copy to plugin/model, reload, spawn, inspect LOD/stats, remove model safely, update archive and rollback.
- Release bundle uses one coherent version matrix, even though Java plugin and Studio are separate runtime binaries.

## 17. Definition of done (mandatory)
- [ ] Original visual pet geometry is handled entirely as virtual Display Entity packets; real-world render-entity count is zero in tests.
- [ ] .ldpet is a real ZIP+JSON archive, supports versioning, strict bounds, migration/cache and validation. Invalid asset does not crash plugin or remove good revision.
- [ ] Studio is interactive and genuinely edits geometry, rig, timeline and LOD, then exports the exact archive consumed by plugin.
- [ ] AI SDK/CLI edits and previews the same source, and Studio reopens the result without loss. Java/TS conformance passes.
- [ ] Adding a new model requires only asset export/copy/reload, not modifying Java code or rebuilding JAR.
- [ ] At least one detailed pet and one distinct articulation/flight example, with convincing animation and actual Java-client evidence.
- [ ] Per-viewer selection/LOD, full new-viewer baseline, safe ID management, bounded updates and lifecycle cleanup proven in real tests.
- [ ] Actual measured performance recorded and conservative caps chosen; no "zero lag" claims.
- [ ] Compatibility and deployment docs distinguish verified targets, degraded behavior, feature flags and blocked tests.
- [ ] Release package includes plugin, Studio, SDK, format docs, examples, tests and build instructions. No mandatory API key or public service.

## 18. Primary technical references (verify exact versions while implementing)

- Paper Display semantics: https://docs.papermc.io/paper/dev/display-entities/
- Paper APIs and scheduler/Folia: https://docs.papermc.io/paper/dev/ ; https://docs.papermc.io/paper/dev/folia-support/
- Minecraft display entity details: https://minecraft.wiki/w/Display
- PacketEvents upstream / releases / docs: https://github.com/retrooper/packetevents ; https://github.com/retrooper/packetevents/releases ; https://docs.packetevents.com/
- PacketEvents v2.11.0 added 1.21.11 support (select and test currently compatible release): https://github.com/retrooper/packetevents/compare/v2.10.1...v2.11.0
- JOML math: https://github.com/JOML-CI/JOML
- Three.js: https://threejs.org/docs/
- JSON Schema: https://json-schema.org/
- Blockbench documentation: https://www.blockbench.net/wiki/
- Geyser custom entity API and Display limitations: https://geysermc.org/wiki/geyser/custom-entities/ ; https://github.com/GeyserMC/Geyser/issues/3810
- Community extension (evaluate actual limitations/license; not automatically sufficient): https://github.com/GeyserExtensionists/GeyserDisplayEntity

Planning facts: Java Display transformations and interpolation exist; PacketEvents release history includes 1.21.11 support; Geyser documentation confirms Java Display entities are not native Bedrock features. Exact wire metadata, allocator strategy, safe compatibility path, performance figures and Studio/game parity must be proven by implementation, not assumed from these references.

## 19. START TASK FOR AI

Read AGENTS.md and this entire V2 plan, then inspect current LeDatHPet source. Update implementation status and begin Phase 0 + Phase 1 immediately: canonical ZIP+JSON loader/compiler, **pure PacketEvents virtual rendering from the start**, and a thin but real integrated Studio that creates and exports the articulated calibration .ldpet. Install exactly the exported file in the staging plugin/model directory and verify with an actual Minecraft Java 1.21.11 client. Next expand the same Studio and runtime together through animation, AI SDK, textured/model detail, LOD and measured performance. Never implement a Bukkit display renderer or postpone Studio as a separate detached project. Record blocked tests honestly and continue independent work. Final delivery must satisfy the integrated release gates.
