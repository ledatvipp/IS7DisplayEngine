package io.ledat.is7display.core;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.ledat.is7display.api.ModelAsset;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.MessageDigest;
import java.util.*;
import java.util.zip.*;

/**
 * Canonical bounded {@code .ldpet} ZIP+JSON archive reader and deterministic writer.
 * Supports manifest {@code formatVersion} 1 and 2, optional PNG thumbnails (magic-checked and size-capped),
 * and rejects path traversal, case-colliding entries, nested archives, and compression bombs.
 */
public final class LdpetArchive {
    public static final int FORMAT_VERSION = 1;
    private static final long MAX_ARCHIVE_BYTES = 16L * 1024 * 1024;
    private static final long MAX_ENTRY_BYTES = 4L * 1024 * 1024;
    private static final long MAX_PNG_BYTES = 512L * 1024;
    private static final int MAX_ENTRIES = 256;
    private static final double MAX_EXPANSION_RATIO = 120.0;
    private static final byte[] PNG_MAGIC = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};

    private LdpetArchive() {}

    public record Loaded(ModelAsset model, Map<String, byte[]> entries, String contentHash) {}

    public static Loaded read(Path file) throws IOException {
        if (!Files.isRegularFile(file)) throw new IOException("Missing .ldpet: " + file);
        long compressedSize = Files.size(file);
        if (compressedSize <= 0) throw new IOException("Empty .ldpet: " + file);
        if (compressedSize > MAX_ARCHIVE_BYTES) throw new IOException("Archive exceeds 16 MiB: " + file);
        try (InputStream in = Files.newInputStream(file)) {
            return readStream(in, file.toString(), compressedSize);
        }
    }

    public static Loaded readStream(InputStream in, String source, long compressedSizeHint) throws IOException {
        Map<String, byte[]> entries = new TreeMap<>();
        Set<String> lowerNames = new HashSet<>();
        long total = 0L;
        try (ZipInputStream zin = new ZipInputStream(in, StandardCharsets.UTF_8)) {
            ZipEntry e;
            int entryCount = 0;
            byte[] buf = new byte[8192];
            while ((e = zin.getNextEntry()) != null) {
                if (e.isDirectory()) continue;
                if (++entryCount > MAX_ENTRIES) throw new IOException("Archive exceeds max entry count: " + MAX_ENTRIES);
                String name = e.getName();
                validateEntry(name);
                String lower = name.toLowerCase(Locale.ROOT);
                if (!lowerNames.add(lower)) {
                    throw new IOException("Duplicate or case-colliding archive entry: " + name);
                }
                long cap = lower.endsWith(".png") ? MAX_PNG_BYTES : MAX_ENTRY_BYTES;
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                int n;
                while ((n = zin.read(buf)) != -1) {
                    total += n;
                    if (out.size() + n > cap) {
                        throw new IOException("Archive entry exceeds size limit: " + name);
                    }
                    if (total > MAX_ARCHIVE_BYTES) {
                        throw new IOException("Archive expands beyond 16 MiB");
                    }
                    if (compressedSizeHint > 0 && total > 1024L * 1024L && (double) total / Math.max(1L, compressedSizeHint) > MAX_EXPANSION_RATIO) {
                        throw new IOException("Archive expansion ratio exceeds bomb guard: " + source);
                    }
                    out.write(buf, 0, n);
                }
                byte[] bytes = out.toByteArray();
                if (lower.endsWith(".png")) {
                    validatePng(bytes, name);
                    // Retain validated thumbnail bytes without requiring JSON parsing
                    entries.put(name, bytes);
                } else {
                    entries.put(name, bytes);
                }
            }
        }
        if (!entries.containsKey("manifest.json")) {
            throw new IOException("Archive missing manifest.json: " + source);
        }
        ObjectMapper objectMapper = new ObjectMapper();
        JsonNode manifest;
        try {
            manifest = objectMapper.readTree(entries.get("manifest.json"));
        } catch (JsonProcessingException ex) {
            throw new IOException("Malformed manifest.json", ex);
        }
        int formatVersion = manifest.path("formatVersion").asInt(-1);
        if (formatVersion != 1 && formatVersion != 2) {
            throw new IOException("Unsupported formatVersion: " + formatVersion);
        }
        String modelPath = manifest.has("modelPath")
                ? manifest.path("modelPath").asText("")
                : manifest.path("files").path("model").asText("model.json");
        if (!"model.json".equals(modelPath) || !entries.containsKey(modelPath)) {
            throw new IOException("Unsupported or missing modelPath: " + modelPath);
        }
        String manifestId = manifest.has("modelId")
                ? manifest.path("modelId").asText("")
                : manifest.path("id").asText("");
        AssetLoader loader = new AssetLoader();
        ModelAsset model = loader.loadModel(entries.get(modelPath), source + "!/" + modelPath);
        if (!manifestId.equals(model.id())) {
            throw new IOException("manifest modelId (" + manifestId + ") does not match model.json (" + model.id() + ")");
        }
        return new Loaded(model, Map.copyOf(entries), sha256(entries));
    }

    public static void write(Path target, ModelAsset model, Map<String, byte[]> extras) throws IOException {
        Path abs = target.toAbsolutePath();
        if (abs.getParent() != null) Files.createDirectories(abs.getParent());
        Map<String, byte[]> entries = new TreeMap<>();
        entries.put("manifest.json",
                ("{\"formatVersion\":1,\"modelId\":\"" + escape(model.id()) + "\",\"modelPath\":\"model.json\"}\n")
                        .getBytes(StandardCharsets.UTF_8));
        entries.put("model.json", new ObjectMapper().writeValueAsBytes(model));
        if (extras != null) entries.putAll(extras);
        Set<String> lowerNames = new HashSet<>();
        for (String name : entries.keySet()) {
            validateEntry(name);
            if (!lowerNames.add(name.toLowerCase(Locale.ROOT))) {
                throw new IllegalArgumentException("Case-colliding entry: " + name);
            }
        }
        Path tmp = abs.resolveSibling(abs.getFileName() + ".tmp");
        try (ZipOutputStream zout = new ZipOutputStream(Files.newOutputStream(tmp), StandardCharsets.UTF_8)) {
            for (var entry : entries.entrySet()) {
                ZipEntry z = new ZipEntry(entry.getKey());
                z.setTime(0);
                zout.putNextEntry(z);
                zout.write(entry.getValue());
                zout.closeEntry();
            }
        }
        Files.move(tmp, abs, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
    }

    private static void validateEntry(String name) {
        if (name == null || name.isBlank() || name.startsWith("/") || name.contains("\\")
                || name.contains("..") || name.indexOf('\0') >= 0
                || !name.matches("[A-Za-z0-9_./-]+")) {
            throw new IllegalArgumentException("Unsafe .ldpet entry: " + name);
        }
        String lower = name.toLowerCase(Locale.ROOT);
        boolean allowedJson = lower.endsWith(".json");
        boolean allowedPng = lower.equals("thumbnail.png") || (lower.startsWith("preview/") && lower.endsWith(".png"));
        if (!allowedJson && !allowedPng) {
            throw new IllegalArgumentException("Unsupported .ldpet entry type: " + name);
        }
    }

    private static void validatePng(byte[] bytes, String name) throws IOException {
        if (bytes.length < PNG_MAGIC.length) {
            throw new IOException("Invalid PNG header in " + name);
        }
        for (int i = 0; i < PNG_MAGIC.length; i++) {
            if (bytes[i] != PNG_MAGIC[i]) {
                throw new IOException("Invalid PNG header in " + name);
            }
        }
    }

    private static String escape(String s) {
        return s.replace("\\", "\\\\").replace("\"", "\\\"");
    }

    private static String sha256(Map<String, byte[]> entries) throws IOException {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            for (var e : entries.entrySet()) {
                md.update(e.getKey().getBytes(StandardCharsets.UTF_8));
                md.update((byte) 0);
                md.update(e.getValue());
            }
            byte[] b = md.digest();
            StringBuilder out = new StringBuilder(64);
            for (byte x : b) out.append(String.format("%02x", x));
            return out.toString();
        } catch (Exception e) {
            throw new IOException(e);
        }
    }
}
