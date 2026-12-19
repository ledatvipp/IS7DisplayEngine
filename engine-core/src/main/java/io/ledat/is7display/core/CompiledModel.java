package io.ledat.is7display.core;

import io.ledat.is7display.api.*;
import java.util.*;

public final class CompiledModel {
    private final ModelAsset asset;
    private final List<ModelAsset.BoneDefinition> bones;
    private final Map<String,Integer> boneIndex;
    private final List<ModelPart> parts;
    public CompiledModel(ModelAsset asset) {
        this.asset = asset; this.parts = asset.parts();
        Map<String, ModelAsset.BoneDefinition> byId = new LinkedHashMap<>();
        for (var b : asset.bones()) { if (byId.put(b.id(), b) != null) throw new IllegalArgumentException("Duplicate bone: " + b.id()); }
        for (var p : asset.parts()) if (!byId.containsKey(p.bone())) throw new IllegalArgumentException("Part " + p.id() + " references missing bone " + p.bone());
        List<ModelAsset.BoneDefinition> ordered = new ArrayList<>(); Set<String> visiting=new HashSet<>(), done=new HashSet<>();
        for (var b : asset.bones()) visit(b, byId, visiting, done, ordered);
        this.bones=List.copyOf(ordered); this.boneIndex=new HashMap<>(); for(int i=0;i<bones.size();i++) boneIndex.put(bones.get(i).id(), i);
    }
    private static void visit(ModelAsset.BoneDefinition b, Map<String, ModelAsset.BoneDefinition> byId, Set<String> visiting, Set<String> done, List<ModelAsset.BoneDefinition> out) {
        if (done.contains(b.id())) return; if (!visiting.add(b.id())) throw new IllegalArgumentException("Bone cycle at " + b.id());
        if (b.parent()!=null) { var parent=byId.get(b.parent()); if (parent==null) throw new IllegalArgumentException("Missing parent " + b.parent() + " for " + b.id()); visit(parent,byId,visiting,done,out); }
        visiting.remove(b.id()); done.add(b.id()); out.add(b);
    }
    public ModelAsset asset(){return asset;} public List<ModelAsset.BoneDefinition> bones(){return bones;} public List<ModelPart> parts(){return parts;} public int boneIndex(String id){ Integer i=boneIndex.get(id); if(i==null) throw new IllegalArgumentException("Unknown bone: "+id); return i; }
    public Pose evaluate(Map<String, Transform> overrides) { Mat4[] world=new Mat4[bones.size()]; for(int i=0;i<bones.size();i++){ var b=bones.get(i); Transform local=overrides.getOrDefault(b.id(),new Transform(b.pivot(),b.rotation(),b.scale())); Mat4 parent=b.parent()==null?Mat4.identity():world[boneIndex(b.parent())]; world[i]=parent.multiply(Mat4.from(local)); } return new Pose(world); }
    public record Pose(Mat4[] bones) { public Mat4 bone(int i){return bones[i];} }
}
