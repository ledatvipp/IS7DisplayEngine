package io.ledat.is7display.core;

import io.ledat.is7display.api.*;
import java.util.*;

public final class CompiledModel {
    private final ModelAsset asset;
    private final List<ModelAsset.BoneDefinition> bones;
    private final Map<String, Integer> boneIndex;
    private final int[] parentIndices;
    private final List<ModelPart> parts;
    private final int[] partBoneIndices;

    public CompiledModel(ModelAsset asset) {
        this.asset = asset;
        this.parts = asset.parts();
        Map<String, ModelAsset.BoneDefinition> byId = new LinkedHashMap<>();
        for (var b : asset.bones()) {
            if (byId.put(b.id(), b) != null) throw new IllegalArgumentException("Duplicate bone: " + b.id());
        }
        for (var p : asset.parts()) {
            if (!byId.containsKey(p.bone())) {
                throw new IllegalArgumentException("Part " + p.id() + " references missing bone " + p.bone());
            }
        }
        List<ModelAsset.BoneDefinition> ordered = new ArrayList<>();
        Set<String> visiting = new HashSet<>(), done = new HashSet<>();
        for (var b : asset.bones()) visit(b, byId, visiting, done, ordered);
        this.bones = List.copyOf(ordered);
        this.boneIndex = new HashMap<>(bones.size() * 2);
        for (int i = 0; i < bones.size(); i++) boneIndex.put(bones.get(i).id(), i);
        this.parentIndices = new int[bones.size()];
        for (int i = 0; i < bones.size(); i++) {
            String p = bones.get(i).parent();
            this.parentIndices[i] = p == null ? -1 : boneIndex.get(p);
        }
        this.partBoneIndices = new int[parts.size()];
        for (int i = 0; i < parts.size(); i++) {
            this.partBoneIndices[i] = boneIndex.get(parts.get(i).bone());
        }
    }

    private static void visit(
            ModelAsset.BoneDefinition b,
            Map<String, ModelAsset.BoneDefinition> byId,
            Set<String> visiting,
            Set<String> done,
            List<ModelAsset.BoneDefinition> out) {
        if (done.contains(b.id())) return;
        if (!visiting.add(b.id())) throw new IllegalArgumentException("Bone cycle at " + b.id());
        if (b.parent() != null) {
            var parent = byId.get(b.parent());
            if (parent == null) throw new IllegalArgumentException("Missing parent " + b.parent() + " for " + b.id());
            visit(parent, byId, visiting, done, out);
        }
        visiting.remove(b.id());
        done.add(b.id());
        out.add(b);
    }

    public ModelAsset asset() { return asset; }
    public List<ModelAsset.BoneDefinition> bones() { return bones; }
    public List<ModelPart> parts() { return parts; }

    public List<ModelPart> partsForLod(String lodGroup) {
        if (lodGroup == null || lodGroup.isBlank() || "full".equalsIgnoreCase(lodGroup)) return parts;
        List<ModelPart> filtered = new ArrayList<>();
        for (var p : parts) {
            if (lodGroup.equalsIgnoreCase(p.lodGroup())) filtered.add(p);
        }
        return List.copyOf(filtered);
    }

    public int boneIndex(String id) {
        Integer i = boneIndex.get(id);
        if (i == null) throw new IllegalArgumentException("Unknown bone: " + id);
        return i;
    }

    public Pose evaluate(Map<String, Transform> overrides) {
        Mat4[] world = new Mat4[bones.size()];
        for (int i = 0; i < bones.size(); i++) {
            var b = bones.get(i);
            Transform local = overrides.getOrDefault(b.id(), new Transform(b.pivot(), b.rotation(), b.scale()));
            Mat4 parent = parentIndices[i] < 0 ? Mat4.identity() : world[parentIndices[i]];
            world[i] = parent.multiply(Mat4.from(local));
        }
        return new Pose(world);
    }

    public record Pose(Mat4[] bones) {
        public Mat4 bone(int i) { return bones[i]; }
    }

    /** Block displays use corner coordinates. Carry rig rotation independently of leaf scale. */
    public List<Transform> bindDisplays() {
        return evaluateDisplays(Map.of(), "full");
    }

    /** Evaluates animated Display transforms for all parts using the supplied bone overrides. */
    public List<Transform> evaluateDisplays(Map<String, Transform> overrides) {
        return evaluateDisplays(overrides, "full");
    }

    /** Evaluates animated Display transforms filtered by {@code lodGroup} ({@code "full"} or {@code "base"}). */
    public List<Transform> evaluateDisplays(Map<String, Transform> overrides, String lodGroup) {
        Map<String, Transform> safeOverrides = overrides == null ? Map.of() : overrides;
        boolean full = lodGroup == null || lodGroup.isBlank() || "full".equalsIgnoreCase(lodGroup);
        Mat4[] worldMats = new Mat4[bones.size()];
        Quaternion[] rotations = new Quaternion[bones.size()];
        for (int i = 0; i < bones.size(); i++) {
            var bone = bones.get(i);
            Transform local = safeOverrides.getOrDefault(bone.id(), new Transform(bone.pivot(), bone.rotation(), bone.scale()));
            int pIdx = parentIndices[i];
            worldMats[i] = (pIdx < 0 ? Mat4.identity() : worldMats[pIdx]).multiply(Mat4.from(local));
            rotations[i] = (pIdx < 0 ? Quaternion.IDENTITY : rotations[pIdx]).multiply(local.rotation());
        }
        List<Transform> result = new ArrayList<>(parts.size());
        for (int i = 0; i < parts.size(); i++) {
            var part = parts.get(i);
            if (!full && !lodGroup.equalsIgnoreCase(part.lodGroup())) continue;
            int index = partBoneIndices[i];
            var world = worldMats[index].multiply(Mat4.from(new Transform(part.translation(), part.rotation(), part.scale())));
            boolean centered = part.type() == ModelPart.PartType.BLOCK && part.origin() == ModelPart.Origin.CENTER;
            var offset = centered ? new Vec3(-0.5, -0.5, -0.5) : Vec3.ZERO;
            result.add(new Transform(world.transformPoint(offset), rotations[index].multiply(part.rotation()), world.axisLengths()));
        }
        return List.copyOf(result);
    }
}
