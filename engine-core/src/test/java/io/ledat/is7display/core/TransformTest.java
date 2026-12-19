package io.ledat.is7display.core;

import io.ledat.is7display.api.*;
import org.junit.jupiter.api.Test;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

class TransformTest {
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
