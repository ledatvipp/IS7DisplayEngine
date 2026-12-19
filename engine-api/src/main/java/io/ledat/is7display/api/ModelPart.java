package io.ledat.is7display.api;

import java.util.List;

public record ModelPart(String id, String bone, PartType type, String blockState, String itemMaterial, Vec3 translation, Quaternion rotation, Vec3 scale, Origin origin, String lodGroup) {
    public enum PartType { BLOCK, ITEM, TEXT }
    public enum Origin { CENTER, CORNER }
    public ModelPart { if (id == null || id.isBlank() || bone == null || bone.isBlank() || type == null) throw new IllegalArgumentException("Part id, bone and type are required"); translation = translation == null ? Vec3.ZERO : translation; rotation = rotation == null ? Quaternion.IDENTITY : rotation.normalized(); scale = scale == null ? Vec3.ONE : scale; origin = origin == null ? Origin.CENTER : origin; lodGroup = lodGroup == null ? "base" : lodGroup; if (scale.x() <= 0 || scale.y() <= 0 || scale.z() <= 0) throw new IllegalArgumentException("Part scale must be positive"); }
}
