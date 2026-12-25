package io.ledat.is7display.core;

import io.ledat.is7display.api.*;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.zip.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import static org.junit.jupiter.api.Assertions.*;

class LdpetArchiveSecurityTest {
    private static final byte[] MINIMAL_PNG = new byte[]{
            (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0
    };
    private static final String VALID_MODEL = """
            {"schemaVersion":1,"id":"is7mc:sec_test","displayName":"Sec Test","units":"block",
             "basis":"engine_y_up_z_forward",
             "bones":[{"id":"root","pivot":[0,0,0],"rotation":[0,0,0,1],"scale":[1,1,1]}],
             "parts":[{"id":"p0","bone":"root","type":"block","blockState":"minecraft:stone",
                       "translation":[0,0,0],"rotation":[0,0,0,1],"scale":[0.5,0.5,0.5],
                       "origin":"center","lodGroup":"base","far":true}],
             "animations":[]}""";

    @Test
    void acceptsV2ManifestWithValidPngThumbnail(@TempDir Path dir) throws Exception {
        Path archive = dir.resolve("v2.ldpet");
        try (var zos = new ZipOutputStream(Files.newOutputStream(archive), StandardCharsets.UTF_8)) {
            put(zos, "manifest.json", "{\"formatVersion\":2,\"id\":\"is7mc:sec_test\",\"files\":{\"model\":\"model.json\"}}".getBytes(StandardCharsets.UTF_8));
            put(zos, "model.json", VALID_MODEL.getBytes(StandardCharsets.UTF_8));
            put(zos, "thumbnail.png", MINIMAL_PNG);
        }
        var loaded = LdpetArchive.read(archive);
        assertEquals("is7mc:sec_test", loaded.model().id());
        assertTrue(loaded.model().parts().getFirst().far());
        assertTrue(loaded.entries().containsKey("thumbnail.png"));
    }

    @Test
    void rejectsCaseCollidingEntries(@TempDir Path dir) throws Exception {
        Path archive = dir.resolve("case.ldpet");
        try (var zos = new ZipOutputStream(Files.newOutputStream(archive), StandardCharsets.UTF_8)) {
            put(zos, "manifest.json", "{\"formatVersion\":1,\"modelId\":\"is7mc:sec_test\",\"modelPath\":\"model.json\"}".getBytes(StandardCharsets.UTF_8));
            put(zos, "Manifest.json", "{}".getBytes(StandardCharsets.UTF_8));
            put(zos, "model.json", VALID_MODEL.getBytes(StandardCharsets.UTF_8));
        }
        assertThrows(Exception.class, () -> LdpetArchive.read(archive));
    }

    @Test
    void rejectsFakePngThumbnailAndExecutableEntries(@TempDir Path dir) throws Exception {
        Path fakePng = dir.resolve("fakepng.ldpet");
        try (var zos = new ZipOutputStream(Files.newOutputStream(fakePng), StandardCharsets.UTF_8)) {
            put(zos, "manifest.json", "{\"formatVersion\":1,\"modelId\":\"is7mc:sec_test\",\"modelPath\":\"model.json\"}".getBytes(StandardCharsets.UTF_8));
            put(zos, "model.json", VALID_MODEL.getBytes(StandardCharsets.UTF_8));
            put(zos, "thumbnail.png", "not-a-real-png".getBytes(StandardCharsets.UTF_8));
        }
        assertThrows(Exception.class, () -> LdpetArchive.read(fakePng));

        Path scriptZip = dir.resolve("script.ldpet");
        try (var zos = new ZipOutputStream(Files.newOutputStream(scriptZip), StandardCharsets.UTF_8)) {
            put(zos, "manifest.json", "{\"formatVersion\":1,\"modelId\":\"is7mc:sec_test\",\"modelPath\":\"model.json\"}".getBytes(StandardCharsets.UTF_8));
            put(zos, "model.json", VALID_MODEL.getBytes(StandardCharsets.UTF_8));
            put(zos, "payload.sh", "echo hacked".getBytes(StandardCharsets.UTF_8));
        }
        assertThrows(Exception.class, () -> LdpetArchive.read(scriptZip));
    }

    @Test
    void rejectsZeroQuaternionAndDuplicatePartIds() {
        var loader = new AssetLoader();
        String zeroQuat = VALID_MODEL.replace("[0,0,0,1]", "[0,0,0,0]");
        assertThrows(IllegalArgumentException.class, () -> loader.loadModel(zeroQuat.getBytes(StandardCharsets.UTF_8), "zero.json"));

        String dupPart = """
                {"schemaVersion":1,"id":"is7mc:dup","bones":[{"id":"root","pivot":[0,0,0]}],
                 "parts":[
                   {"id":"p0","bone":"root","type":"block","blockState":"minecraft:stone","scale":[1,1,1]},
                   {"id":"p0","bone":"root","type":"block","blockState":"minecraft:stone","scale":[1,1,1]}
                 ]}""";
        assertThrows(IllegalArgumentException.class, () -> loader.loadModel(dupPart.getBytes(StandardCharsets.UTF_8), "dup.json"));
    }

    @Test
    void rejectsZipCompressionBomb(@TempDir Path dir) throws Exception {
        Path bomb = dir.resolve("bomb.ldpet");
        byte[] zeros = new byte[2 * 1024 * 1024];
        Arrays.fill(zeros, (byte) ' ');
        try (var zos = new ZipOutputStream(Files.newOutputStream(bomb), StandardCharsets.UTF_8)) {
            zos.setLevel(Deflater.BEST_COMPRESSION);
            put(zos, "manifest.json", "{\"formatVersion\":1,\"modelId\":\"is7mc:sec_test\",\"modelPath\":\"model.json\"}".getBytes(StandardCharsets.UTF_8));
            put(zos, "model.json", VALID_MODEL.getBytes(StandardCharsets.UTF_8));
            put(zos, "animations/huge.json", zeros);
        }
        assertThrows(Exception.class, () -> LdpetArchive.read(bomb));
    }

    private static void put(ZipOutputStream zos, String name, byte[] data) throws Exception {
        zos.putNextEntry(new ZipEntry(name));
        zos.write(data);
        zos.closeEntry();
    }
}
