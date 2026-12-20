package io.ledat.is7display.core;

import io.ledat.is7display.api.*;
import org.junit.jupiter.api.Test;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

class TransformTest {
    @Test void displayCornersMatchStudioAfterParentAndPartRotations() {
        var root = new ModelAsset.BoneDefinition("root", null, new Vec3(2,3,4), new Quaternion(0,1,0,1), new Vec3(2,2,2));
        var neck = new ModelAsset.BoneDefinition("neck","root",new Vec3(0,.4,-.3),new Quaternion(1,0,0,2),Vec3.ONE);
        for (var origin : ModelPart.Origin.values()) {
            var part = new ModelPart("scale","neck",ModelPart.PartType.BLOCK,"minecraft:emerald_block",null,
                new Vec3(.1,.2,.3),new Quaternion(0,0,1,3),new Vec3(.2,.3,.35),origin,"base");
            var model = new CompiledModel(new ModelAsset(1,"dragon","Dragon","block","engine_y_up_z_forward",
                List.of(neck,root),List.of(part),List.of()));
            var display = Mat4.from(model.bindDisplays().getFirst());
            var studio = model.evaluate(Map.of()).bone(model.boneIndex("neck"))
                .multiply(Mat4.from(new Transform(part.translation(),part.rotation(),part.scale())));
            for (int i=0;i<8;i++) {
                var corner = new Vec3(i&1,(i>>1)&1,(i>>2)&1);
                var local = origin == ModelPart.Origin.CENTER ? corner.subtract(new Vec3(.5,.5,.5)) : corner;
                var delta = display.transformPoint(corner).subtract(studio.transformPoint(local));
                assertEquals(0,Math.abs(delta.x())+Math.abs(delta.y())+Math.abs(delta.z()),1e-9);
            }
        }
    }
    @Test void parentRotationMovesChild() {
        var root = new ModelAsset.BoneDefinition("root", null, Vec3.ZERO, Quaternion.IDENTITY, Vec3.ONE);
        var child = new ModelAsset.BoneDefinition("child", "root", new Vec3(0, 0, 1), Quaternion.IDENTITY, Vec3.ONE);
        var model = new CompiledModel(new ModelAsset(1,"test","Test","block","engine_y_up_z_forward",List.of(root,child),List.of(),List.of()));
        var yaw = new Quaternion(0, Math.sin(Math.PI/4), 0, Math.cos(Math.PI/4));
        var pose = model.evaluate(Map.of("root", new Transform(Vec3.ZERO,yaw,Vec3.ONE)));
        assertEquals(1.0, pose.bone(model.boneIndex("child")).transformPoint(Vec3.ZERO).x(), 1e-9);
        assertEquals(0.0, pose.bone(model.boneIndex("child")).transformPoint(Vec3.ZERO).z(), 1e-9);
    }
    @Test void cycleIsRejected() {
        var a = new ModelAsset.BoneDefinition("a","b",Vec3.ZERO,Quaternion.IDENTITY,Vec3.ONE);
        var b = new ModelAsset.BoneDefinition("b","a",Vec3.ZERO,Quaternion.IDENTITY,Vec3.ONE);
        assertThrows(IllegalArgumentException.class, () -> new CompiledModel(new ModelAsset(1,"x","x","block","basis",List.of(a,b),List.of(),List.of())));
    }
    @Test void oppositeQuaternionSlerpDoesNotFlip() {
        var a=Quaternion.IDENTITY; var b=a.negate(); assertEquals(1.0, Quaternion.slerp(a,b,.5).w(), 1e-9);
    }
}
