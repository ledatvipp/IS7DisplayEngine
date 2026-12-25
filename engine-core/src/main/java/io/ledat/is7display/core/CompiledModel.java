package io.ledat.is7display.core;

import io.ledat.is7display.api.*;
import java.util.*;

/** Immutable compiled model template shared across all instances; supports 3-tier LOD (full/base/far). */
public final class CompiledModel {
    public record Bounds(Vec3 min, Vec3 max, Vec3 size) {}

    private final ModelAsset asset;
    private final List<ModelAsset.BoneDefinition> bones;
    private final Map<String, Integer> boneIndex;
    private final int[] parentIndices;
    private final List<ModelPart> parts;
    private final int[] partBoneIndices;
    private final List<ModelPart> baseParts;
    private final int[] basePartBoneIndices;
    private final List<ModelPart> farParts;
    private final int[] farPartBoneIndices;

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
        List<ModelPart> baseList = new ArrayList<>();
        List<ModelPart> farList = new ArrayList<>();
        for (int i = 0; i < parts.size(); i++) {
            ModelPart p = parts.get(i);
            partBoneIndices[i] = boneIndex.get(p.bone());
            if ("base".equalsIgnoreCase(p.lodGroup())) baseList.add(p);
            if (p.far()) farList.add(p);
        }
        this.baseParts = baseList.isEmpty() ? parts : List.copyOf(baseList);
        this.basePartBoneIndices = indexBones(this.baseParts, boneIndex);
        this.farParts = farList.isEmpty() ? this.baseParts : List.copyOf(farList);
        this.farPartBoneIndices = indexBones(this.farParts, boneIndex);
    }

    private static int[] indexBones(List<ModelPart> list, Map<String, Integer> map) {
        int[] out = new int[list.size()];
        for (int i = 0; i < list.size(); i++) out[i] = map.get(list.get(i).bone());
        return out;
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
    public int[] parentIndices() { return parentIndices.clone(); }

    public List<ModelPart> partsForLod(String lodGroup) {
        if (lodGroup == null || lodGroup.isBlank() || "full".equalsIgnoreCase(lodGroup)) return parts;
        if ("base".equalsIgnoreCase(lodGroup)) return baseParts;
        if ("far".equalsIgnoreCase(lodGroup)) return farParts;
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
        Map<String, Transform> safe = overrides == null ? Map.of() : overrides;
        Mat4[] world = new Mat4[bones.size()];
        for (int i = 0; i < bones.size(); i++) {
            var b = bones.get(i);
            Transform local = safe.getOrDefault(b.id(), new Transform(b.pivot(), b.rotation(), b.scale()));
            Mat4 parent = parentIndices[i] < 0 ? Mat4.identity() : world[parentIndices[i]];
            world[i] = parent.multiply(Mat4.from(local));
        }
        return new Pose(world);
    }

    public record Pose(Mat4[] bones) {
        public Mat4 bone(int i) { return bones[i]; }
    }

    /** Computes the world-space axis-aligned bounding box of all parts in bind pose. */
    public Bounds computeBindBounds() {
        if (parts.isEmpty()) return new Bounds(Vec3.ZERO, Vec3.ZERO, Vec3.ZERO);
        Pose pose = evaluate(Map.of());
        double minX = Double.POSITIVE_INFINITY, minY = Double.POSITIVE_INFINITY, minZ = Double.POSITIVE_INFINITY;
        double maxX = Double.NEGATIVE_INFINITY, maxY = Double.NEGATIVE_INFINITY, maxZ = Double.NEGATIVE_INFINITY;
        for (int i = 0; i < parts.size(); i++) {
            ModelPart p = parts.get(i);
            Mat4 world = pose.bone(partBoneIndices[i]).multiply(Mat4.from(new Transform(p.translation(), p.rotation(), p.scale())));
            double lo = (p.type() == ModelPart.PartType.BLOCK && p.origin() == ModelPart.Origin.CORNER) ? 0.0 : -0.5;
            double hi = lo + 1.0;
            for (double cx : new double[]{lo, hi}) {
                for (double cy : new double[]{lo, hi}) {
                    for (double cz : new double[]{lo, hi}) {
                        Vec3 pt = world.transformPoint(new Vec3(cx, cy, cz));
                        minX = Math.min(minX, pt.x()); minY = Math.min(minY, pt.y()); minZ = Math.min(minZ, pt.z());
                        maxX = Math.max(maxX, pt.x()); maxY = Math.max(maxY, pt.y()); maxZ = Math.max(maxZ, pt.z());
                    }
                }
            }
        }
        return new Bounds(
                new Vec3(minX, minY, minZ),
                new Vec3(maxX, maxY, maxZ),
                new Vec3(maxX - minX, maxY - minY, maxZ - minZ));
    }

    /** Block displays use corner coordinates. Carry rig rotation independently of leaf scale. */
    public List<Transform> bindDisplays() {
        return evaluateDisplays(Map.of(), "full");
    }

    /** Evaluates animated Display transforms for all parts using the supplied bone overrides. */
    public List<Transform> evaluateDisplays(Map<String, Transform> overrides) {
        return evaluateDisplays(overrides, "full");
    }

    /** Evaluates animated Display transforms filtered by {@code lodGroup} ({@code "full"}, {@code "base"}, or {@code "far"}). */
    public List<Transform> evaluateDisplays(Map<String, Transform> overrides, String lodGroup) {
        Map<String, Transform> safeOverrides = overrides == null ? Map.of() : overrides;
        List<ModelPart> selected;
        int[] selectedBoneIndices;
        if (lodGroup == null || lodGroup.isBlank() || "full".equalsIgnoreCase(lodGroup)) {
            selected = parts;
            selectedBoneIndices = partBoneIndices;
        } else if ("base".equalsIgnoreCase(lodGroup)) {
            selected = baseParts;
            selectedBoneIndices = basePartBoneIndices;
        } else if ("far".equalsIgnoreCase(lodGroup)) {
            selected = farParts;
            selectedBoneIndices = farPartBoneIndices;
        } else {
            selected = partsForLod(lodGroup);
            selectedBoneIndices = indexBones(selected, boneIndex);
        }

        Mat4[] worldMats = new Mat4[bones.size()];
        Quaternion[] rotations = new Quaternion[bones.size()];
        for (int i = 0; i < bones.size(); i++) {
            var bone = bones.get(i);
            Transform local = safeOverrides.getOrDefault(bone.id(), new Transform(bone.pivot(), bone.rotation(), bone.scale()));
            int pIdx = parentIndices[i];
            worldMats[i] = (pIdx < 0 ? Mat4.identity() : worldMats[pIdx]).multiply(Mat4.from(local));
            rotations[i] = (pIdx < 0 ? Quaternion.IDENTITY : rotations[pIdx]).multiply(local.rotation());
        }
        List<Transform> result = new ArrayList<>(selected.size());
        for (int i = 0; i < selected.size(); i++) {
            var part = selected.get(i);
            int index = selectedBoneIndices[i];
            var world = worldMats[index].multiply(Mat4.from(new Transform(part.translation(), part.rotation(), part.scale())));
            boolean centered = part.type() == ModelPart.PartType.BLOCK && part.origin() == ModelPart.Origin.CENTER;
            var offset = centered ? new Vec3(-0.5, -0.5, -0.5) : Vec3.ZERO;
            result.add(new Transform(world.transformPoint(offset), rotations[index].multiply(part.rotation()), world.axisLengths()));
        }
        return List.copyOf(result);
    }
}
