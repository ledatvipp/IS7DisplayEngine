# Coordinates and transform contract

- Engine basis is Y-up, +Z forward, +X right.
- Column-vector conceptual order is `T * R * S`.
- A child bone pivot is a local translation from its parent rest frame.
- A part is composed as `M_bone * T(part) * R(part) * S(part) * M_origin`.
- Center-origin block geometry uses `M_origin = T(-0.5,-0.5,-0.5)`.
- Display entity world location is re-anchored from the instance root. The root is not also encoded as entity yaw.
- Quaternions are `[x,y,z,w]`, normalized on input, and interpolated with shortest-path slerp.

For the static packet baseline, `CompiledModel.bindDisplays()` combines parent and part quaternions, obtains scale from the lengths of the three transformed axes and maps the block origin through the full matrix. The Paper adapter writes that rotation on the left and identity on the right. A corner-origin block keeps its local zero. Studio offsets corner-origin box vertices by half a unit before scaling. Keep bone scales uniform and use non-uniform scale on leaf parts. Rotated children of non-uniform bones can produce shear, which this conversion cannot represent.
