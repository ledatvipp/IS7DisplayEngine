package io.ledat.is7display.core;

import io.ledat.is7display.api.*;
import java.nio.file.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class ModelQualityValidatorTest {
    @Test
    void detectsCoplanarFacesAndDetachedPartsDeterministically() throws Exception {
        var bone = new ModelAsset.BoneDefinition("root", null, Vec3.ZERO, Quaternion.IDENTITY, Vec3.ONE);
        var p0 = new ModelPart("a", "root", ModelPart.PartType.BLOCK, "minecraft:stone", null,
                new Vec3(0, 0, 0), Quaternion.IDENTITY, new Vec3(1, 1, 1), ModelPart.Origin.CENTER, "base", true);
        // Same Y top face (+0.5) overlapping in X/Z => coplanar z-fighting!
        var p1 = new ModelPart("b", "root", ModelPart.PartType.BLOCK, "minecraft:gold_block", null,
                new Vec3(0, 0.25, 0), Quaternion.IDENTITY, new Vec3(0.5, 0.5, 0.5), ModelPart.Origin.CENTER, "base", true);
        // Detached floating part 5 blocks away on non-floating bone
        var p2 = new ModelPart("c", "root", ModelPart.PartType.BLOCK, "minecraft:diamond_block", null,
                new Vec3(5, 0, 0), Quaternion.IDENTITY, new Vec3(0.4, 0.4, 0.4), ModelPart.Origin.CENTER, "base", true);

        var asset = new ModelAsset(1, "is7mc:qa_probe", "QA Probe", "block", "engine_y_up_z_forward",
                List.of(bone), List.of(p0, p1, p2), List.of());
        var report = ModelQualityValidator.validate(new LdpetArchive.Loaded(asset, Map.of(), "test-hash"));
        assertTrue(report.coplanarPairs() >= 1, "Must detect coplanar z-fighting faces");
        assertEquals(1, report.detachedFull(), "Must detect detached floating part");
        assertTrue(report.score() < 90);
        assertTrue(report.toJson().contains("\"modelId\":\"is7mc:qa_probe\""));
    }

    @Test
    void allBundledArchivesPassCanonicalQualityValidation() throws Exception {
        Path archivesDir = Path.of("..", "assets", "archives");
        if (!Files.isDirectory(archivesDir)) return;
        List<Path> archives;
        try (var s = Files.list(archivesDir)) {
            archives = s.filter(p -> p.getFileName().toString().endsWith(".ldpet")).sorted().toList();
        }
        assertTrue(archives.size() >= 25, "Expected >= 25 bundled archives");
        for (Path p : archives) {
            var report = ModelQualityValidator.validateArchive(p);
            assertTrue(report.ok(), p.getFileName() + " failed validation: " + report.errors());
            assertEquals(0, report.seamIssues(), p.getFileName() + " has loop seam issues");
        }
    }
}
