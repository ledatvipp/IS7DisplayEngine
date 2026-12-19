# MASTER PLAN — IS7MC Display Entity Engine

> Version: 1.0 — 2026-12-19  
> Target: Minecraft Java 1.21.11, Paper/Purpur, Java 21+ (verify exact runtime requirements before pinning versions), optional Folia and Geyser/Floodgate.  
> Audience: AI coding agents (Codex, Antigravity, Claude Code) and IS7MC developers.  
> Working project name: **IS7DisplayEngine** (rename if repository already has a name).  
> Status: technical implementation plan, NOT an implemented or benchmarked product.

## 0. MASTER INSTRUCTION FOR THE AI IMPLEMENTER

You are the principal engine programmer, technical artist, tools developer and QA engineer for IS7MC. Build a production-oriented 3D Display Entity engine, not merely a demo plugin that spawns a few blocks. The primary product is an AI-friendly model/animation pipeline that can generate attractive, detailed, animated Minecraft pets, animals, mythical beasts and bosses using vanilla BlockDisplay and ItemDisplay. A separate visual editor and an optional optimized renderer are part of the roadmap.

### Mandatory workflow
1. INSPECT: read AGENTS.md, existing source, build files, dependencies, plugin conventions and test environment. Determine whether this is a new repo or an existing project. Never overwrite unrelated work.
2. PLAN: create/update IMPLEMENTATION_STATUS.md with the phase checklist, dependency versions, assumptions, risks and evidence links. Break each phase into testable tasks.
3. EXECUTE: implement the smallest working vertical slice first. Reuse existing conventions. Do not create empty abstractions, stub features, fake tests, fake sample screenshots or pretend that unrun commands succeeded.
4. VERIFY: compile, run unit/integration tests, deploy to an isolated real test server, render and inspect the actual model. Test each feature immediately after implementation. Test visuals using a real Java client whenever possible; preview alone is not proof of in-game correctness.
5. CLEANUP: remove orphan entities, temporary worlds, test listeners, temporary files and unused dependencies. Do not stop or modify production services without permission.
6. REPORT: record exact commands, build output, test runs, screenshots/video, measurements, known limits and which requirements are not implemented.
7. Continue through the phases in order; if a prerequisite is unavailable, finish independent work and explicitly mark the blocked verification. Never claim compatibility based solely on compilation.

### Priorities
- P0: vanilla Java visual quality, correct transformations/pivots, smooth animation, reliable lifecycle, model format, automated tests.
- P1: efficient AI authoring, editor, animation state/IK, practical optimization, quality asset pack.
- P2: independent packet renderer, advanced LOD, verified Folia and Bedrock integrations; never block the first working Java version.
- Keep real gameplay authority separate from rendering. Simpler and verifiable beats over-engineered.
- Do not copy proprietary ModelEngine/ItemsAdder/Nexo code, models or UI. Build an original implementation with original demo assets. Integrations must be explicit and licensed appropriately.

## 1. Product goals and scope

### 1.1 Product
A reusable engine for server-side 3D entities assembled from Minecraft block/item geometry. Each model is data-driven, consists of a tree of bones and render parts, has a library of animation clips, and can be attached to a world position, real mob, player or controller. Assets should be authorable manually, by editor or through local AI tools without requiring Java code per model.

Target use cases:
- Custom pets, companion animals and mounts, e.g. fox, wolf, cat, eagle, nine-tailed fox, dragon, phoenix, qilin.
- MythicMobs bosses, detailed decorative objects, NPC props and articulated statues.
- Later: skill visuals, wings/accessories and generic animated entities.

### 1.2 Two asset modes
- **Vanilla:** standard unmodified Java client, no mandatory server resource pack. Geometry from existing block states and item models; visual fidelity is limited by primitive and material availability.
- **Enhanced:** optional custom item assets/resource pack for fewer, more complex render parts. Pack version/hash, delivery status, fallback and asset mapping are explicit. Do not silently require a resource pack for vanilla mode.

### 1.3 Non-goals for the first release
- No arbitrary polygons, shader implementation or soft-body skin deformation in vanilla BlockDisplay. A bone drives rigid display parts.
- No custom client mod required; no GPU rendering service on the Minecraft server.
- No pet economy, combat balancing, ownership database or full pathfinding rewrite. Pet gameplay is an optional integration after render core works.
- No promise of pixel-perfect Java/Bedrock parity.
- No promise of 60 FPS on every client or unlimited entities. Measure real client and server costs.

## 2. System architecture

```mermaid
flowchart TD
  AI[AI authoring / local SDK] --> Asset[Versioned model + animation assets]
  Editor[Three.js editor or Blockbench importer] --> Asset
  Asset --> Validate[Schema + semantic validator]
  Validate --> Compile[Compiler / immutable model templates]
  Compile --> Runtime[Runtime: model instances + root anchors]
  Controller[Pet AI / mob / player / world anchor] --> Runtime
  Runtime --> Animator[State machine + animation mixer + procedural IK]
  Animator --> Skeleton[FK + pose evaluation]
  Skeleton --> Visibility[Visibility + LOD + update budget]
  Visibility --> Bukkit[Bukkit Java renderer]
  Visibility --> Packet[Optional PacketEvents Java renderer]
  Visibility --> Bedrock[Optional Geyser adapter]
  Runtime --> Metrics[Diagnostics + lifecycle + metrics]
```

Data and ownership:
- Asset definition: immutable, versioned, shareable between model instances.
- CompiledModel: indexed bone hierarchy, rest transforms, part descriptors, clips, LOD masks and cached static data.
- ModelInstance: UUID, asset revision, root anchor, animation controller state, pose buffers, selected variants, audience state.
- RenderHandle: renderer-owned entity handles (real Bukkit entities or per-viewer virtual IDs); never exposed as gameplay identity.
- Gameplay controller: server-authoritative position, rotation, movement and collision. Renderer is presentation only.
- Renderers do not independently calculate animation; they consume compiled pose snapshots, with backend-specific conversion.
- World/platform access stays in adapters, not pure math, parser, compiler or animation modules.

### 2.1 Proposed repository layout (adapt to existing conventions)

```text
/
  AGENTS.md
  README.md
  IMPLEMENTATION_STATUS.md
  build.gradle.kts
  settings.gradle.kts
  gradle/
  engine-api/                  # public types; no NMS
  engine-core/                 # schemas, compile, math, skeleton, animation
  engine-paper/                # plugin, lifecycle, scheduler, Bukkit renderer
  engine-render-packetevents/   # optional adapter, feature flagged
  engine-geyser/                # optional adapter, separate deployment
  engine-tools/                 # CLI, validation, importer, generation SDK
  editor/                      # TypeScript + Three.js, local-first
  assets/
    schema/
    models/
    animations/
    samples/
  docs/
    FORMAT.md
    COORDINATES.md
    ANIMATION.md
    SDK.md
    PERFORMANCE.md
    COMPATIBILITY.md
  tests/
    fixtures/
    integration/
    benchmark/
  evidence/                    # reproducible logs/reports or ignored raw captures
```

Use Gradle multi-module only if justified by boundaries; a smaller existing repo may use logical packages first. Prefer JOML for math, Jackson or equivalent for JSON, JUnit 5 for unit tests, TypeScript/Vite/Three.js for editor. Verify and pin supported dependency versions (Paper API, PacketEvents, JOML, test tooling); do not blindly install latest or use unnecessary heavy frameworks. Reuse platform-provided JOML where applicable; avoid classloader conflicts. Build the editor separately; do not embed a public web service in the server plugin.

## 3. Asset format and compiler (P0)

### 3.1 Format contract

Choose one canonical versioned JSON format. It must round-trip losslessly through editor, tools and runtime for fields supported by the schema. Use a JSON Schema plus semantic validation. Document units, defaults, constraints, compatibility and migration strategy. Avoid executable script strings in asset files; use typed, limited procedural nodes.

The following is an **illustrative draft schema instance, not a finalized API**. Final implementation must deliver schema plus working fixtures and validator.

```json
{
  "schemaVersion": 1,
  "id": "is7mc:emberfox",
  "displayName": "Ember Fox",
  "units": "block",
  "basis": "engine_y_up_z_forward",
  "packPolicy": "vanilla",
  "bones": [
    {"id": "root", "parent": null, "pivot": [0, 0, 0], "rotation": [0, 0, 0, 1]},
    {"id": "body", "parent": "root", "pivot": [0, 0.42, 0]},
    {"id": "head", "parent": "body", "pivot": [0, 0.15, 0.42]},
    {"id": "tail_01", "parent": "body", "pivot": [0, 0.05, -0.39]},
    {"id": "tail_02", "parent": "tail_01", "pivot": [0, 0, -0.25]}
  ],
  "parts": [
    {
      "id": "body_fur",
      "bone": "body",
      "type": "block",
      "blockState": "minecraft:orange_wool",
      "translation": [0, 0, 0],
      "rotation": [0, 0, 0, 1],
      "scale": [0.40, 0.34, 0.72],
      "origin": "center",
      "lodGroup": "base"
    },
    {
      "id": "eye_left",
      "bone": "head",
      "type": "block",
      "blockState": "minecraft:black_concrete",
      "translation": [-0.13, 0.09, 0.18],
      "scale": [0.045, 0.05, 0.025],
      "origin": "center",
      "lodGroup": "detail"
    }
  ],
  "sockets": [
    {"id": "head_top", "bone": "head", "translation": [0, 0.24, 0]}
  ],
  "lods": [
    {"id": "near", "maxDistance": 12, "groups": ["base", "detail"]},
    {"id": "far", "maxDistance": 32, "groups": ["base"]}
  ],
  "animations": ["is7mc:emberfox_idle", "is7mc:emberfox_walk"],
  "bounds": {"min": [-0.4, 0, -1.0], "max": [0.4, 1.1, 0.8]}
}
```

Required capabilities:
- Bone IDs, unique parent tree, local bind translation/rotation/scale; normalized quaternions [x,y,z,w].
- Part types block/item/text. Item descriptors include material, optional supported item model/components, display context, pack/fallback. Text is optional and separate from pet geometry.
- Block states must be resolved by the target runtime, including properties, not arbitrary NBT or unrestricted commands.
- Render properties: shadows, brightness (optional), glow, view range, billboard policy (normally FIXED for geometry), and bounds. Provide safe defaults.
- Relative offsets, configurable origins, rotations, positive bounded scale; prefer per-bone rigid transform and leaf-part nonuniform scale.
- Named sockets for attachments/particles/held items; variants for material/color/visibility.
- LOD masks and optionally authored alternative geometry; never randomly remove required silhouette parts.
- Animation format supports channels per bone/path, keyframe time, interpolation, loop flags, events and blend metadata.
- Namespaced ID references are resolved against an asset registry; missing references fail with actionable messages.
- Model compiler topologically sorts bones, resolves references, builds compact indices/curves, precomputes bind matrices and static parts, and produces immutable templates.
- Conservative bounds must include animated movement, not just bind pose. Derive or validate sampled clip bounds plus procedural margins.

### 3.2 Validation and security
- Reject cycles, missing parents, invalid material/state, NaN/Infinity, zero-length quaternion, negative/zero scale unless deliberately supported, out-of-range numbers, unknown version, duplicate IDs and malformed/unsorted keyframes.
- Validate extension types and unknown fields explicitly. Reject paths escaping model directory and oversized files, excessively deep nesting or unreasonable part/bone/clip/keyframe counts before compilation.
- Configurable budgets (initial guardrails, not hardware claims): 128 bones and 256 parts per model by default, with explicit administrator override; tighter limits chosen by benchmarks.
- Reject arbitrary shell commands, remote URLs, scripts and unrestricted Minecraft commands in imported assets. Events dispatch registered typed handlers only.
- Parse/compile off the server thread using immutable data; material/platform-specific validation or resolution runs on the correct scheduler.
- Hot reload is transactional: compile new assets separately, swap only on success; keep old live version on failure. Define whether existing instances retain revision or migrate safely. No partial destructive reload.

**Acceptance:** valid fixtures compile deterministically; malformed fixtures fail with field path and explanation; exporter/importer round-trip passes; no world/entity API required to evaluate pure asset data.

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
- Conversion to Bukkit Transformation or full transformation matrix is renderer-specific. Verify order, basis, left/right rotations, decomposition stability and matrix equivalence.
- Re-anchor runtime displays on root movement rather than encoding large travel as metadata translation. Prevent double movement or one-tick root/pose mismatch.
- Use explicit AABB for logical model bounds; configure Minecraft's render/culling properties so parts do not disappear unexpectedly.
- No collision assumptions: displays are visual; logical collision/hit tests handled separately.

**Golden tests:** translation, rotation X/Y/Z, 90-degree root yaw, parent-child composition, non-zero pivot, center of BlockDisplay, fixed ItemDisplay context, mirrored geometry, large world coordinates, quaternion sign, and repeated looping with no cumulative drift. Compare preview projected reference points versus actual Minecraft screenshots at known camera locations.

## 5. Skeleton, animation and procedural movement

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
  "schemaVersion": 1,
  "id": "is7mc:emberfox_idle",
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
- Real Display APIs provide client-side interpolation of transformation and position. Validate correct setInterpolationDuration, setInterpolationDelay and setTeleportDuration semantics for target server/version; inspect actual game behavior rather than guessing delay resets.
- Send target poses/metadata consistently at chosen sample rate (e.g. every 2 ticks near; adjust by measured quality). Set interpolation window to update cadence when appropriate. Do not restart interpolations so often that the pose never catches up.
- Initial spawn: establish correct starting pose and tracking metadata before motion; no flash at origin or default cube.
- Interpolate translation/rotation correctly; break long spins into intermediate angles so shortest-path interpolation does not reverse a full rotation.
- Teleports/dimension changes: snap/rebuild when needed and clear interpolation history, rather than visually moving through buildings/worlds.
- New or returning viewers receive complete current snapshot, not missed old deltas.
- Smooth render at client frame rate is achievable for supported interpolation paths; server evaluation is not 60 Hz and complex motion may need more frequent samples.

**Acceptance:** in real game, idle loops without jumps, turning head carries eye/ear parts, walk/idle transitions do not snap, body/tail rotate around correct joints, foot contact is plausible after IK, no visible root/part desynchronization on follow/teleport.

## 6. Rendering backend and entity lifecycle

### 6.1 Common renderer contract
Public signatures below are design intent; adapt implementation to avoid unsafe cross-thread world access:

```java
interface ModelRenderer {
    RenderHandle spawn(RenderContext context, CompiledModel model, PoseSnapshot initial);
    void update(RenderHandle handle, RenderFrame frame);
    void setVisible(RenderHandle handle, ViewerId viewer, boolean visible);
    void destroy(RenderHandle handle);
}
```

A backend owns its specific handle, IDs and cleanup. Paths must be idempotent and thread/region-safe. RenderFrame is immutable or explicitly owned by the executing thread with no mutable references retained across async boundaries. Audience effects and geometry are separate from authoritative model state.

### 6.2 Bukkit renderer (must be the first complete backend)
- Spawn actual BlockDisplay, ItemDisplay and optional TextDisplay via Paper/Bukkit API. Set block/item/text, initial transformation, brightness, view range, shadows and display properties with safe defaults.
- Persist engine models as data if requested, not by relying on saved transient render parts. Prefer nonpersistent render entities and tag ownership/model UUID via PDC when applicable. Cleanup tagged orphan displays safely; never delete unrelated display entities.
- Disable real entity ticking/behaviors where appropriate for chosen entity classes; no incorrect blanket assumptions about all Display API capabilities.
- Spawn/despawn with world/chunk lifecycle and player/anchor events. Never force-load thousands of chunks just to show cosmetic pets.
- Audience visibility on Bukkit backend is constrained by platform tracking/show/hide support. Do not mutate a shared geometry set independently for two viewers. Use shared LOD or verified alternative strategy; true per-viewer geometry is a packet-backend feature.
- Correctly handle plugin restart/reload, owner offline, anchor invalid, world unload, death, quit, teleport, chunk unload, remove, model reload.
- Provide debug render mode: show bounds/pivots/joint axes with clearly tagged temporary entities or particles, remove all after debug ends.

### 6.3 Packet renderer (optional, only after parity)
- PacketEvents library with explicit compatible version. Protocol layer isolated behind interface; never hardcode variant entity metadata indices without reviewed version mapping.
- Virtual entity ID allocation must avoid collision with real entities/other plugins; use documented allocation mechanism or verified safe strategy, track per connection and release after destroy.
- Send spawn, baseline full metadata, movement/teleport, delta metadata, hide/destroy. Handle tracking, join, respawn, world change, reconnect, permission changes and packet order.
- Per-viewer scene state/cache; metadata coalescing, dirty thresholds, remove stale updates after despawn.
- Packet backend entities are cosmetic; if used for interaction, validate actions against server-authoritative target, distance and world. Never trust client entity ID alone.
- Verify behavior with ViaVersion/ViaBackwards only if intentionally supported; handle native 1.21.11 first. Test with Velocity forwarding in a staging network.
- Support a feature flag and fallback to Bukkit renderer. Do not mix overlapping real and virtual model instances for the same audience.
- No reflection/NMS in core. If protocol API cannot represent required metadata reliably, mark blocked and keep Bukkit path instead of unstable hacks.

### 6.4 Scheduling and platform compatibility
- Paper/Purpur: region/world/entity reads and mutations on the appropriate server thread.
- Folia: explicit scheduler adapter for location, entity, player, global and async work. A model may span regions; coordinate per-handle ownership, migrate with entity scheduler and avoid touching unrelated regions. Design around immutable snapshots and commands; perform actual Folia test before declaring support or marking plugin metadata folia-supported.
- Parser, compiler, pure pose math may run on workers only under clear ownership and bounded queue; never call unsafe Bukkit APIs from workers.
- Use cancellation tokens/generation IDs to discard stale work after despawn. Queue limits and backpressure.
- Graceful disable cancels work, closes integrations and removes all owned resources with correct scheduler.

## 7. Performance, LOD and observability

Objective: low overhead and stable user experience for many detailed pets. All numeric values below are initial configurable test workloads and engineering targets, NOT measured results or guaranteed limits.

### 7.1 Visibility architecture
- Spatial index or chunk/grid buckets for candidate visibility; avoid all-pairs models × players scans every tick.
- Near/far thresholds, view/frustum options where server knows sufficient camera data, world separation, owner-only/staff visibility, spectator rules. Avoid overly aggressive server frustum inference that makes models pop when camera rotates.
- LOD with hysteresis and cooldown to prevent repeated spawn/despawn at thresholds. Example: near 0–12 blocks (full), mid 12–24 (authored simplified), far 24–40 (silhouette), beyond configured max hidden. Calibrate.
- True independent LOD per viewer in packet renderer. Keep core animation logical time continuous even when no viewers; evaluate pose lazily after idle period when all invisible. Resume full correct state.
- Material-compatible merge of static adjacent cuboids is allowed only when geometry/pivot/animation and render appearance remain equivalent; do not merge across animated bones. Resource-pack mesh optimization optional.
- Dynamic pose sampling targets: near 10–20 Hz, mid 5–10 Hz, far 2–5 Hz or static pose, with suitable interpolation. Profile jitter as well as cost; tune per animation. Avoid unnecessary metadata/teleport writes.
- Global and per-player caps on visible models/parts and update bytes; stable priority (own pet, boss, nearest, decorative). Graceful downgrade with budget metrics, not random hiding.

### 7.2 Runtime efficiency
- Shared immutable templates, compact indexed arrays, reuse matrices/vectors/pose buffers, no per-tick JSON or material parsing.
- Batch work per model/region, cache static transform branches and dirty propagation.
- Reuse safe objects; avoid shared mutable pools across threads; prefer simple measured allocation strategy before complex lock-free structures.
- Separate simulation cost, pose evaluation cost, packet serialization/queue cost, actual entity cost and client rendering cost.
- Profile using server tick timings, spark/Java profiler as available, GC, heap, entity counts, update counts and estimated/observed bytes. Record client FPS/frame times on a named device and graphics settings.
- Configurable degradation under load; never starve required removals or spawn baselines.

### 7.3 Benchmark matrix and targets (provisional)
| Scenario | Models | Nominal parts/model | Viewers | Required evidence |
|---|---:|---:|---:|---|
| B0 baseline | 0 | 0 | 1/10 | baseline MSPT, bytes, client FPS |
| B1 small | 10 | 60 | 1/10 | idle/walk load |
| B2 medium | 30 | 120 | 10 | movement, LOD, CPU/GC |
| B3 crowded | 50 | 120 | 20 | graceful degradation |
| B4 worst visibility | 100 | 100 | 1/20 | capped resource usage, no OOM |
| B5 lifecycle | 100 spawn/remove cycles | 60 | 1/10 | no retained handles/entities |
| B6 soak | realistic configured cap | mixed | representative | 30–60 min trend, cleanup |

Use equivalent baseline worlds, JVM flags, server version, hardware, view/simulation distance and clients/bots. Benchmark both stationary and movement/transition loads, Bukkit and packet when available. Record warmup, measurement duration and repeated runs; median/p95/p99 or sufficiently detailed distribution. Bots measure protocol load, not real client rendering.

Provisional goal for representative staging workload: target total p95 MSPT under 50 ms *when baseline has sufficient headroom*, and aim for incremental engine p95 ≤ 3 ms on named target hardware; report actual measurement rather than claim success if unmet. Define visible per-client entity/byte/FPS budgets from measurements and record as validated defaults. No unbounded packet queue or steadily increasing heap after stabilization. Do not assert zero allocations or zero lag.

### 7.4 Observability
- /is7display stats [player|world] exposes instances, loaded assets, bones, render parts, active visible parts, backend, pose evaluation timings, updates/second, LOD counts, skipped updates, budget pressure, errors and queue depth.
- Debug export JSON with version/config/hardware and sampled metrics, no personal identifiers unless needed and authorized.
- Logging throttled per error/id; startup capability status. Fail gracefully on incompatible optional adapters.

## 8. Pet / model controller and integrations

Keep in separate module so engine also powers bosses and decorations.
- Anchors: static world position, player-relative, entity-follow, logical controller. Model root transform from anchor snapshot.
- Pet follow with configurable offset, distance/speed, idle/walk/run, smoothing, obstacle-aware movement using existing gameplay controller where possible, teleport catch-up when far. No pet path generation inside renderer.
- Flying companion behavior, ground height sampling and safe state transitions. Never introduce excessive synchronous pathfinding/raycast every tick.
- Body orientation independent of head look, stride scaled to actual velocity.
- Optional Interaction entities or logical hitboxes for clicks/hit tests; bind identity to authoritative model UUID. Armor stands or invisible backing mobs only when gameplay requires them; do not spawn unnecessary physical entities for every bone.
- Attach engine to MythicMobs entity lifecycle through optional API adapter; emit typed animation/skill events, never make MythicMobs mandatory.
- Expose registered API services and event hooks; use soft-dependencies/feature flags. No economy dependencies in render core.

Example API design:
```java
ModelInstance pet = engine.spawn(modelId, anchor, SpawnOptions.vanilla());
pet.animation().play("idle");
pet.animation().transition("walk", Duration.ofMillis(180));
pet.setParameter("speed", 0.8f);
pet.attach("head_top", attachmentId);
pet.destroy();
```
Actual API must define lifecycle, execution context, await/completion behavior and errors for invalid model/clip/socket.

## 9. AI authoring tools and Model SDK (P1 core deliverable)

This is critical to product differentiation: AI should design actual pets by editing data, seeing rendered results and correcting them, not guessing hundreds of Java transformations.

### 9.1 Local command-line SDK
- create-model, add-bone, add-part, update-part, add-socket, mirror, group, material-variant, add-clip, add-keyframe, validate, compile, render, record, optimize, export, diff.
- JSON input/output with stable structured error schema: code, asset, field path, explanation, suggested next step.
- Atomic edits and dry-run; support patch/batch operations, deterministic seeds for procedural tools, stable IDs and versioned backups.
- Expose model operations as library functions and optional MCP adapter only after CLI works. Do not require paid API or external LLM to use engine.
- Tools allowed to edit only model workspace roots; validate filenames and avoid executing arbitrary commands from asset data.
- Reference model generator with reusable parametric primitives: cuboids, tapered segmented curves, extruded pixel shapes, layered features, bilateral symmetry, articulated tail/wing helpers. All export as legal BlockDisplay/ItemDisplay parts. No raw mesh promise in vanilla mode.
- Budget report: part/bone count, material diversity, LOD groups, clip stats, suspected intersections and expensive detail features. Automatic optimization must preserve source and show visual comparison.
- Visual checker: detect missing parts, invalid/extreme transforms, off-origin models, unbounded animation, obvious detached joints and silhouette differences where meaningful. Do not treat these heuristics as proof of aesthetic quality.

### 9.2 Render-and-review pipeline
- Deterministic turntable views: front, rear, left, right, top, 3/4, fixed camera distance and lighting.
- Render from same canonical coordinate math/model/animation schema as runtime; compare known fixtures against actual game.
- Capture selected timestamps, contact sheet and optional MP4/GIF for clips. Include part count and animation time; avoid expensive screenshots every tick.
- AI reviews shape, proportions, joints, clipping, material palette, silhouette, foot contact, loop seam and movement from rendered views/videos.
- Iterate until quality gates pass; test actual Java world for final assets.
- Keep authoring CLI local/offline by default; no automatic publishing or uploading assets to third parties.

### 9.3 Suggested AI workflow
1. Define creature, size, palette, silhouette, anatomical joints, required animation, and part budget.
2. Create parent hierarchy and coarse body before decorative parts.
3. Render six views and compare proportions/symmetry.
4. Add purposeful detail (eyes, muzzle, horns, feather layers, tails, claws); avoid detail noise or visually detached parts.
5. Create idle/walk/fly/attack clips as appropriate, with clear loop seams.
6. Record and inspect motion, correct pivots/constraints/foot sliding.
7. Author simplified LODs; compare silhouette.
8. Validate/compile, then test inside actual vanilla Minecraft.
9. Save source asset, screenshots/video, part counts and test evidence.

Generate original sample assets, not copies of Marketplace/server models.

## 10. Visual editor — Three.js (P1)

Build a local-first web editor or desktop-local development app, with no public site required. Editor is not an authoritative Minecraft server controller.

- Viewport: orbit, pan/zoom, orthographic front/side/top, free camera, grid, axis and snap.
- Geometry preview: actual Minecraft block/item representation from permitted locally supplied assets or documented approximations. Provide clear indication if texture/block model/context differs from game. Respect asset licenses and do not bundle copyrighted third-party textures without permission.
- Structure panel: searchable bone/part hierarchy, multi-select, duplicate/delete, reorder/reparent with keep-world-transform option, groups and visibility.
- Transform inspector: translation, rotation, scale, pivot, material, block state, origin, display type, sockets and render properties. Gizmo supports local/global coordinates.
- Mirror/symmetry with explicit axis; convert mirrored orientation to valid rotation rather than accidentally negative scale; correct asymmetric block states or mark unsupported.
- Timeline: clip selector, keyframe add/edit/delete, curve/easing, time scrub, loop, playback speed, bone selection, IK/debug overlays.
- Undo/redo transaction stack, import/export, model validation before save, autosave/recovery, unsaved changes warning.
- LOD preview, model stats, background/lighting controls, capture stills and clips.
- Generate optional summon commands/datapack for simple reproduction; export syntax must match target version, not the primary asset format.
- Optional import from Blockbench (.bbmodel) via documented subset conversion after canonical format stable. Report unsupported features; custom mesh vertices or deformations are not faithfully convertible to vanilla blocks.
- Keep UI and SDK operating on the same canonical schema. Test round-trip preserves data and visual state; shared fixture scene tests confirm math parity.
- If web editor is temporarily delayed, CLI + deterministic Three.js preview is sufficient for initial AI authoring. No UI-only demo.

## 11. Bedrock / Geyser support — separate milestone (P2)

IS7MC supports Java and Bedrock, so keep renderer abstraction from day one, but do not promise native parity.

- Detect Floodgate/Geyser viewer via supported interface when available, with platform capability registry.
- Java viewers use normal Java renderer; Bedrock viewers must not receive unsupported or duplicate models when a verified alternative is active.
- Bedrock lacks native Java BlockDisplay/ItemDisplay; Geyser custom entity API is/has been experimental. Re-check latest capabilities, version compatibility and licensing before selecting approach.
- Evaluate (1) supported Geyser extension for item displays, with limitations; (2) custom Bedrock geometry + resource pack + animation controller through supported APIs. Do not assume existing extension handles BlockDisplay or all transformations.
- Recommended long-term high-fidelity route: compile supported rigid model bones/geometry and clip curves into Bedrock resource-pack assets where legally and technically possible, then map runtime model state/parameters to Bedrock animations. Procedural IK and arbitrary runtime modifications may require approximation/additional mapping; document unsupported cases.
- Pack version, identifier collisions, distribution/acceptance, fallback after pack refusal, mappings, viewer capability and lifecycle must be explicit.
- Fallback: safe native vanilla mob or another verified visual substitute. Clearly label degraded quality. Do not use hidden Java displays as a guarantee that Bedrock can see them.
- Test on actual Bedrock client via staging Geyser/Floodgate; compare model appearance, idle/walk, teleport, join/leave, resource pack acceptance/refusal, device load. Mark untested if no real client available.

## 12. Configuration, commands and operational behavior

Example keys (defaults are provisional and must be validated):
```yaml
renderer:
  backend: bukkit
  packet-fallback: true
  max-view-distance: 40
  near-update-ticks: 2
  middle-update-ticks: 4
  far-update-ticks: 8
  lod-hysteresis-blocks: 3
  max-parts-per-model: 256
  max-bones-per-model: 128
  # Define per-viewer/global caps after benchmark.
bedrock:
  enabled: false
  fallback: vanilla
metrics:
  enabled: true
  verbose: false
models:
  directory: models
  transactional-reload: true
```

Admin commands (permission checks, tab completion, bounded inputs, clear error text):
- /is7display list
- /is7display spawn <model> [position]
- /is7display remove <instance>
- /is7display play <instance> <clip>
- /is7display attach <instance> <socket> <asset>
- /is7display variant <instance> <variant>
- /is7display debug <instance> <bones|bounds|off>
- /is7display validate <model>
- /is7display reload [model]
- /is7display stats
- /is7display cleanup (engine-owned only; dry-run if broad)
- /is7display demo [fox|eagle|dragon]
- /is7display benchmark (staging-only, opt-in with caps)
- Public player commands belong in pet plugin, not admin render API.

Never expose unrestricted model file paths, commands or arbitrary entity removal to normal players. No plugin-wide /reload dependency. Define persistence and restart policy; cleanup on disable and partial initialization.

## 13. Original reference assets and art-quality gates

Aim for an intentional, consistent Minecraft style (readable silhouette, coherent colors, meaningful detail, believable joint placement). These are target budgets, not strict requirements if measured performance demands adaptation.

| Asset | Full-detail target | Required rig & clips |
|---|---:|---|
| Test cube + articulated arm | ≤ 8 parts | parent rotation, pivot, root movement, loop |
| Ember Fox | 45–85 parts | four legs, jaw, ears, segmented tail; idle/walk/run/sit |
| Jade Eagle | 60–100 parts | wing segments, head, claws, tail; idle/takeoff/fly/glide/land |
| Frost Wolf | 50–90 parts | paws, head, jaw, tail; idle/walk/run/attack |
| Azure Spirit Dragon | 100–180 parts | curved body chain, horns, jaws, fins/tail; idle/fly/attack |
| Nine-tailed Spirit Fox | 120–220 parts | independent segmented tails, layered animation; idle/walk/special |

Implement the test cube/arm and Ember Fox first; do not attempt five complex models before animation and lifecycle correctness. Then Eagle or Dragon to demonstrate distinct locomotion. Finish other models only after asset pipeline works.

Acceptance per asset:
- Six-view images and a 3/4 preview; readable silhouette even at middle/far distance.
- Actual in-game capture from multiple angles, including moving root and joint close-up.
- No gaps/detached parts in expected poses, no obviously reversed limbs, no mirrored eyes in wrong positions, no unexpected pivot wobble.
- Idle, locomotion and relevant action clips inspected at normal and slow speed, loop seam and transition captured.
- LOD variants retain primary silhouette and key colors with no excessive popping.
- Report final part count, bone count, clip length, render mode, tested MC version and limitations.
- If client unavailable, record preview-only evidence and mark real visual acceptance pending.

## 14. Implementation phases and definition of done

Do not begin with a giant editor, packet abstraction or fifty complex features. Each milestone must produce working software with reproducible evidence.

### Phase 0 — Discovery and baseline
- [ ] Inspect repository/files/AGENTS.md, resolve target runtime and dependencies; record build commands and version matrix.
- [ ] Create minimum plugin + core/test scaffold, isolated staging server, source control hygiene and CI build.
- [ ] Document coordinates, schema draft, render ownership and test environment.
- [ ] Run baseline server and confirm Java client access; note any missing tools.
**Gate:** build success, plugin enables/disables cleanly, versions recorded, no production changes.

### Phase 1 — Vertical slice: model + Bukkit renderer (MVP)
- [ ] JSON model loader/schema + semantic validation, compiled bone tree, FK transform math.
- [ ] Real BlockDisplay and ItemDisplay render adapter, correct origin/pivot/yaw, create/update/destroy.
- [ ] Initial full snapshot, root anchor, cleanup, commands/debug, basic visibility and lifecycle tests.
- [ ] Golden cube/arm and static fox prototype, screenshots from game.
**Gate:** spawn a multi-part model from JSON, rotate parent with child parts following correctly, move root, remove with no orphans. Validate actual in-game output, not just compilation.

### Phase 2 — Animation and first production-quality pet
- [ ] Clip format/player/mixer, interpolation, transition state, events, procedural breathing/tail, head-look.
- [ ] Basic pet follow anchor and velocity-driven idle/walk/run, teleport reset.
- [ ] Ember Fox complete model with tuned clips; capture actual idle/walk/run/sit transitions.
- [ ] Unit tests for time, looping, slerp, layers, event dedupe; real client movement test.
**Gate:** smooth loop and transitions, correct pivots/child motion, no repeated event/visual snap in expected conditions.

### Phase 3 — AI model pipeline and preview
- [ ] CLI API, atomic patch/export/validate; parametric/mirror generators and budget report.
- [ ] Three.js deterministic renderer + multi-view/contact sheet + clip preview.
- [ ] Author/refine original eagle or dragon via data tools; ensure preview/game parity for sample fixtures.
- [ ] SDK documentation, JSON examples, errors explained, no manual Java changes per model.
**Gate:** AI can generate/edit/preview/validate/export a new model solely through data/SDK. Test exported model in actual game.

### Phase 4 — Full editor and advanced motion
- [ ] Bone hierarchy, transform gizmos, material library, timeline, keyframes, variant/LOD controls, undo/redo, round-trip tests.
- [ ] Procedural animation layers, constraints, IK/foot planting, flight, spring secondary motion, socket attachments.
- [ ] Refine animation with video evidence and IK fallback tests.
**Gate:** user edits pose and animation visually, reopens unchanged asset and plays in Minecraft; supported motions pass quality gates.

### Phase 5 — Optimization and packet renderer
- [ ] Profile baseline Bukkit renderer before optimization, add LOD, spatial visibility, budgets, dirty tracking.
- [ ] Implement independent PacketEvents renderer only with verified metadata and entity ID ownership.
- [ ] Test per-viewer LOD, new viewer baseline, world/quit/rejoin/rapid toggles, client protocol and optional dependencies.
- [ ] Execute B0–B6 workloads and record actual server, packet and real client measurements.
**Gate:** compare against baseline; no ghosts, unbounded queues or unbounded retained handles; performance targets documented honestly. Keep Bukkit fallback.

### Phase 6 — Compatibility, hardening and release
- [ ] Paper/Purpur test matrix, Velocity staging, Folia scheduler verification if available.
- [ ] Evaluate and build Geyser backend/fallback separately, actual Bedrock tests if hardware available.
- [ ] Complete other sample models, admin/user docs, migration, CI, packaging, dependency licenses.
- [ ] Run regression matrix, release jar and editor/CLI build, hashes, rollback instructions.
**Gate:** publish only verified compatibility claims, mark unsupported and pending features clearly; deliver staging-ready release, not automatically production deploy.

## 15. Test matrix — minimum release requirements

| Category | Cases / evidence |
|---|---|
| Build | clean build, pinned deps, unit/integration tests, jar inspection, startup/shutdown logs |
| Parser | valid schema, unknown versions, invalid/truncated file, bad material, oversized file, malicious paths, cycles, duplicates |
| Transform | axis signs, pivot, parent/child, quaternion q/-q, item origin, root yaw, mirror, precision, no drift |
| Animation | easing, rotation interpolation, loop seam, seek, speed, blending, missing channels, events once, lag catch-up |
| Physics | unreachable IK target, floor changes, stairs/slabs, long dt, teleport reset, no NaN |
| In-game visuals | initial spawn/first frame, multiple angles, walking/idle/turning, clip blend, root movement, late viewer and teleport |
| Lifecycle | duplicate remove, despawn/reload, owner quit/death, world/chunk unload, restart, invalid anchor, model revision |
| Packet | IDs unique, spawn-before-metadata, metadata deltas, despawn, reconnect/dimension, per-viewer hide/LOD, no stale updates |
| Editor/SDK | round-trip, undo/redo, imported unknown features, cameras, deterministic preview, export/validation, malformed input |
| Performance | B0–B6, heap stability, entity/packet counts, MSPT percentiles, client FPS, budget downgrade |
| Security | permission gates, no arbitrary commands, bounded resource use, traversal rejected, safe cleanup |
| Compatibility | Java 1.21.11 Paper/Purpur, optional verified Folia, Velocity staging, Bedrock with/without pack if implemented |

Automated:
- Pure core tests in CI without requiring Minecraft.
- Integration test harness in isolated server, scripted command sequences, parse logs and inspect entity/instance counts.
- Real-client screenshots/video where feasible. Server-side automated tests cannot certify aesthetics or real client FPS.
- Golden reference screenshots with fixed camera/lighting for editor; actual client matching with tolerances, not promise of pixel-perfect rendering. Manual art-review checklist remains required.
- Reproduce regressions with fixtures before changing engine logic.

Every checklist item marked DONE must have evidence reference (test name/log, screenshot, video, or benchmark report). Record environment, timestamp, commit/build hash, and test output. Explicit statuses: PASS / FAIL / BLOCKED / NOT RUN. Never convert BLOCKED into PASS.

## 16. Final deliverables
- Complete source repository, Gradle wrapper and reproducible build/test commands.
- Compatible plugin JAR(s) with versioned release assets and SHA-256.
- JSON schema, format and coordinate math reference, CLI/SDK docs and examples.
- Original assets and animations above (with implemented status and evidence), editor/preview tool and optional import/export.
- Config samples, permissions, troubleshooting guide, known limitations, performance report, compatibility matrix, rollback instructions.
- IMPLEMENTATION_STATUS.md with completed/remaining checklist, actual evidence, dependency versions and unresolved decisions.
- Short user guide: install in staging, start, spawn fox, play animation, view stats, remove example, use AI SDK to create own pet.
- Final report must distinguish what actually ran, visual proof, measured results, optional features omitted, test environment limitations and suggested next actions.

## 17. Acceptance checklist for the AI agent

- [ ] A new original model can be created from scratch via JSON/SDK without writing new Java classes.
- [ ] Model appears on unmodified Java client without a mandatory pack.
- [ ] Parent transforms correctly move attached geometry, including BlockDisplay/ItemDisplay origin differences.
- [ ] At least one detailed pet has correct idle + walk + transition and coherent secondary motion.
- [ ] Actual in-game evidence shows the model and animation; preview-only status disclosed if client inaccessible.
- [ ] Runtime supports spawn/move/animate/destroy without ghost entities, unsafe async access or unbounded growth.
- [ ] Required automated tests pass and failures are documented.
- [ ] Performance reported from comparable repeatable workloads, not fabricated numbers.
- [ ] Unsupported optional features degrade safely and do not break Java core.
- [ ] Source, build, docs, sample models and evidence delivered to the repository; no proprietary assets copied.

## 18. Reference material and verification notes

Use these primary upstream sources and inspect current version-specific docs before implementation:
- Paper Display Entities: https://docs.papermc.io/paper/dev/display-entities/
- Paper developer docs: https://docs.papermc.io/paper/dev/
- Paper/Folia documentation: https://docs.papermc.io/paper/dev/folia-support/
- Paper API Javadocs (select exact target): https://jd.papermc.io/
- Minecraft display entity behavior and NBT: https://minecraft.wiki/w/Display
- PacketEvents: https://github.com/retrooper/packetevents and https://docs.packetevents.com/
- PacketEvents v2.11.0 added 1.21.11 support: https://github.com/retrooper/packetevents/compare/v2.10.1...v2.11.0 (select and test a suitable version, not blindly this version).
- JOML: https://github.com/JOML-CI/JOML
- Three.js docs: https://threejs.org/docs/
- Blockbench developer docs: https://www.blockbench.net/wiki/
- Geyser custom entities: https://geysermc.org/wiki/geyser/custom-entities/
- Geyser issue on item/block display support: https://github.com/GeyserMC/Geyser/issues/3810
- GeyserDisplayEntity community extension: https://github.com/GeyserExtensionists/GeyserDisplayEntity (evaluate limitations, compatibility, license and actual implementation).

Verified planning facts: Paper's Display entities permit transformations and client-side interpolation; PacketEvents release history includes 1.21.11 support; Bedrock lacks equivalent native Java display entities and Geyser needs translation/fallback. Exact adapter behavior, supported versions, numeric budgets and visual parity require execution-time verification.

## 19. Start now: first task for the AI

Read this plan and the project's AGENTS.md. Inspect the repository. Implement Phase 0 and Phase 1 vertically, not merely scaffold files. Start with a golden articulated model made from actual BlockDisplay + ItemDisplay, then validate its transformations in Minecraft 1.21.11. After it works, implement Phase 2 and a high-quality original Ember Fox. Keep IMPLEMENTATION_STATUS.md current, record every test, and continue through the remaining phases while respecting the gates. If blocked by missing client/server/environment, describe the specific blocker and finish all independently verifiable work. Do not claim an implementation is finished until the relevant gate has evidence.
