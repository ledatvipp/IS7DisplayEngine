package io.ledat.is7display.core;

import io.ledat.is7display.api.*;
import java.io.IOException;
import java.nio.file.Path;
import java.util.*;

/**
 * Canonical geometric, LOD, and animation quality validator shared across CLI, Studio bridge, and CI tests.
 * Verifies hierarchy integrity, 3D OBB connectivity (SAT), coplanar z-fighting detection,
 * 3-tier LOD health, loop seam continuity, static bone coverage, and animation expressiveness.
 */
public final class ModelQualityValidator {
    private static final double COPLANAR_EPS = 1e-4;
    private static final double OBB_TOUCH_SLACK = 0.012;
    private static final double SEAM_QUAT_MIN_DOT = 0.9998;
    private static final double SEAM_VEC_MAX_ERR = 1e-4;

    private static final Set<String> FLOATING_BONE_HINTS = Set.of(
            "halo", "pearl", "moon", "orb", "ring", "aura", "rune", "spark", "sword_orbit", "floating");

    private ModelQualityValidator() {}

    public record QualityReport(
            String modelId,
            String contentHash,
            boolean ok,
            int score,
            int bones,
            int fullParts,
            int baseParts,
            int farParts,
            int clipCount,
            int staticGlideBones,
            int seamIssues,
            int coplanarPairs,
            int detachedFull,
            int detachedBase,
            CompiledModel.Bounds bindBounds,
            List<String> errors,
            List<String> warnings) {

        public String toJson() {
            StringBuilder sb = new StringBuilder(512);
            sb.append('{');
            sb.append("\"modelId\":\"").append(esc(modelId)).append("\",");
            sb.append("\"contentHash\":\"").append(esc(contentHash)).append("\",");
            sb.append("\"ok\":").append(ok).append(',');
            sb.append("\"score\":").append(score).append(',');
            sb.append("\"bones\":").append(bones).append(',');
            sb.append("\"parts\":{\"full\":").append(fullParts)
                    .append(",\"base\":").append(baseParts)
                    .append(",\"far\":").append(farParts).append("},");
            sb.append("\"clips\":").append(clipCount).append(',');
            sb.append("\"staticGlideBones\":").append(staticGlideBones).append(',');
            sb.append("\"seamIssues\":").append(seamIssues).append(',');
            sb.append("\"coplanarPairs\":").append(coplanarPairs).append(',');
            sb.append("\"detached\":{\"full\":").append(detachedFull)
                    .append(",\"base\":").append(detachedBase).append("},");
            Vec3 sz = bindBounds.size();
            sb.append(String.format(Locale.ROOT, "\"size\":[%.4f,%.4f,%.4f],", sz.x(), sz.y(), sz.z()));
            sb.append("\"errors\":").append(jsonList(errors)).append(',');
            sb.append("\"warnings\":").append(jsonList(warnings));
            sb.append('}');
            return sb.toString();
        }

        private static String esc(String s) {
            return s == null ? "" : s.replace("\\", "\\\\").replace("\"", "\\\"");
        }

        private static String jsonList(List<String> list) {
            StringBuilder sb = new StringBuilder("[");
            for (int i = 0; i < list.size(); i++) {
                if (i > 0) sb.append(',');
                sb.append('"').append(esc(list.get(i))).append('"');
            }
            return sb.append(']').toString();
        }
    }

    public static QualityReport validateArchive(Path archivePath) throws IOException {
        return validate(LdpetArchive.read(archivePath));
    }

    public static QualityReport validate(LdpetArchive.Loaded loaded) throws IOException {
        CompiledModel compiled = new CompiledModel(loaded.model());
        AssetLoader loader = new AssetLoader();
        List<String> errors = new ArrayList<>();
        List<String> warnings = new ArrayList<>();

        int fullParts = compiled.partsForLod("full").size();
        int baseParts = compiled.partsForLod("base").size();
        int farParts = compiled.partsForLod("far").size();
        if (fullParts == 0) errors.add("Model has zero parts");
        if (fullParts > 256) warnings.add("Part count exceeds standard pet budget (256): " + fullParts);
        if (fullParts > 24 && baseParts >= fullParts) {
            warnings.add("Base LOD does not reduce part count (" + baseParts + "/" + fullParts + ")");
        }

        // 1. Animation clips: loop seam, static bones in glide, motion amplitude
        int clipCount = 0;
        int staticGlideBones = 0;
        int seamIssues = 0;
        for (var entry : loaded.entries().entrySet()) {
            if (!entry.getKey().startsWith("animations/") || !entry.getKey().endsWith(".json")) continue;
            AnimationClip clip = loader.loadAnimation(entry.getValue(), entry.getKey());
            clipCount++;
            String alias = ClipPlayer.canonicalClipAlias(clip.id());
            if ("glide".equals(alias)) {
                Set<String> animated = new HashSet<>();
                for (var tr : clip.tracks()) animated.add(tr.bone());
                for (var bone : compiled.bones()) {
                    if (!animated.contains(bone.id())) staticGlideBones++;
                }
            }
            if (clip.loop()) {
                for (var tr : clip.tracks()) {
                    var k0 = tr.keys().getFirst();
                    var kN = tr.keys().getLast();
                    if (tr.channel() == AnimationClip.Channel.ROTATION) {
                        var q0 = k0.rotation();
                        var qN = kN.rotation();
                        double dot = Math.abs(q0.x() * qN.x() + q0.y() * qN.y() + q0.z() * qN.z() + q0.w() * qN.w());
                        if (dot < SEAM_QUAT_MIN_DOT) {
                            seamIssues++;
                            errors.add("Loop rotation seam mismatch in " + clip.id() + "/" + tr.bone() + " (dot=" + String.format(Locale.ROOT, "%.5f", dot) + ")");
                        }
                    } else {
                        var v0 = k0.vector();
                        var vN = kN.vector();
                        double err = Math.max(Math.abs(v0.x() - vN.x()),
                                Math.max(Math.abs(v0.y() - vN.y()), Math.abs(v0.z() - vN.z())));
                        if (err > SEAM_VEC_MAX_ERR) {
                            seamIssues++;
                            errors.add("Loop vector seam mismatch in " + clip.id() + "/" + tr.bone() + " (err=" + String.format(Locale.ROOT, "%.5f", err) + ")");
                        }
                    }
                }
            }
            // Verify clip actually animates bones beyond static rest pose
            if (!clip.tracks().isEmpty()) {
                ClipPlayer player = new ClipPlayer(compiled, clip);
                var p0 = compiled.evaluateDisplays(player.pose(), "full");
                boolean moved = false;
                for (int s = 1; s <= 4; s++) {
                    player.seek(clip.durationSeconds() * (s / 5.0));
                    var ps = compiled.evaluateDisplays(player.pose(), "full");
                    if (!p0.equals(ps)) { moved = true; break; }
                }
                if (!moved) warnings.add("Clip produces no visible display motion: " + clip.id());
            }
        }
        if (staticGlideBones > 0) {
            warnings.add(staticGlideBones + " bone(s) un-animated in glide clip");
        }

        // 2. Per-bone coplanar face (z-fighting) detector
        int coplanarPairs = countCoplanarPairs(compiled);
        if (coplanarPairs > 0) {
            warnings.add(coplanarPairs + " potential coplanar face pair(s) detected");
        }

        // 3. 3D OBB connectivity check in bind pose (excluding known floating ornament bones)
        int detachedFull = countDetached(compiled, "full");
        int detachedBase = countDetached(compiled, "base");
        if (detachedFull > 0) warnings.add(detachedFull + " non-ornament part(s) disconnected in FULL bind pose");
        if (detachedBase > 0) warnings.add(detachedBase + " non-ornament part(s) disconnected in BASE bind pose");

        CompiledModel.Bounds bounds = compiled.computeBindBounds();
        int score = 100;
        score -= errors.size() * 25;
        score -= Math.min(20, staticGlideBones * 3);
        score -= Math.min(20, coplanarPairs * 4);
        score -= Math.min(20, (detachedFull + detachedBase) * 5);
        if (clipCount < 3) score -= 10;
        if (farParts == baseParts && fullParts > 40) score -= 5;
        score = Math.max(0, Math.min(100, score));

        return new QualityReport(
                loaded.model().id(),
                loaded.contentHash(),
                errors.isEmpty(),
                score,
                compiled.bones().size(),
                fullParts,
                baseParts,
                farParts,
                clipCount,
                staticGlideBones,
                seamIssues,
                coplanarPairs,
                detachedFull,
                detachedBase,
                bounds,
                List.copyOf(errors),
                List.copyOf(warnings));
    }

    private record Obb(double[] c, double[][] axes, double[] half, String bone) {}

    private static List<Obb> buildObbs(CompiledModel compiled, String lod) {
        CompiledModel.Pose pose = compiled.evaluate(Map.of());
        List<ModelPart> parts = compiled.partsForLod(lod);
        List<Obb> out = new ArrayList<>(parts.size());
        for (ModelPart p : parts) {
            Mat4 wm = pose.bone(compiled.boneIndex(p.bone()))
                    .multiply(Mat4.from(new Transform(p.translation(), p.rotation(), p.scale())));
            double[] m = wm.values();
            Vec3 centerLocal = (p.type() == ModelPart.PartType.BLOCK && p.origin() == ModelPart.Origin.CORNER)
                    ? new Vec3(0.5, 0.5, 0.5) : Vec3.ZERO;
            Vec3 center = wm.transformPoint(centerLocal);
            double[][] axes = new double[3][3];
            double[] half = new double[3];
            for (int col = 0; col < 3; col++) {
                double ax = m[col], ay = m[col + 4], az = m[col + 8];
                double len = Math.hypot(ax, Math.hypot(ay, az));
                half[col] = len * 0.5;
                if (len > 1e-12) {
                    axes[col][0] = ax / len; axes[col][1] = ay / len; axes[col][2] = az / len;
                } else {
                    axes[col][col] = 1.0;
                }
            }
            out.add(new Obb(new double[]{center.x(), center.y(), center.z()}, axes, half, p.bone()));
        }
        return out;
    }

    private static boolean isFloatingBone(String boneId) {
        String lower = boneId.toLowerCase(Locale.ROOT);
        for (String hint : FLOATING_BONE_HINTS) {
            if (lower.contains(hint)) return true;
        }
        return false;
    }

    private static int countDetached(CompiledModel compiled, String lod) {
        List<Obb> all = buildObbs(compiled, lod);
        List<Obb> solid = new ArrayList<>(all.size());
        for (Obb o : all) {
            if (!isFloatingBone(o.bone())) solid.add(o);
        }
        if (solid.size() <= 1) return 0;
        boolean[] visited = new boolean[solid.size()];
        Deque<Integer> q = new ArrayDeque<>();
        visited[0] = true;
        q.add(0);
        int seen = 1;
        while (!q.isEmpty()) {
            int i = q.poll();
            Obb a = solid.get(i);
            for (int j = 0; j < solid.size(); j++) {
                if (!visited[j] && obbIntersects(a, solid.get(j), OBB_TOUCH_SLACK)) {
                    visited[j] = true;
                    q.add(j);
                    seen++;
                }
            }
        }
        return solid.size() - seen;
    }

    private static boolean obbIntersects(Obb a, Obb b, double slack) {
        double dx = b.c[0] - a.c[0], dy = b.c[1] - a.c[1], dz = b.c[2] - a.c[2];
        double raMax = Math.hypot(a.half[0], Math.hypot(a.half[1], a.half[2]));
        double rbMax = Math.hypot(b.half[0], Math.hypot(b.half[1], b.half[2]));
        double maxR = raMax + rbMax + slack;
        if (dx * dx + dy * dy + dz * dz > maxR * maxR) return false;

        for (int i = 0; i < 3; i++) {
            if (separated(a, b, dx, dy, dz, a.axes[i], slack)) return false;
            if (separated(a, b, dx, dy, dz, b.axes[i], slack)) return false;
        }
        double[] cross = new double[3];
        for (int i = 0; i < 3; i++) {
            for (int j = 0; j < 3; j++) {
                cross[0] = a.axes[i][1] * b.axes[j][2] - a.axes[i][2] * b.axes[j][1];
                cross[1] = a.axes[i][2] * b.axes[j][0] - a.axes[i][0] * b.axes[j][2];
                cross[2] = a.axes[i][0] * b.axes[j][1] - a.axes[i][1] * b.axes[j][0];
                double len = Math.hypot(cross[0], Math.hypot(cross[1], cross[2]));
                if (len > 1e-6) {
                    cross[0] /= len; cross[1] /= len; cross[2] /= len;
                    if (separated(a, b, dx, dy, dz, cross, slack)) return false;
                }
            }
        }
        return true;
    }

    private static boolean separated(Obb a, Obb b, double dx, double dy, double dz, double[] axis, double slack) {
        double dist = Math.abs(dx * axis[0] + dy * axis[1] + dz * axis[2]);
        double projA = 0.0, projB = 0.0;
        for (int k = 0; k < 3; k++) {
            projA += Math.abs(a.axes[k][0] * axis[0] + a.axes[k][1] * axis[1] + a.axes[k][2] * axis[2]) * a.half[k];
            projB += Math.abs(b.axes[k][0] * axis[0] + b.axes[k][1] * axis[1] + b.axes[k][2] * axis[2]) * b.half[k];
        }
        return dist > projA + projB + slack;
    }

    private static int countCoplanarPairs(CompiledModel compiled) {
        Map<String, List<Obb>> byBone = new HashMap<>();
        List<Obb> obbs = buildObbs(compiled, "full");
        for (Obb o : obbs) byBone.computeIfAbsent(o.bone(), k -> new ArrayList<>()).add(o);
        int pairs = 0;
        for (List<Obb> group : byBone.values()) {
            for (int i = 0; i < group.size(); i++) {
                Obb a = group.get(i);
                for (int j = i + 1; j < group.size(); j++) {
                    if (hasCoplanarFace(a, group.get(j))) pairs++;
                }
            }
        }
        return pairs;
    }

    private static boolean hasCoplanarFace(Obb a, Obb b) {
        double dx = b.c[0] - a.c[0], dy = b.c[1] - a.c[1], dz = b.c[2] - a.c[2];
        double r = Math.hypot(a.half[0], Math.hypot(a.half[1], a.half[2]))
                + Math.hypot(b.half[0], Math.hypot(b.half[1], b.half[2]));
        if (dx * dx + dy * dy + dz * dz > r * r) return false;

        for (int ax = 0; ax < 3; ax++) {
            double[] n = a.axes[ax];
            int bestB = -1;
            double bestDot = 0.0;
            for (int bx = 0; bx < 3; bx++) {
                double d = Math.abs(n[0] * b.axes[bx][0] + n[1] * b.axes[bx][1] + n[2] * b.axes[bx][2]);
                if (d > bestDot) { bestDot = d; bestB = bx; }
            }
            if (bestDot < 0.9995 || bestB < 0) continue;
            double ca = n[0] * a.c[0] + n[1] * a.c[1] + n[2] * a.c[2];
            double cb = n[0] * b.c[0] + n[1] * b.c[1] + n[2] * b.c[2];
            for (int sa : new int[]{-1, 1}) {
                for (int sb : new int[]{-1, 1}) {
                    double pa = ca + sa * a.half[ax];
                    double pb = cb + sb * b.half[bestB];
                    if (Math.abs(pa - pb) >= COPLANAR_EPS) continue;
                    boolean overlap = true;
                    for (int k = 0; k < 3; k++) {
                        if (k == ax) continue;
                        double[] t = a.axes[k];
                        double td = Math.abs(dx * t[0] + dy * t[1] + dz * t[2]);
                        double spanA = a.half[k];
                        double spanB = 0.0;
                        for (int m = 0; m < 3; m++) {
                            if (m == bestB) continue;
                            spanB += Math.abs(t[0] * b.axes[m][0] + t[1] * b.axes[m][1] + t[2] * b.axes[m][2]) * b.half[m];
                        }
                        if (td >= spanA + spanB - 0.002) { overlap = false; break; }
                    }
                    if (overlap) return true;
                }
            }
        }
        return false;
    }
}
