package io.ledat.is7display.api;

import java.util.List;

public record AnimationClip(
        int schemaVersion,
        String id,
        double durationSeconds,
        boolean loop,
        List<Track> tracks,
        List<Event> events) {

    public AnimationClip {
        if (schemaVersion != 1) {
            throw new IllegalArgumentException("Unsupported animation schemaVersion: " + schemaVersion);
        }
        if (durationSeconds <= 0 || !Double.isFinite(durationSeconds)) {
            throw new IllegalArgumentException("Duration must be positive");
        }
        tracks = List.copyOf(tracks == null ? List.of() : tracks);
        events = List.copyOf(events == null ? List.of() : events);
    }

    public enum Channel { TRANSLATION, ROTATION, SCALE }

    public enum Interpolation { LINEAR, SMOOTHSTEP, CATMULLROM, EASE_IN_OUT, STEP }

    public record Track(String bone, Channel channel, Interpolation interpolation, List<Keyframe> keys) {
        public Track {
            if (bone == null || channel == null || keys == null || keys.isEmpty()) {
                throw new IllegalArgumentException("Track requires bone, channel and keys");
            }
            interpolation = interpolation == null ? Interpolation.LINEAR : interpolation;
            keys = List.copyOf(keys);
        }

        /** Backward-compatible 3-argument constructor defaulting to {@link Interpolation#LINEAR}. */
        public Track(String bone, Channel channel, List<Keyframe> keys) {
            this(bone, channel, Interpolation.LINEAR, keys);
        }
    }

    public record Keyframe(double time, Vec3 vector, Quaternion rotation) {
        public Keyframe {
            if (!Double.isFinite(time) || time < 0) {
                throw new IllegalArgumentException("Invalid keyframe time");
            }
            if ((vector == null) == (rotation == null)) {
                throw new IllegalArgumentException("Exactly one keyframe value is required");
            }
        }
    }

    public record Event(double time, String name) {
        public Event {
            if (!Double.isFinite(time) || time < 0 || name == null || name.isBlank()) {
                throw new IllegalArgumentException("Invalid event");
            }
        }
    }
}
