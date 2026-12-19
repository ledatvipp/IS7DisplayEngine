package io.ledat.is7display.paper;

import io.ledat.is7display.core.*;
import org.bukkit.*;
import org.bukkit.command.*;
import org.bukkit.entity.Player;
import org.bukkit.plugin.java.JavaPlugin;
import java.nio.file.*;
import java.util.*;

public final class LeDatHPetPlugin extends JavaPlugin implements CommandExecutor, TabCompleter {
    private final Map<String, CompiledModel> models=new HashMap<>(); private final Map<UUID,PacketDisplayRenderer.Instance> pets=new HashMap<>(); private final AssetLoader loader=new AssetLoader(); private PacketDisplayRenderer renderer;
    @Override public void onEnable(){if(!getServer().getPluginManager().isPluginEnabled("packetevents")){getLogger().severe("PacketEvents is required. Rendering disabled without it.");getServer().getPluginManager().disablePlugin(this);return;}renderer=new PacketDisplayRenderer();reloadModels();Objects.requireNonNull(getCommand("ldpet")).setExecutor(this);Objects.requireNonNull(getCommand("ldpet")).setTabCompleter(this);getServer().getScheduler().runTaskTimer(this,renderer::tick,1,2);}
    @Override public void onDisable(){if(renderer!=null)renderer.destroyAll();pets.clear();}
    private void reloadModels(){models.clear();Path dir=getDataFolder().toPath().resolve("model");try{Files.createDirectories(dir);try(var stream=Files.list(dir)){stream.filter(p->p.toString().endsWith(".ldpet")).forEach(p->{try{var loaded=LdpetArchive.read(p);models.put(loaded.model().id(),new CompiledModel(loaded.model()));}catch(Exception e){getLogger().warning("Rejected "+p.getFileName()+": "+e.getMessage());}});}}catch(Exception e){getLogger().warning("Cannot scan model directory: "+e.getMessage());}}
    @Override public boolean onCommand(CommandSender s,Command c,String l,String[] a){if(!s.hasPermission("ldpet.admin")){s.sendMessage(ChatColor.RED+"Bạn không có quyền.");return true;}if(a.length==0){s.sendMessage(ChatColor.AQUA+"/ldpet spawn <model> | reload | list | remove <uuid> | stats");return true;}switch(a[0].toLowerCase(Locale.ROOT)){case "reload"-> {reloadModels();s.sendMessage(ChatColor.GREEN+"Đã reload "+models.size()+" .ldpet.");}case "list"->{s.sendMessage(ChatColor.AQUA+"Models: "+String.join(", ",models.keySet()));}case "stats"->{s.sendMessage(ChatColor.GRAY+"Virtual instances: "+renderer.instanceCount()+" | Real render entities: 0");}case "spawn"->{if(!(s instanceof Player p)){s.sendMessage(ChatColor.RED+"Cần người chơi.");break;}if(a.length<2||models.get(a[1])==null){s.sendMessage(ChatColor.RED+"Model không tồn tại.");break;}var i=renderer.spawn(p,models.get(a[1]),p.getLocation());pets.put(i.id(),i);s.sendMessage(ChatColor.GREEN+"Spawn virtual pet "+i.id());}case "remove"->{try{var i=pets.remove(UUID.fromString(a[1]));if(i!=null){renderer.destroy(i);s.sendMessage(ChatColor.GREEN+"Đã remove.");}else s.sendMessage(ChatColor.RED+"Không tìm thấy.");}catch(Exception e){s.sendMessage(ChatColor.RED+"UUID không hợp lệ.");}}default->s.sendMessage(ChatColor.RED+"Lệnh không hợp lệ.");}return true;}
    @Override public List<String> onTabComplete(CommandSender s,Command c,String l,String[] a){if(a.length==1)return List.of("spawn","reload","list","remove","stats");if(a.length==2&&a[0].equalsIgnoreCase("spawn"))return models.keySet().stream().sorted().toList();return List.of();}
}
