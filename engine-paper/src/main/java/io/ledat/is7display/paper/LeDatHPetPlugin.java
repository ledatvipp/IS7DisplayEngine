package io.ledat.is7display.paper;

import io.ledat.is7display.api.AnimationClip;
import io.ledat.is7display.core.*;
import java.nio.file.*;
import java.util.*;
import org.bukkit.*;
import org.bukkit.command.*;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerChangedWorldEvent;
import org.bukkit.event.player.PlayerQuitEvent;
import org.bukkit.plugin.java.JavaPlugin;

public final class LeDatHPetPlugin extends JavaPlugin implements CommandExecutor, TabCompleter, Listener {
    private record LoadedBundle(CompiledModel model, Map<String, AnimationClip> clips) {}

    private final Map<String, LoadedBundle> models = new HashMap<>();
    private final AssetLoader loader = new AssetLoader();
    private PacketDisplayRenderer renderer;

    @Override
    public void onEnable() {
        if (!getServer().getPluginManager().isPluginEnabled("packetevents")) {
            getLogger().severe("PacketEvents is required. Rendering disabled without it.");
            getServer().getPluginManager().disablePlugin(this);
            return;
        }
        renderer = new PacketDisplayRenderer();
        reloadModels();
        getServer().getPluginManager().registerEvents(this, this);
        Objects.requireNonNull(getCommand("ldpet")).setExecutor(this);
        Objects.requireNonNull(getCommand("ldpet")).setTabCompleter(this);
        getServer().getScheduler().runTaskTimer(this, renderer::tick, 1, 2);
    }

    @EventHandler
    public void onPlayerQuit(PlayerQuitEvent event) {
        if (renderer != null) renderer.destroyForViewer(event.getPlayer().getUniqueId());
    }

    @EventHandler
    public void onPlayerChangedWorld(PlayerChangedWorldEvent event) {
        if (renderer != null) renderer.destroyForViewer(event.getPlayer().getUniqueId());
    }

    @Override
    public void onDisable() {
        if (renderer != null) renderer.destroyAll();
    }

    private void reloadModels() {
        models.clear();
        Path dir = getDataFolder().toPath().resolve("model");
        try {
            Files.createDirectories(dir);
            try (var stream = Files.list(dir)) {
                stream.filter(p -> p.toString().endsWith(".ldpet")).forEach(p -> {
                    try {
                        var loaded = LdpetArchive.read(p);
                        Map<String, AnimationClip> clips = new LinkedHashMap<>();
                        for (var entry : loaded.entries().entrySet()) {
                            if (!entry.getKey().startsWith("animations/")) continue;
                            AnimationClip clip = loader.loadAnimation(entry.getValue(), p.getFileName() + "!" + entry.getKey());
                            clips.put(clip.id(), clip);
                        }
                        models.put(loaded.model().id(), new LoadedBundle(new CompiledModel(loaded.model()), Map.copyOf(clips)));
                    } catch (Exception e) {
                        getLogger().warning("Rejected " + p.getFileName() + ": " + e.getMessage());
                    }
                });
            }
        } catch (Exception e) {
            getLogger().warning("Cannot scan model directory: " + e.getMessage());
        }
    }

    @Override
    public boolean onCommand(CommandSender s, Command c, String l, String[] a) {
        if (!s.hasPermission("ldpet.admin")) {
            s.sendMessage(ChatColor.RED + "Bạn không có quyền.");
            return true;
        }
        if (a.length == 0) {
            s.sendMessage(ChatColor.AQUA + "/ldpet spawn <model> | clip <uuid> <name> | reload | list | remove <uuid> | stats");
            return true;
        }
        switch (a[0].toLowerCase(Locale.ROOT)) {
            case "reload" -> {
                reloadModels();
                s.sendMessage(ChatColor.GREEN + "Đã reload " + models.size() + " .ldpet.");
            }
            case "list" -> s.sendMessage(ChatColor.AQUA + "Models: " + String.join(", ", models.keySet()));
            case "stats" -> s.sendMessage(ChatColor.GRAY + "Virtual instances: " + renderer.instanceCount() + " | Virtual displays: " + renderer.displayCount());
            case "spawn" -> {
                Player p = s instanceof Player sender ? sender : a.length == 4 ? Bukkit.getPlayerExact(a[3]) : null;
                if (p == null) {
                    s.sendMessage(ChatColor.RED + "Cần người chơi.");
                    break;
                }
                LoadedBundle bundle = a.length >= 2 ? models.get(a[1]) : null;
                if (bundle == null) {
                    s.sendMessage(ChatColor.RED + "Model không tồn tại.");
                    break;
                }
                String lod = a.length >= 3 ? a[2] : "full";
                if (!Set.of("far", "base", "full").contains(lod) || bundle.model().partsForLod(lod).isEmpty()) {
                    s.sendMessage(ChatColor.RED + "LOD không hợp lệ.");
                    break;
                }
                var i = renderer.spawn(p, bundle.model(), bundle.clips(), p.getLocation(), lod);
                s.sendMessage(ChatColor.GREEN + "Spawn virtual pet " + i.id() + " (" + bundle.clips().size() + " clips, lod=" + lod + ")");
            }
            case "clip" -> {
                if (a.length < 3) {
                    s.sendMessage(ChatColor.RED + "Dùng: /ldpet clip <uuid> <clip>");
                    break;
                }
                try {
                    UUID id = UUID.fromString(a[1]);
                    if (renderer.setClip(id, a[2])) s.sendMessage(ChatColor.GREEN + "Đã chuyển clip -> " + a[2]);
                    else s.sendMessage(ChatColor.RED + "Không tìm thấy instance hoặc clip.");
                } catch (Exception e) {
                    s.sendMessage(ChatColor.RED + "UUID không hợp lệ.");
                }
            }
            case "remove" -> {
                try {
                    var i = renderer.get(UUID.fromString(a[1]));
                    if (i != null) {
                        renderer.destroy(i);
                        s.sendMessage(ChatColor.GREEN + "Đã remove.");
                    } else s.sendMessage(ChatColor.RED + "Không tìm thấy.");
                } catch (Exception e) {
                    s.sendMessage(ChatColor.RED + "UUID không hợp lệ.");
                }
            }
            default -> s.sendMessage(ChatColor.RED + "Lệnh không hợp lệ.");
        }
        return true;
    }

    @Override
    public List<String> onTabComplete(CommandSender s, Command c, String l, String[] a) {
        if (a.length == 1) return List.of("spawn", "clip", "reload", "list", "remove", "stats");
        if (a.length == 2 && a[0].equalsIgnoreCase("spawn")) return models.keySet().stream().sorted().toList();
        if (a.length == 3 && a[0].equalsIgnoreCase("spawn")) return List.of("full", "base", "far");
        if (a.length == 2 && (a[0].equalsIgnoreCase("remove") || a[0].equalsIgnoreCase("clip"))) {
            return renderer.ids().stream().map(UUID::toString).toList();
        }
        if (a.length == 3 && a[0].equalsIgnoreCase("clip")) return List.of("idle", "glide", "roar");
        return List.of();
    }
}
