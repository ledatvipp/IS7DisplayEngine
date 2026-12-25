package io.ledat.is7display.core;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.ledat.is7display.api.*;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;
import java.util.regex.Pattern;

/**
 * Bounded, strictly validated JSON loader for {@code model.json} and {@code animations/*.json}.
 * Rejects non-finite numbers, zero quaternions, duplicate part IDs, excessive bone/part counts,
 * and malformed Minecraft resource identifiers.
 */
public final class AssetLoader {
    public static final int MAX_JSON_BYTES = 4 * 1024 * 1024;
    public static final int MAX_BONES = 256;
    public static final int MAX_PARTS = 1024;
    public static final int MAX_TRACKS_PER_CLIP = 512;
    public static final int MAX_KEYS_PER_TRACK = 1024;

    private static final Pattern RESOURCE_ID = Pattern.compile("^(?:[a-z0-9_.-]+:)?[a-z0-9_/.-]+(?:\\[[^\\]]+\\])?$");

    private final ObjectMapper mapper = new ObjectMapper();

    public ModelAsset loadModel(Path file) throws IOException {
        if (!Files.isRegularFile(file)) throw new IOException("Missing model file: " + file);
        if (Files.size(file) > MAX_JSON_BYTES) throw new IOException("Model file exceeds 4 MiB: " + file);
        return loadModel(Files.readAllBytes(file), file.toString());
    }

    public ModelAsset loadModel(byte[] bytes, String source) throws IOException {
        if (bytes == null || bytes.length == 0) throw new IOException("Empty model file: " + source);
        if (bytes.length > MAX_JSON_BYTES) throw new IOException("Model file exceeds 4 MiB: " + source);
        return parseModel(mapper.readTree(bytes), source);
    }

    public AnimationClip loadAnimation(Path file) throws IOException {
        if (!Files.isRegularFile(file)) throw new IOException("Missing animation file: " + file);
        if (Files.size(file) > MAX_JSON_BYTES) throw new IOException("Animation file exceeds 4 MiB: " + file);
        return loadAnimation(Files.readAllBytes(file), file.toString());
    }

    public AnimationClip loadAnimation(byte[] bytes, String source) throws IOException {
        if (bytes == null || bytes.length == 0) throw new IOException("Empty animation file: " + source);
        if (bytes.length > MAX_JSON_BYTES) throw new IOException("Animation file exceeds 4 MiB: " + source);
        return parseAnimation(mapper.readTree(bytes), source);
    }

    private ModelAsset parseModel(JsonNode n, String source) {
        requireObject(n, source);
        int version = n.has("schemaVersion") ? n.get("schemaVersion").asInt(-1) : 1;
        if (version != 1) fail(source, "schemaVersion", "must be 1");

        JsonNode bonesNode = n.withArray("bones");
        if (bonesNode.size() > MAX_BONES) fail(source, "bones", "exceeds limit " + MAX_BONES);
        List<ModelAsset.BoneDefinition> bones = new ArrayList<>(bonesNode.size());
        for (JsonNode b : bonesNode) {
            requireObject(b, source + "/bones");
            bones.add(new ModelAsset.BoneDefinition(
                    reqText(b, "id", source),
                    textOrNull(b, "parent"),
                    vec(b.get("pivot"), Vec3.ZERO, source),
                    quat(b.get("rotation"), Quaternion.IDENTITY, source),
                    vec(b.get("scale"), Vec3.ONE, source)));
        }

        JsonNode partsNode = n.withArray("parts");
        if (partsNode.size() > MAX_PARTS) fail(source, "parts", "exceeds limit " + MAX_PARTS);
        List<ModelPart> parts = new ArrayList<>(partsNode.size());
        Set<String> seenPartIds = new HashSet<>(partsNode.size() * 2);
        for (JsonNode p : partsNode) {
            requireObject(p, source + "/parts");
            String partId = reqText(p, "id", source);
            if (!seenPartIds.add(partId)) fail(source, "parts.id", "duplicate part id " + partId);
            String type = reqText(p, "type", source).toUpperCase(Locale.ROOT);
            ModelPart.PartType pt;
            try {
                pt = ModelPart.PartType.valueOf(type);
            } catch (Exception e) {
                fail(source, "parts.type", "unknown type " + type);
                return null;
            }
            String blockState = textOrNull(p, "blockState");
            String itemMaterial = textOrNull(p, "itemMaterial");
            if (pt == ModelPart.PartType.BLOCK && blockState != null && !RESOURCE_ID.matcher(blockState.trim()).matches()) {
                fail(source, "parts.blockState", "invalid block state identifier: " + blockState);
            }
            if (pt == ModelPart.PartType.ITEM && itemMaterial != null && !RESOURCE_ID.matcher(itemMaterial.trim()).matches()) {
                fail(source, "parts.itemMaterial", "invalid item identifier: " + itemMaterial);
            }
            parts.add(new ModelPart(
                    partId,
                    reqText(p, "bone", source),
                    pt,
                    blockState,
                    itemMaterial,
                    vec(p.get("translation"), Vec3.ZERO, source),
                    quat(p.get("rotation"), Quaternion.IDENTITY, source),
                    vec(p.get("scale"), Vec3.ONE, source),
                    origin(p.get("origin")),
                    textOrNull(p, "lodGroup"),
                    p.path("far").asBoolean(false)));
        }
        return new ModelAsset(
                version,
                reqText(n, "id", source),
                textOrNull(n, "displayName"),
                textOrNull(n, "units"),
                textOrNull(n, "basis"),
                bones,
                parts,
                strings(n.get("animations")));
    }

    private AnimationClip parseAnimation(JsonNode n, String source) {
        requireObject(n, source);
        int v = n.has("schemaVersion") ? n.get("schemaVersion").asInt(-1) : 1;
        if (v != 1) fail(source, "schemaVersion", "must be 1");

        JsonNode tracksNode = n.withArray("tracks");
        if (tracksNode.size() > MAX_TRACKS_PER_CLIP) fail(source, "tracks", "exceeds limit " + MAX_TRACKS_PER_CLIP);
        List<AnimationClip.Track> tracks = new ArrayList<>(tracksNode.size());
        for (JsonNode t : tracksNode) {
            String bone = reqText(t, "bone", source);
            AnimationClip.Channel c = AnimationClip.Channel.valueOf(reqText(t, "channel", source).toUpperCase(Locale.ROOT));
            AnimationClip.Interpolation interp = parseInterpolation(t, source);
            JsonNode keysNode = t.withArray("keys");
            if (keysNode.size() > MAX_KEYS_PER_TRACK) fail(source, "tracks.keys", "exceeds limit " + MAX_KEYS_PER_TRACK);
            List<AnimationClip.Keyframe> keys = new ArrayList<>(keysNode.size());
            double last = -1.0;
            for (JsonNode k : keysNode) {
                double time = finiteDouble(req(k, "t"), source, "tracks.keys.t");
                if (time < last) fail(source, "tracks.keys", "must be sorted");
                last = time;
                JsonNode val = k.get("value");
                if (c == AnimationClip.Channel.ROTATION) {
                    keys.add(new AnimationClip.Keyframe(time, null, quat(val, Quaternion.IDENTITY, source)));
                } else {
                    keys.add(new AnimationClip.Keyframe(time, vec(val, Vec3.ZERO, source), null));
                }
            }
            tracks.add(new AnimationClip.Track(bone, c, interp, keys));
        }

        List<AnimationClip.Event> events = new ArrayList<>();
        for (JsonNode e : n.withArray("events")) {
            events.add(new AnimationClip.Event(
                    finiteDouble(req(e, "t"), source, "events.t"),
                    reqText(e, "name", source)));
        }
        return new AnimationClip(
                v,
                reqText(n, "id", source),
                finiteDouble(req(n, "durationSeconds"), source, "durationSeconds"),
                n.path("loop").asBoolean(),
                tracks,
                events);
    }

    private static AnimationClip.Interpolation parseInterpolation(JsonNode track, String source) {
        String raw = textOrNull(track, "interpolation");
        if (raw == null) raw = textOrNull(track, "easing");
        if (raw == null || raw.isBlank()) return AnimationClip.Interpolation.LINEAR;
        return switch (raw.trim().toLowerCase(Locale.ROOT)) {
            case "linear", "slerp" -> AnimationClip.Interpolation.LINEAR;
            case "smooth", "smoothstep" -> AnimationClip.Interpolation.SMOOTHSTEP;
            case "catmullrom", "catmull_rom", "spline", "hermite" -> AnimationClip.Interpolation.CATMULLROM;
            case "ease_in_out", "easeinout", "cubic" -> AnimationClip.Interpolation.EASE_IN_OUT;
            case "step", "hold" -> AnimationClip.Interpolation.STEP;
            default -> {
                fail(source, "tracks.interpolation", "unsupported interpolation: " + raw);
                yield AnimationClip.Interpolation.LINEAR;
            }
        };
    }

    private static JsonNode req(JsonNode n, String field) {
        JsonNode x = n.get(field);
        if (x == null || x.isNull()) throw new IllegalArgumentException("Missing field: " + field);
        return x;
    }

    private static String reqText(JsonNode n, String f, String s) {
        JsonNode x = req(n, f);
        if (!x.isTextual() || x.asText().isBlank()) fail(s, f, "must be non-empty text");
        return x.asText();
    }

    private static String textOrNull(JsonNode n, String f) {
        JsonNode x = n.get(f);
        return (x == null || x.isNull()) ? null : x.asText();
    }

    private static List<String> strings(JsonNode n) {
        List<String> r = new ArrayList<>();
        if (n != null && n.isArray()) {
            for (JsonNode x : n) r.add(x.asText());
        }
        return r;
    }

    private static double finiteDouble(JsonNode node, String source, String field) {
        if (node == null || !node.isNumber()) fail(source, field, "must be finite number");
        double v = node.asDouble();
        if (!Double.isFinite(v)) fail(source, field, "must be finite number");
        return v;
    }

    private static Vec3 vec(JsonNode n, Vec3 d, String s) {
        if (n == null || n.isNull()) return d;
        if (n.isObject() && n.has("x") && n.has("y") && n.has("z")) {
            return new Vec3(
                    finiteDouble(n.get("x"), s, "vector.x"),
                    finiteDouble(n.get("y"), s, "vector.y"),
                    finiteDouble(n.get("z"), s, "vector.z"));
        }
        if (!n.isArray() || n.size() != 3) fail(s, "vector", "must contain 3 numbers");
        return new Vec3(
                finiteDouble(n.get(0), s, "vector[0]"),
                finiteDouble(n.get(1), s, "vector[1]"),
                finiteDouble(n.get(2), s, "vector[2]"));
    }

    private static Quaternion quat(JsonNode n, Quaternion d, String s) {
        if (n == null || n.isNull()) return d;
        if (n.isObject() && n.has("x") && n.has("y") && n.has("z") && n.has("w")) {
            return new Quaternion(
                    finiteDouble(n.get("x"), s, "quaternion.x"),
                    finiteDouble(n.get("y"), s, "quaternion.y"),
                    finiteDouble(n.get("z"), s, "quaternion.z"),
                    finiteDouble(n.get("w"), s, "quaternion.w")).normalized();
        }
        if (!n.isArray() || n.size() != 4) fail(s, "quaternion", "must contain 4 numbers");
        return new Quaternion(
                finiteDouble(n.get(0), s, "quaternion[0]"),
                finiteDouble(n.get(1), s, "quaternion[1]"),
                finiteDouble(n.get(2), s, "quaternion[2]"),
                finiteDouble(n.get(3), s, "quaternion[3]")).normalized();
    }

    private static ModelPart.Origin origin(JsonNode n) {
        return (n == null || n.isNull()) ? ModelPart.Origin.CENTER : ModelPart.Origin.valueOf(n.asText().toUpperCase(Locale.ROOT));
    }

    private static void requireObject(JsonNode n, String s) {
        if (n == null || !n.isObject()) fail(s, "root", "must be object");
    }

    private static void fail(String s, String f, String m) {
        throw new IllegalArgumentException(s + " [" + f + "]: " + m);
    }
}
