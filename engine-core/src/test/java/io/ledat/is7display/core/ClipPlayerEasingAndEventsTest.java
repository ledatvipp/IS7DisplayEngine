package io.ledat.is7display.core;

import io.ledat.is7display.api.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class ClipPlayerEasingAndEventsTest {
    private static CompiledModel singleBoneModel() {
        var bone = new ModelAsset.BoneDefinition("root", null, Vec3.ZERO, Quaternion.IDENTITY, Vec3.ONE);
        return new CompiledModel(new ModelAsset(1, "is7mc:test", "Test", "block", "engine_y_up_z_forward",
                List.of(bone), List.of(), List.of()));
    }

    @Test
    void monotoneCatmullRomIsSmoothWithZeroOvershootOnPlateau() {
        var model = singleBoneModel();
        var keys = List.of(
                new AnimationClip.Keyframe(0.0, new Vec3(0, 0, 0), null),
                new AnimationClip.Keyframe(0.5, new Vec3(0, 1.0, 0), null),
                new AnimationClip.Keyframe(1.0, new Vec3(0, 1.0, 0), null),
                new AnimationClip.Keyframe(1.5, new Vec3(0, 0, 0), null));
        var track = new AnimationClip.Track("root", AnimationClip.Channel.TRANSLATION,
                AnimationClip.Interpolation.CATMULLROM, keys);
        var clip = new AnimationClip(1, "is7mc:hold_test", 1.5, false, List.of(track), List.of());
        var player = new ClipPlayer(model, clip);

        // Must never overshoot above 1.0 or below 0.0 anywhere, especially on the [0.5, 1.0] plateau
        for (int i = 0; i <= 60; i++) {
            double t = 1.5 * i / 60.0;
            player.seek(t);
            double y = player.pose().get("root").translation().y();
            assertTrue(y >= -1e-9 && y <= 1.0 + 1e-9, "Overshoot detected at t=" + t + ": y=" + y);
            if (t >= 0.5 && t <= 1.0) {
                assertEquals(1.0, y, 1e-9, "Plateau must stay flat at t=" + t);
            }
        }
    }

    @Test
    void stepModeHoldsPreviousValueUntilNextKey() {
        var model = singleBoneModel();
        var keys = List.of(
                new AnimationClip.Keyframe(0.0, new Vec3(1, 0, 0), null),
                new AnimationClip.Keyframe(1.0, new Vec3(5, 0, 0), null));
        var track = new AnimationClip.Track("root", AnimationClip.Channel.TRANSLATION,
                AnimationClip.Interpolation.STEP, keys);
        var clip = new AnimationClip(1, "is7mc:step", 1.0, false, List.of(track), List.of());
        var player = new ClipPlayer(model, clip);
        player.seek(0.95);
        assertEquals(1.0, player.pose().get("root").translation().x(), 1e-9);
        player.seek(1.0);
        assertEquals(5.0, player.pose().get("root").translation().x(), 1e-9);
    }

    @Test
    void eventsFireExactlyOncePerCrossingAcrossLoopWrap() {
        var model = singleBoneModel();
        var events = List.of(
                new AnimationClip.Event(0.3, "impact"),
                new AnimationClip.Event(0.8, "recover"));
        var clip = new AnimationClip(1, "is7mc:loop_ev", 1.0, true, List.of(), events);
        var player = new ClipPlayer(model, clip);

        List<String> seen = new ArrayList<>();
        for (int step = 0; step < 20; step++) {
            for (var ev : player.advanceWithEvents(0.1)) seen.add(ev.name());
        }
        assertEquals(List.of("impact", "recover", "impact", "recover"), seen);
    }

    @Test
    void canonicalClipAliasNormalizesCrossRuntimeNames() {
        assertEquals("idle", ClipPlayer.canonicalClipAlias("is7mc:emberfox_hover"));
        assertEquals("glide", ClipPlayer.canonicalClipAlias("is7mc:sky_dragon_flight"));
        assertEquals("glide", ClipPlayer.canonicalClipAlias("is7mc:fox_walk"));
        assertEquals("roar", ClipPlayer.canonicalClipAlias("is7mc:boss_attack"));
        assertEquals("roar", ClipPlayer.canonicalClipAlias("action"));
    }
}
