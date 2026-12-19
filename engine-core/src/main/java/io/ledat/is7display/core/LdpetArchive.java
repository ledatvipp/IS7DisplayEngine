package io.ledat.is7display.core;

import io.ledat.is7display.api.ModelAsset;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.zip.*;

/** Canonical bounded .ldpet ZIP archive. Entries are deterministic UTF-8 JSON. */
public final class LdpetArchive {
    public static final int FORMAT_VERSION = 1;
    private static final long MAX_ARCHIVE_BYTES = 16L * 1024 * 1024;
    private static final int MAX_ENTRIES = 128;
    private static final Set<String> ALLOWED = Set.of("manifest.json", "model.json");
    private LdpetArchive() {}
    public record Loaded(ModelAsset model, Map<String, byte[]> entries, String contentHash) {}
    public static Loaded read(Path file) throws IOException {
        if (!Files.isRegularFile(file)) throw new IOException("Missing .ldpet: " + file);
        if (Files.size(file) > MAX_ARCHIVE_BYTES) throw new IOException("Archive exceeds 16 MiB: " + file);
        Map<String, byte[]> entries = new TreeMap<>(); long total=0;
        try (ZipInputStream zin = new ZipInputStream(Files.newInputStream(file), StandardCharsets.UTF_8)) {
            ZipEntry e; int entryCount=0; while ((e=zin.getNextEntry()) != null) { if(++entryCount>MAX_ENTRIES) throw new IOException("Archive has too many entries");
                String name=e.getName(); validateEntry(name); if (entries.containsKey(name)) throw new IOException("Duplicate archive entry: "+name);
                ByteArrayOutputStream out=new ByteArrayOutputStream(); byte[] buf=new byte[8192]; int n; while((n=zin.read(buf))!=-1){total+=n;if(total>MAX_ARCHIVE_BYTES)throw new IOException("Archive expands beyond 16 MiB");out.write(buf,0,n);} entries.put(name,out.toByteArray());
            }
        }
        if (!entries.keySet().containsAll(ALLOWED)) throw new IOException("Archive requires manifest.json and model.json");
        var objectMapper = new com.fasterxml.jackson.databind.ObjectMapper();
        final com.fasterxml.jackson.databind.JsonNode manifest;
        try { manifest = objectMapper.readTree(entries.get("manifest.json")); } catch (com.fasterxml.jackson.core.JsonProcessingException ex) { throw new IOException("Malformed manifest.json", ex); }
        if (manifest.path("formatVersion").asInt(-1) != FORMAT_VERSION || !manifest.path("modelPath").asText("").equals("model.json")) throw new IOException("Unsupported or malformed manifest");
        var loader=new AssetLoader(); ModelAsset model=loader.loadModel(entries.get("model.json"), file+"!/model.json");
        if (!manifest.path("modelId").asText("").equals(model.id())) throw new IOException("manifest modelId does not match model.json");
        return new Loaded(model, Map.copyOf(entries), sha256(entries));
    }
    public static void write(Path target, ModelAsset model, Map<String, byte[]> extras) throws IOException {
        Files.createDirectories(target.toAbsolutePath().getParent()); Map<String,byte[]> entries=new TreeMap<>();
        entries.put("manifest.json", ("{\"formatVersion\":1,\"modelId\":\""+escape(model.id())+"\",\"modelPath\":\"model.json\"}\n").getBytes(StandardCharsets.UTF_8));
        entries.put("model.json", new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsBytes(model)); if(extras!=null) entries.putAll(extras);
        for(String name:entries.keySet())validateEntry(name); try(ZipOutputStream zout=new ZipOutputStream(Files.newOutputStream(target),StandardCharsets.UTF_8)){for(var entry:entries.entrySet()){ZipEntry z=new ZipEntry(entry.getKey());z.setTime(0);zout.putNextEntry(z);zout.write(entry.getValue());zout.closeEntry();}}
    }
    private static void validateEntry(String name){if(name==null||name.isBlank()||name.startsWith("/")||name.contains("\\")||name.contains("..")||name.indexOf('\0')>=0||!name.matches("[A-Za-z0-9_./-]+")||!name.endsWith(".json"))throw new IllegalArgumentException("Unsafe .ldpet entry: "+name);}
    private static String escape(String s){return s.replace("\\","\\\\").replace("\"","\\\"");}
    private static String sha256(Map<String,byte[]> entries) throws IOException {try{var md=java.security.MessageDigest.getInstance("SHA-256");for(var e:entries.entrySet()){md.update(e.getKey().getBytes(StandardCharsets.UTF_8));md.update(e.getValue());}var b=md.digest();var out=new StringBuilder();for(byte x:b)out.append(String.format("%02x",x));return out.toString();}catch(Exception e){throw new IOException(e);}}
}


