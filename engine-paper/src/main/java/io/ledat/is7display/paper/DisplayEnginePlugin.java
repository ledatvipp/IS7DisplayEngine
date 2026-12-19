package io.ledat.is7display.paper;

import io.ledat.is7display.api.*;
import io.ledat.is7display.core.*;
import org.bukkit.*;
import org.bukkit.command.*;
import org.bukkit.entity.*;
import org.bukkit.inventory.ItemStack;
import org.bukkit.plugin.java.JavaPlugin;
import org.bukkit.util.Transformation;
import org.joml.*;
import java.io.*;
import java.nio.file.*;
import java.util.*;

public final class DisplayEnginePlugin extends JavaPlugin implements CommandExecutor, TabCompleter {
    private final Map<UUID, RenderedModel> instances = new LinkedHashMap<>();
    private final Map<String, CompiledModel> models = new HashMap<>();
    private final Map<String, AnimationClip> animations = new HashMap<>();
    private final AssetLoader loader = new AssetLoader();
    private DisplayRenderer renderer;

    @Override public void onEnable() {
        saveResource("models/articulated_arm.json", false);
        saveResource("models/emberfox.json", false);
        saveResource("animations/arm_idle.json", false);
        saveResource("animations/emberfox_idle.json", false);
        saveResource("animations/emberfox_walk.json", false);
        renderer = new DisplayRenderer(this);
        reloadModels();
        Objects.requireNonNull(getCommand("is7display")).setExecutor(this);
        Objects.requireNonNull(getCommand("is7display")).setTabCompleter(this);
        getServer().getScheduler().runTaskTimer(this, () -> instances.values().forEach(RenderedModel::update), 1L, 1L);
        getLogger().info("IS7DisplayEngine enabled with " + models.size() + " model(s)");
    }
    @Override public void onDisable() { instances.values().forEach(RenderedModel::destroy); instances.clear(); }
    private void reloadModels() { models.clear(); animations.clear(); Path dir=getDataFolder().toPath().resolve("models"); try(var stream=Files.list(dir)){stream.filter(p->p.toString().endsWith(".json")).forEach(p->{try{var asset=loader.loadModel(p);models.put(asset.id(),new CompiledModel(asset));}catch(Exception e){getLogger().warning("Model rejected "+p+": "+e.getMessage());}});}catch(IOException e){getLogger().warning("Cannot scan models: "+e.getMessage());} Path animDir=getDataFolder().toPath().resolve("animations"); try(var stream=Files.list(animDir)){stream.filter(p->p.toString().endsWith(".json")).forEach(p->{try{var clip=loader.loadAnimation(p);animations.put(clip.id(),clip);}catch(Exception e){getLogger().warning("Animation rejected "+p+": "+e.getMessage());}});}catch(IOException e){getLogger().warning("Cannot scan animations: "+e.getMessage());} }
    @Override public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        if (!sender.hasPermission("is7display.admin")) { sender.sendMessage(ChatColor.RED+"Bạn không có quyền."); return true; }
        if(args.length==0||args[0].equalsIgnoreCase("help")){sender.sendMessage(ChatColor.AQUA+"/is7display spawn <model> | remove <uuid> | list | reload");return true;}
        switch(args[0].toLowerCase(Locale.ROOT)) {
            case "reload" -> { reloadModels(); sender.sendMessage(ChatColor.GREEN+"Đã reload "+models.size()+" model."); }
            case "list" -> { sender.sendMessage(ChatColor.AQUA+"Models: "+String.join(", ",models.keySet())); sender.sendMessage(ChatColor.GRAY+"Instances: "+instances.size()); }
            case "remove" -> { if(args.length<2){sender.sendMessage(ChatColor.RED+"Thiếu UUID.");break;}try{UUID id=UUID.fromString(args[1]);RenderedModel m=instances.remove(id);if(m==null)sender.sendMessage(ChatColor.RED+"Không tìm thấy instance.");else{m.destroy();sender.sendMessage(ChatColor.GREEN+"Đã xóa instance "+id);}}catch(IllegalArgumentException e){sender.sendMessage(ChatColor.RED+"UUID không hợp lệ.");} }
            case "spawn" -> { if(!(sender instanceof Player p)){sender.sendMessage(ChatColor.RED+"Lệnh này cần người chơi.");break;}if(args.length<2){sender.sendMessage(ChatColor.RED+"Thiếu model id.");break;}CompiledModel m=models.get(args[1]);if(m==null){sender.sendMessage(ChatColor.RED+"Model không tồn tại. Dùng /is7display list");break;}AnimationClip clip=m.asset().animations().stream().map(animations::get).filter(Objects::nonNull).findFirst().orElse(null); RenderedModel r=renderer.spawn(m,p.getLocation(),clip);instances.put(r.id,r);sender.sendMessage(ChatColor.GREEN+"Đã spawn "+m.asset().id()+" "+r.id); }
            default -> sender.sendMessage(ChatColor.RED+"Lệnh không hợp lệ. Dùng /is7display help");
        } return true;
    }
    @Override public List<String> onTabComplete(CommandSender s, Command c, String a, String[] args){if(args.length==1)return List.of("spawn","remove","list","reload","help").stream().filter(x->x.startsWith(args[0].toLowerCase())).toList();if(args.length==2&&args[0].equalsIgnoreCase("spawn"))return models.keySet().stream().sorted().toList();return List.of();}

    private static final class RenderedModel {
        private final UUID id=UUID.randomUUID(); private final CompiledModel model; private final Location root; private final List<Display> displays; private final Map<String,Display> byPart; private final ClipPlayer clip; private int ticks;
        RenderedModel(CompiledModel model,Location root,List<Display> displays,Map<String,Display> byPart,AnimationClip animation){this.model=model;this.root=root.clone();this.displays=displays;this.byPart=byPart;this.clip=animation==null?null:new ClipPlayer(model,animation);update();}
        void update(){ if(root.getWorld()==null)return; if(clip!=null && ticks>0) clip.advance(0.05); var pose=model.evaluate(clip==null?Map.of():clip.pose()); for(var p:model.parts()){Display d=byPart.get(p.id());var bone=pose.bone(model.boneIndex(p.bone()));Vec3 origin=p.origin()==io.ledat.is7display.api.ModelPart.Origin.CENTER?new Vec3(-0.5,-0.5,-0.5):Vec3.ZERO;Mat4 part=bone.multiply(Mat4.from(new Transform(p.translation(),p.rotation(),p.scale()))).multiply(Mat4.translation(origin));double[] a=part.values();Vector3f translation=new Vector3f((float)(root.getX()+a[3]),(float)(root.getY()+a[7]),(float)(root.getZ()+a[11]));Vector3f scale=new Vector3f((float)java.lang.Math.sqrt(a[0]*a[0]+a[4]*a[4]+a[8]*a[8]),(float)java.lang.Math.sqrt(a[1]*a[1]+a[5]*a[5]+a[9]*a[9]),(float)java.lang.Math.sqrt(a[2]*a[2]+a[6]*a[6]+a[10]*a[10]));double r00=a[0]/scale.x,r01=a[1]/scale.y,r02=a[2]/scale.z,r10=a[4]/scale.x,r11=a[5]/scale.y,r12=a[6]/scale.z,r20=a[8]/scale.x,r21=a[9]/scale.y,r22=a[10]/scale.z;double trace=r00+r11+r22;Quaternionf rot;if(trace>0){double q=0.5/java.lang.Math.sqrt(trace+1);rot=new Quaternionf((float)((r21-r12)*q),(float)((r02-r20)*q),(float)((r10-r01)*q),(float)(0.25/q));}else if(r00>r11&&r00>r22){double q=2*java.lang.Math.sqrt(1+r00-r11-r22);rot=new Quaternionf((float)(0.25*q),(float)((r01+r10)/q),(float)((r02+r20)/q),(float)((r21-r12)/q));}else if(r11>r22){double q=2*java.lang.Math.sqrt(1+r11-r00-r22);rot=new Quaternionf((float)((r01+r10)/q),(float)(0.25*q),(float)((r12+r21)/q),(float)((r02-r20)/q));}else{double q=2*java.lang.Math.sqrt(1+r22-r00-r11);rot=new Quaternionf((float)((r02+r20)/q),(float)((r12+r21)/q),(float)(0.25*q),(float)((r10-r01)/q));}d.teleport(new Location(root.getWorld(),translation.x,translation.y,translation.z));d.setTransformation(new Transformation(new Vector3f(),rot,scale,new Quaternionf()));d.setInterpolationDuration(2);d.setPersistent(false);}ticks++;}
        void destroy(){displays.forEach(Entity::remove);}
    }
    private static final class DisplayRenderer {
        private final JavaPlugin plugin; DisplayRenderer(JavaPlugin p){plugin=p;}
        RenderedModel spawn(CompiledModel model,Location root,AnimationClip clip){List<Display> ds=new ArrayList<>();Map<String,Display> by=new HashMap<>();for(var p:model.parts()){Display d;if(p.type()==ModelPart.PartType.ITEM){ItemDisplay i=(ItemDisplay)root.getWorld().spawnEntity(root,EntityType.ITEM_DISPLAY);String mat=p.itemMaterial()==null?"minecraft:amethyst_shard":p.itemMaterial();Material material=Material.matchMaterial(mat.replace("minecraft:",""));i.setItemStack(new ItemStack(material==null?Material.AMETHYST_SHARD:material));d=i;}else{BlockDisplay b=(BlockDisplay)root.getWorld().spawnEntity(root,EntityType.BLOCK_DISPLAY);Material material=Material.matchMaterial((p.blockState()==null?"STONE":p.blockState()).replace("minecraft:","").split("\\[")[0]);b.setBlock((material==null?Material.STONE:material).createBlockData());d=b;}d.setPersistent(false);d.setViewRange(48);ds.add(d);by.put(p.id(),d);}return new RenderedModel(model,root,ds,by,clip);}
    }
}





