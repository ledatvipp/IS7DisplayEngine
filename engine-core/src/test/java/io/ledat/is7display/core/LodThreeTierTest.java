package io.ledat.is7display.core;

import io.ledat.is7display.api.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class LodThreeTierTest {
    @Test
    void filtersFullBaseAndFarLodsAndComputesBindBounds() {
        var bone = new ModelAsset.BoneDefinition("root", null, Vec3.ZERO, Quaternion.IDENTITY, Vec3.ONE);
        var p0 = new ModelPart("body", "root", ModelPart.PartType.BLOCK, "minecraft:stone", null,
                new Vec3(0, 0.5, 0), Quaternion.IDENTITY, new Vec3(1.0, 1.0, 1.0), ModelPart.Origin.CENTER, "base", true);
        var p1 = new ModelPart("crest", "root", ModelPart.PartType.BLOCK, "minecraft:gold_block", null,
                new Vec3(0, 1.1, 0), Quaternion.IDENTITY, new Vec3(0.4, 0.4, 0.4), ModelPart.Origin.CENTER, "base", false);
        var p2 = new ModelPart("gem", "root", ModelPart.PartType.BLOCK, "minecraft:emerald_block", null,
                new Vec3(0, 1.35, 0), Quaternion.IDENTITY, new Vec3(0.2, 0.2, 0.2), ModelPart.Origin.CENTER, "detail", false);

        var model = new CompiledModel(new ModelAsset(1, "is7mc:lod3", "LOD3", "block", "engine_y_up_z_forward",
                List.of(bone), List.of(p0, p1, p2), List.of()));

        assertEquals(3, model.partsForLod("full").size());
        assertEquals(2, model.partsForLod("base").size());
        assertEquals(1, model.partsForLod("far").size());
        assertEquals(1, model.evaluateDisplays(Map.of(), "far").size());

        var bounds = model.computeBindBounds();
        assertEquals(1.0, bounds.size().x(), 1e-6);
        assertEquals(1.45, bounds.size().y(), 1e-6);
        assertEquals(1.0, bounds.size().z(), 1e-6);
    }
}
