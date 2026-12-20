package io.ledat.is7display.core;

import io.ledat.is7display.api.*;
import org.junit.jupiter.api.Test;
import java.nio.file.*;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

class ClipPlayerTest {
    @Test
    void loopsAndInterpolatesRotation() {
        var bone = new ModelAsset.BoneDefinition("root", null, Vec3.ZERO, Quaternion.IDENTITY, Vec3.ONE);
        var model = new CompiledModel(new ModelAsset(1, "x", "x", "block", "basis", List.of(bone), List.of(), List.of()));
        var keys = List.of(
                new AnimationClip.Keyframe(0, null, Quaternion.IDENTITY),
                new AnimationClip.Keyframe(2, null, new Quaternion(0, 1, 0, 0)));
        var track = new AnimationClip.Track("root", AnimationClip.Channel.ROTATION, keys);
        var clip = new AnimationClip(1, "x", 2, true, List.of(track), List.of());
        var p = new ClipPlayer(model, clip);
        p.advance(2.5);
        assertEquals(0.5, p.time(), 1e-9);
        assertTrue(p.pose().get("root").rotation().w() > 0);
    }

    @Test
    void blendsPosesAndEvaluatesAnimatedDisplays() {
        var bone = new ModelAsset.BoneDefinition("root", null, Vec3.ZERO, Quaternion.IDENTITY, Vec3.ONE);
        var part = new ModelPart("p0", "root", ModelPart.PartType.BLOCK, "minecraft:emerald_block", null,
                Vec3.ZERO, Quaternion.IDENTITY, new Vec3(0.4, 0.4, 0.4), ModelPart.Origin.CENTER, "base");
        var model = new CompiledModel(new ModelAsset(1, "m", "m", "block", "basis", List.of(bone), List.of(part), List.of()));
        Map<String, Transform> a = Map.of("root", new Transform(Vec3.ZERO, Quaternion.IDENTITY, Vec3.ONE));
        Map<String, Transform> b = Map.of("root", new Transform(new Vec3(1, 0, 0), new Quaternion(0, Math.sin(0.5), 0, Math.cos(0.5)), Vec3.ONE));
        Map<String, Transform> mid = ClipPlayer.blendPoses(model, a, b, 0.5);
        assertEquals(0.5, mid.get("root").translation().x(), 1e-9);
        var displays = model.evaluateDisplays(mid, "base");
        assertEquals(1, displays.size());
        double expectedX = 0.5 - (0.2 * Math.cos(0.5) + 0.2 * Math.sin(0.5));
        assertEquals(expectedX, displays.get(0).translation().x(), 1e-6);
    }

    @Test
    void evaluatesBundledJadeDragonArchiveIfPresent() throws Exception {
        Path p = Path.of("..", "assets", "archives", "jade_dragon.ldpet");
        if (!Files.isRegularFile(p)) return;
        var loaded = LdpetArchive.read(p);
        var compiled = new CompiledModel(loaded.model());
        var loader = new AssetLoader();
        byte[] idleBytes = loaded.entries().get("animations/jade_dragon_idle.json");
        assertNotNull(idleBytes);
        var clip = loader.loadAnimation(idleBytes, "jade_dragon_idle.json");
        var player = new ClipPlayer(compiled, clip);
        player.advance(0.6);
        var displays = compiled.evaluateDisplays(player.pose(), "full");
        assertEquals(compiled.parts().size(), displays.size());
        var baseDisplays = compiled.evaluateDisplays(player.pose(), "base");
        assertTrue(baseDisplays.size() > 0 && baseDisplays.size() < displays.size());
    }
}
