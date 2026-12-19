package io.ledat.is7display.api;

import java.util.List;

public record ModelAsset(int schemaVersion, String id, String displayName, String units, String basis, List<BoneDefinition> bones, List<ModelPart> parts, List<String> animations) {
    public ModelAsset { if (schemaVersion != 1) throw new IllegalArgumentException("Unsupported schemaVersion: " + schemaVersion); if (id == null || id.isBlank()) throw new IllegalArgumentException("Model id is required"); bones = List.copyOf(bones == null ? List.of() : bones); parts = List.copyOf(parts == null ? List.of() : parts); animations = List.copyOf(animations == null ? List.of() : animations); }
    public record BoneDefinition(String id, String parent, Vec3 pivot, Quaternion rotation, Vec3 scale) {
        public BoneDefinition { if (id == null || id.isBlank()) throw new IllegalArgumentException("Bone id is required"); pivot = pivot == null ? Vec3.ZERO : pivot; rotation = rotation == null ? Quaternion.IDENTITY : rotation.normalized(); scale = scale == null ? Vec3.ONE : scale; }
    }
}
