package io.ledat.is7display.core;

import io.ledat.is7display.api.*;
import java.util.*;

/**
 * Deterministic clip evaluator with monotone cubic Hermite (Catmull-Rom) interpolation,
 * smoothstep/ease-in-out/step curves, quintic smootherstep pose crossfading,
 * clip alias normalization, and deterministic event emission.
 */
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
        advanceWithEvents(seconds);
    }

    /** Advances playback by {@code seconds} and returns events crossed once in chronological order. */
    public List<AnimationClip.Event> advanceWithEvents(double seconds) {
        if (!Double.isFinite(seconds) || seconds < 0) {
            throw new IllegalArgumentException("seconds must be finite and non-negative");
        }
        double dur = clip.durationSeconds();
        if (dur <= 0 || seconds == 0) {
            if (dur <= 0) time = 0;
            return List.of();
        }
        double prev = time;
        List<AnimationClip.Event> events = clip.events();
        List<AnimationClip.Event> fired = events.isEmpty() ? List.of() : new ArrayList<>();
        if (clip.loop()) {
            double remaining = Math.min(seconds, dur * 4.0); // bounded catch-up under extreme lag
            double cursor = prev;
            while (remaining > 0) {
                double toEnd = dur - cursor;
                if (remaining < toEnd) {
                    collectEvents(events, cursor, cursor + remaining, false, fired);
                    cursor += remaining;
                    remaining = 0;
                } else {
                    collectEvents(events, cursor, dur, true, fired);
                    remaining -= toEnd;
                    cursor = 0.0;
                }
            }
            time = cursor % dur;
        } else {
            double next = Math.min(prev + seconds, dur);
            collectEvents(events, prev, next, true, fired);
            time = next;
        }
        return fired.isEmpty() ? List.of() : List.copyOf(fired);
    }

    private static void collectEvents(
            List<AnimationClip.Event> events, double from, double to, boolean inclusiveEnd,
            List<AnimationClip.Event> out) {
        for (AnimationClip.Event ev : events) {
            double et = ev.time();
            boolean afterStart = (from == 0.0 && et == 0.0) || et > from;
            boolean beforeEnd = inclusiveEnd ? et <= to : et < to;
            if (afterStart && beforeEnd) out.add(ev);
        }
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
            var k = sample(t, time, clip.loop());
            if (k == null) continue;
            out.put(t.bone(), switch (t.channel()) {
                case TRANSLATION -> new Transform(k.vector(), b.rotation(), b.scale());
                case ROTATION -> new Transform(b.translation(), k.rotation(), b.scale());
                case SCALE -> new Transform(b.translation(), b.rotation(), k.vector());
            });
        }
        return out;
    }

    /** Quintic smootherstep crossfade between two bone-pose maps (C2-continuous: zero jerk at endpoints). */
    public static Map<String, Transform> blendPoses(
            CompiledModel model,
            Map<String, Transform> from,
            Map<String, Transform> to,
            double blend01) {
        double b = Math.max(0.0, Math.min(1.0, blend01));
        if (from == null || b >= 0.999) return to;
        if (to == null || b <= 0.001) return from;
        double u = b * b * b * (b * (6.0 * b - 15.0) + 10.0);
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

    /** Normalizes clip names and aliases across Studio, CLI, and Minecraft runtimes. */
    public static String canonicalClipAlias(String clipId) {
        if (clipId == null || clipId.isBlank()) return "idle";
        String lower = clipId.trim().toLowerCase(Locale.ROOT);
        int colon = lower.lastIndexOf(':');
        String local = colon >= 0 && colon + 1 < lower.length() ? lower.substring(colon + 1) : lower;
        int under = local.lastIndexOf('_');
        String suffix = under >= 0 && under + 1 < local.length() ? local.substring(under + 1) : local;
        return switch (suffix) {
            case "idle", "hover", "stand", "rest" -> "idle";
            case "glide", "walk", "run", "fly", "flight", "swim" -> "glide";
            case "roar", "attack", "action", "special", "strike" -> "roar";
            default -> suffix;
        };
    }

    private static Vec3 lerp(Vec3 a, Vec3 b, double u) {
        return new Vec3(
                a.x() + (b.x() - a.x()) * u,
                a.y() + (b.y() - a.y()) * u,
                a.z() + (b.z() - a.z()) * u);
    }

    private static AnimationClip.Keyframe sample(AnimationClip.Track track, double t, boolean loop) {
        List<AnimationClip.Keyframe> keys = track.keys();
        int n = keys.size();
        if (n == 1) return keys.get(0);
        if (t <= keys.get(0).time()) return keys.get(0);
        if (t >= keys.get(n - 1).time()) {
            AnimationClip.Keyframe last = keys.get(n - 1);
            if (track.channel() == AnimationClip.Channel.ROTATION
                    && last.rotation() != null && keys.get(0).rotation() != null) {
                Quaternion firstQ = keys.get(0).rotation().normalized();
                Quaternion lastQ = last.rotation().normalized();
                double dot = firstQ.x() * lastQ.x() + firstQ.y() * lastQ.y()
                        + firstQ.z() * lastQ.z() + firstQ.w() * lastQ.w();
                if (dot < -0.999999) {
                    return new AnimationClip.Keyframe(last.time(), null, new Quaternion(
                            -lastQ.x() + 0.0, -lastQ.y() + 0.0, -lastQ.z() + 0.0, -lastQ.w() + 0.0));
                }
            }
            return last;
        }

        int idx = 0;
        for (int i = 1; i < n; i++) {
            if (t <= keys.get(i).time()) {
                idx = i - 1;
                break;
            }
        }
        AnimationClip.Keyframe a = keys.get(idx);
        AnimationClip.Keyframe b = keys.get(idx + 1);
        double span = b.time() - a.time();
        double u = span <= 1e-9 ? 0.0 : Math.max(0.0, Math.min(1.0, (t - a.time()) / span));
        AnimationClip.Interpolation mode = track.interpolation();

        if (mode == AnimationClip.Interpolation.STEP) {
            return a;
        }
        if (track.channel() == AnimationClip.Channel.ROTATION) {
            double eased = switch (mode) {
                case SMOOTHSTEP, CATMULLROM -> u * u * (3.0 - 2.0 * u);
                case EASE_IN_OUT -> u < 0.5 ? 4.0 * u * u * u : 1.0 - Math.pow(-2.0 * u + 2.0, 3.0) / 2.0;
                default -> u;
            };
            return new AnimationClip.Keyframe(t, null, Quaternion.slerp(a.rotation(), b.rotation(), eased));
        }

        if (mode == AnimationClip.Interpolation.CATMULLROM && n >= 3) {
            return new AnimationClip.Keyframe(t, sampleMonotoneHermite(keys, idx, u, loop), null);
        }
        double eased = switch (mode) {
            case SMOOTHSTEP -> u * u * (3.0 - 2.0 * u);
            case EASE_IN_OUT -> u < 0.5 ? 4.0 * u * u * u : 1.0 - Math.pow(-2.0 * u + 2.0, 3.0) / 2.0;
            default -> u;
        };
        return new AnimationClip.Keyframe(t, lerp(a.vector(), b.vector(), eased), null);
    }

    /** Fritsch-Carlson monotone cubic Hermite spline: C1-smooth everywhere with zero overshoot on holds. */
    private static Vec3 sampleMonotoneHermite(List<AnimationClip.Keyframe> keys, int i, double u, boolean loop) {
        int n = keys.size();
        Vec3 p1 = keys.get(i).vector();
        Vec3 p2 = keys.get(i + 1).vector();
        double dt = Math.max(1e-9, keys.get(i + 1).time() - keys.get(i).time());

        int i0 = i > 0 ? i - 1 : (loop && n > 2 ? n - 2 : 0);
        int i3 = i + 2 < n ? i + 2 : (loop && n > 2 ? 1 : n - 1);
        Vec3 p0 = keys.get(i0).vector();
        Vec3 p3 = keys.get(i3).vector();
        double dtPrev = i > 0 ? Math.max(1e-9, keys.get(i).time() - keys.get(i - 1).time()) : dt;
        double dtNext = i + 2 < n ? Math.max(1e-9, keys.get(i + 2).time() - keys.get(i + 1).time()) : dt;

        double x = hermite1d(p0.x(), p1.x(), p2.x(), p3.x(), dtPrev, dt, dtNext, u);
        double y = hermite1d(p0.y(), p1.y(), p2.y(), p3.y(), dtPrev, dt, dtNext, u);
        double z = hermite1d(p0.z(), p1.z(), p2.z(), p3.z(), dtPrev, dt, dtNext, u);
        return new Vec3(x, y, z);
    }

    private static double hermite1d(double y0, double y1, double y2, double y3,
                                    double dtPrev, double dt, double dtNext, double u) {
        double dPrev = (y1 - y0) / dtPrev;
        double dCurr = (y2 - y1) / dt;
        double dNext = (y3 - y2) / dtNext;
        double m1 = (dPrev * dCurr <= 0.0) ? 0.0 : 2.0 / (1.0 / dPrev + 1.0 / dCurr);
        double m2 = (dCurr * dNext <= 0.0) ? 0.0 : 2.0 / (1.0 / dCurr + 1.0 / dNext);
        double u2 = u * u, u3 = u2 * u;
        double h00 = 2.0 * u3 - 3.0 * u2 + 1.0;
        double h10 = u3 - 2.0 * u2 + u;
        double h01 = -2.0 * u3 + 3.0 * u2;
        double h11 = u3 - u2;
        return h00 * y1 + h10 * dt * m1 + h01 * y2 + h11 * dt * m2;
    }
}
