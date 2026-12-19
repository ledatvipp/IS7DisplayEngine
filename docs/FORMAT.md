# Asset format contract

Model files are UTF-8 JSON with `schemaVersion: 1`. IDs use a namespace such as `is7mc:emberfox`.

## Limits

- Maximum file size accepted by loader: 2 MiB.
- Default design budget: 128 bones and 256 parts per model.
- Part type `block` needs a safe Bukkit material state. `item` uses a Bukkit material fallback.
- `text` is reserved in the API and is not rendered by the initial Bukkit adapter.
- Files never execute commands, scripts, URLs or shell processes.

Unknown fields are currently tolerated by the Jackson tree loader for forward compatibility. Strict unknown-field rejection and full JSON Schema validation remain release hardening work.

## Animation entries

`model.json.animations` stores animation IDs. A Studio export may include matching clip files at `animations/<safe-id>.json`. Each clip follows the `AnimationClip` contract with `durationSeconds`, `loop`, `tracks` and `events`. An archive may keep an animation ID without embedding its clip. Consumers should treat that ID as a reference and report the missing clip instead of inventing pose data.
