# Coordinates and transform contract

- Engine basis is Y-up, +Z forward, +X right.
- Column-vector conceptual order is `T * R * S`.
- A child bone pivot is a local translation from its parent rest frame.
- A part is composed as `M_bone * T(part) * R(part) * S(part) * M_origin`.
- Center-origin block geometry uses `M_origin = T(-0.5,-0.5,-0.5)`.
- Display entity world location is re-anchored from the instance root. The root is not also encoded as entity yaw.
- Quaternions are `[x,y,z,w]`, normalized on input, and interpolated with shortest-path slerp.

The Paper adapter currently decomposes the resulting matrix through JOML before writing Bukkit `Transformation`. Non-uniform scale on parent bones can produce shear. Keep bone scales uniform and use non-uniform scale on leaf parts until a dedicated affine decomposition test exists.
