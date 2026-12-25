package io.ledat.is7display.api;

public record ModelPart(
        String id,
        String bone,
        PartType type,
        String blockState,
        String itemMaterial,
        Vec3 translation,
        Quaternion rotation,
        Vec3 scale,
        Origin origin,
        String lodGroup,
        boolean far) {

    public enum PartType { BLOCK, ITEM, TEXT }
    public enum Origin { CENTER, CORNER }

    public ModelPart {
        if (id == null || id.isBlank() || bone == null || bone.isBlank() || type == null) {
            throw new IllegalArgumentException("Part id, bone and type are required");
        }
        translation = translation == null ? Vec3.ZERO : translation;
        rotation = rotation == null ? Quaternion.IDENTITY : rotation.normalized();
        scale = scale == null ? Vec3.ONE : scale;
        origin = origin == null ? Origin.CENTER : origin;
        lodGroup = (lodGroup == null || lodGroup.isBlank()) ? "base" : lodGroup;
        if (!Double.isFinite(scale.x()) || !Double.isFinite(scale.y()) || !Double.isFinite(scale.z())
                || scale.x() <= 0 || scale.y() <= 0 || scale.z() <= 0) {
            throw new IllegalArgumentException("Part scale must be finite and positive");
        }
    }

    /** Backward-compatible 10-argument constructor (defaults {@code far} to {@code false}). */
    public ModelPart(
            String id,
            String bone,
            PartType type,
            String blockState,
            String itemMaterial,
            Vec3 translation,
            Quaternion rotation,
            Vec3 scale,
            Origin origin,
            String lodGroup) {
        this(id, bone, type, blockState, itemMaterial, translation, rotation, scale, origin, lodGroup, false);
    }
}
