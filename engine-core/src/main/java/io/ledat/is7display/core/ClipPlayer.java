package io.ledat.is7display.core;

import io.ledat.is7display.api.*;
import java.util.*;

/** Deterministic clip evaluator with smoothstep pose blending. Keyframes are absolute local transforms. */
public final class ClipPlayer {
    private final CompiledModel model;
    private final AnimationClip clip;
    private double time;

    public ClipPlayer(CompiledModel model, AnimationClip clip) {
        this.model = Objects.requireNonNull(model, "model");
        this.clip = Objects.requireNonNull(clip, "clip");
    }

    public AnimationClip clip() { return clip; }

    public void advance(double seconds) {
        if (!Double.isFinite(seconds) || seconds < 0) {
            throw new IllegalArgumentException("seconds must be finite and non-negative");
        }
        if (clip.durationSeconds() <= 0) {
            time = 0;
            return;
        }
        time += seconds;
        if (clip.loop()) time %= clip.durationSeconds();
        else time = Math.min(time, clip.durationSeconds());
    }

    public void seek(double seconds) {
        if (clip.durationSeconds() <= 0) {
            time = 0;
            return;
        }
        time = Math.max(0, Math.min(seconds, clip.durationSeconds()));
    }

    public double time() { return time; }

    public Map<String, Transform> pose() {
        Map<String, Transform> out = new HashMap<>(model.bones().size() * 2);
        for (var b : model.bones()) {
            out.put(b.id(), new Transform(b.pivot(), b.rotation(), b.scale()));
        }
        for (var t : clip.tracks()) {
            var b = out.get(t.bone());
            if (b == null) continue;
            var k = sample(t.keys(), time, t.channel());
            if (k == null) continue;
            out.put(t.bone(), switch (t.channel()) {
                case TRANSLATION -> new Transform(k.vector(), b.rotation(), b.scale());
                case ROTATION -> new Transform(b.translation(), k.rotation(), b.scale());
                case SCALE -> new Transform(b.translation(), b.rotation(), k.vector());
            });
        }
        return out;
    }

    /** Smoothstep crossfades two bone-pose maps using LERP (translation/scale) and SLERP (rotation). */
    public static Map<String, Transform> blendPoses(
            CompiledModel model,
            Map<String, Transform> from,
            Map<String, Transform> to,
            double blend01) {
        double b = Math.max(0.0, Math.min(1.0, blend01));
        if (from == null || b >= 0.999) return to;
        if (to == null || b <= 0.001) return from;
        double u = b * b * (3.0 - 2.0 * b);
        Map<String, Transform> out = new HashMap<>(model.bones().size() * 2);
        for (var bone : model.bones()) {
            Transform bind = new Transform(bone.pivot(), bone.rotation(), bone.scale());
            Transform a = from.getOrDefault(bone.id(), bind);
            Transform c = to.getOrDefault(bone.id(), bind);
            out.put(bone.id(), new Transform(
                    lerp(a.translation(), c.translation(), u),
                    Quaternion.slerp(a.rotation(), c.rotation(), u),
                    lerp(a.scale(), c.scale(), u)));
        }
        return out;
    }

    private static Vec3 lerp(Vec3 a, Vec3 b, double u) {
        return new Vec3(
                a.x() + (b.x() - a.x()) * u,
                a.y() + (b.y() - a.y()) * u,
                a.z() + (b.z() - a.z()) * u);
    }

    private static AnimationClip.Keyframe sample(List<AnimationClip.Keyframe> keys, double t, AnimationClip.Channel channel) {
        if (keys.size() == 1) return keys.get(0);
        AnimationClip.Keyframe a = keys.get(0), b = keys.get(keys.size() - 1);
        for (int i = 1; i < keys.size(); i++) {
            if (t <= keys.get(i).time()) {
                b = keys.get(i);
                a = keys.get(i - 1);
                break;
            }
        }
        double span = b.time() - a.time();
        double u = span <= 1e-9 ? 0.0 : Math.max(0.0, Math.min(1.0, (t - a.time()) / span));
        if (channel == AnimationClip.Channel.ROTATION) {
            return new AnimationClip.Keyframe(t, null, Quaternion.slerp(a.rotation(), b.rotation(), u));
        }
        return new AnimationClip.Keyframe(t, lerp(a.vector(), b.vector(), u), null);
    }
}
