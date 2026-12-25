package io.ledat.is7display.tools;

import io.ledat.is7display.api.AnimationClip;
import io.ledat.is7display.core.*;
import java.nio.file.*;
import java.util.*;

/**
 * Canonical headless CLI for {@code .ldpet} archive validation, quality auditing, inspection, and packing.
 */
public final class DisplayCli {
    public static void main(String[] args) throws Exception {
        if (args.length < 2) {
            usage();
            System.exit(2);
        }
        boolean jsonOut = false;
        boolean strict = false;
        List<String> positional = new ArrayList<>();
        for (int i = 1; i < args.length; i++) {
            if ("--json".equals(args[i])) jsonOut = true;
            else if ("--strict".equals(args[i])) strict = true;
            else positional.add(args[i]);
        }
        if (positional.isEmpty()) {
            usage();
            System.exit(2);
        }

        switch (args[0].toLowerCase(Locale.ROOT)) {
            case "validate" -> {
                Path target = Path.of(positional.get(0));
                List<Path> files = Files.isDirectory(target)
                        ? listLdpet(target)
                        : List.of(target);
                if (files.isEmpty()) {
                    System.err.println("No .ldpet files found in " + target);
                    System.exit(1);
                }
                int failed = 0;
                List<String> jsonReports = new ArrayList<>();
                for (Path f : files) {
                    LdpetArchive.Loaded loaded = load(f);
                    ModelQualityValidator.QualityReport report = ModelQualityValidator.validate(loaded);
                    boolean pass = report.ok() && (!strict || (report.coplanarPairs() == 0 && report.detachedFull() == 0 && report.detachedBase() == 0));
                    if (!pass) failed++;
                    if (jsonOut) {
                        jsonReports.add(report.toJson());
                    } else {
                        System.out.printf(Locale.ROOT,
                                "%s %s score=%d bones=%d parts=%d/%d/%d clips=%d static=%d seam=%d coplanar=%d detached=%d/%d hash=%s%n",
                                pass ? "PASS" : "FAIL",
                                report.modelId(), report.score(), report.bones(),
                                report.fullParts(), report.baseParts(), report.farParts(),
                                report.clipCount(), report.staticGlideBones(), report.seamIssues(),
                                report.coplanarPairs(), report.detachedFull(), report.detachedBase(),
                                report.contentHash());
                        for (String e : report.errors()) System.err.println("  ERROR: " + e);
                    }
                }
                if (jsonOut) {
                    System.out.println(files.size() == 1 ? jsonReports.get(0) : "[" + String.join(",", jsonReports) + "]");
                }
                if (failed > 0) System.exit(1);
            }
            case "pack" -> {
                if (positional.size() < 2) {
                    usage();
                    System.exit(2);
                }
                var loader = new AssetLoader();
                Path modelPath = Path.of(positional.get(0));
                Path outPath = Path.of(positional.get(1));
                var model = loader.loadModel(modelPath);
                Map<String, byte[]> extras = new TreeMap<>();
                for (int i = 2; i < positional.size(); i++) {
                    Path extra = Path.of(positional.get(i));
                    if (Files.isDirectory(extra)) {
                        try (var s = Files.list(extra)) {
                            for (Path p : s.filter(x -> x.toString().endsWith(".json")).sorted().toList()) {
                                byte[] raw = Files.readAllBytes(p);
                                AnimationClip clip = loader.loadAnimation(raw, p.toString());
                                extras.put("animations/" + p.getFileName(), raw);
                                Objects.requireNonNull(clip);
                            }
                        }
                    } else if (Files.isRegularFile(extra)) {
                        byte[] raw = Files.readAllBytes(extra);
                        loader.loadAnimation(raw, extra.toString());
                        extras.put("animations/" + extra.getFileName(), raw);
                    }
                }
                LdpetArchive.write(outPath, model, extras);
                System.out.printf("WROTE %s (clips=%d)%n", outPath, extras.size());
            }
            case "inspect" -> {
                Path target = Path.of(positional.get(0));
                var loaded = LdpetArchive.read(target);
                var report = ModelQualityValidator.validate(loaded);
                if (jsonOut) {
                    System.out.println(report.toJson());
                } else {
                    System.out.printf(Locale.ROOT,
                            "PASS %s score=%d entries=%s parts=%d/%d/%d size=[%.3f,%.3f,%.3f] hash=%s%n",
                            loaded.model().id(), report.score(), loaded.entries().keySet(),
                            report.fullParts(), report.baseParts(), report.farParts(),
                            report.bindBounds().size().x(), report.bindBounds().size().y(), report.bindBounds().size().z(),
                            loaded.contentHash());
                }
            }
            default -> {
                usage();
                System.exit(2);
            }
        }
    }

    private static List<Path> listLdpet(Path dir) throws Exception {
        try (var s = Files.list(dir)) {
            return s.filter(p -> p.getFileName().toString().endsWith(".ldpet")).sorted().toList();
        }
    }

    private static LdpetArchive.Loaded load(Path p) throws Exception {
        return p.toString().endsWith(".ldpet")
                ? LdpetArchive.read(p)
                : new LdpetArchive.Loaded(new AssetLoader().loadModel(p), Map.of(), "source-json");
    }

    private static void usage() {
        System.err.println("Usage:");
        System.err.println("  validate <model.json|asset.ldpet|dir> [--json] [--strict]");
        System.err.println("  pack <model.json> <asset.ldpet> [animDirOrJson...]");
        System.err.println("  inspect <asset.ldpet> [--json]");
    }
}
