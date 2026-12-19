# Asset format contract

Model files are UTF-8 JSON with `schemaVersion: 1`. IDs use a namespace such as `is7mc:emberfox`.

## Limits

- Maximum file size accepted by loader: 2 MiB.
- Default design budget: 128 bones and 256 parts per model.
- Part type `block` needs a safe Bukkit material state. `item` uses a Bukkit material fallback.
- `text` is reserved in the API and is not rendered by the initial Bukkit adapter.
- Files never execute commands, scripts, URLs or shell processes.

Unknown fields are currently tolerated by the Jackson tree loader for forward compatibility. Strict unknown-field rejection and full JSON Schema validation remain release hardening work.
