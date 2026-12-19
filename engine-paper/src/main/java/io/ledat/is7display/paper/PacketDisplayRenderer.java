package io.ledat.is7display.paper;

import com.github.retrooper.packetevents.PacketEvents;
import com.github.retrooper.packetevents.protocol.entity.data.*;
import com.github.retrooper.packetevents.protocol.entity.type.EntityTypes;
import com.github.retrooper.packetevents.protocol.world.Location;
import com.github.retrooper.packetevents.protocol.world.states.WrappedBlockState;
import com.github.retrooper.packetevents.protocol.item.ItemStack;
import com.github.retrooper.packetevents.protocol.item.type.ItemTypes;
import com.github.retrooper.packetevents.util.*;
import com.github.retrooper.packetevents.wrapper.play.server.*;
import io.ledat.is7display.api.*;
import io.ledat.is7display.core.*;
import org.bukkit.entity.Player;
import java.util.*;

/** Packet-only virtual Display renderer. It never calls World.spawnEntity or creates a Bukkit entity. */
public final class PacketDisplayRenderer {
    private static final int DISPLAY_TRANSLATION = 10, DISPLAY_SCALE = 11, DISPLAY_LEFT_ROTATION = 12, DISPLAY_RIGHT_ROTATION = 13, DISPLAY_VIEW_RANGE = 16, DISPLAY_CONTENT = 22, ITEM_DISPLAY_CONTEXT = 23;
    private final Map<UUID, Instance> instances = new HashMap<>();
    private int nextId = 2_000_000;
    public Instance spawn(Player viewer, CompiledModel model, org.bukkit.Location root) {
        Instance instance = new Instance(UUID.randomUUID(), viewer.getUniqueId(), model, root.clone());
        instances.put(instance.id(), instance); sendBaseline(instance); return instance;
    }
    public void tick() { instances.values().removeIf(i -> { if(i.viewer()==null || !i.viewer().isOnline()){destroy(i);return true;} update(i); return false; }); }
    public void destroy(Instance instance) { if(instance==null)return; send(instance.viewer(),new WrapperPlayServerDestroyEntities(instance.entityIds().stream().mapToInt(Integer::intValue).toArray())); instances.remove(instance.id()); }
    public void destroyAll() { new ArrayList<>(instances.values()).forEach(this::destroy); }
    public int instanceCount(){return instances.size();}
    private void sendBaseline(Instance i){var pose=i.model().evaluate(Map.of()); for(var part:i.model().parts()){int id=nextId++;i.entityIds().add(id);var p=pose.bone(i.model().boneIndex(part.bone())).multiply(Mat4.from(new Transform(part.translation(),part.rotation(),part.scale())));double[] a=p.values();var packet=new WrapperPlayServerSpawnEntity(id,UUID.randomUUID(),part.type()==ModelPart.PartType.ITEM?EntityTypes.ITEM_DISPLAY:EntityTypes.BLOCK_DISPLAY,new Location(i.root().getX(),i.root().getY(),i.root().getZ(),0,0),0,0,new Vector3d(0,0,0));send(i.viewer(),packet);sendMetadata(i.viewer(),id,part,a);}}
    private void update(Instance i){var pose=i.model().evaluate(Map.of());int n=0;for(var part:i.model().parts()){if(n>=i.entityIds().size())break;var p=pose.bone(i.model().boneIndex(part.bone())).multiply(Mat4.from(new Transform(part.translation(),part.rotation(),part.scale())));sendMetadata(i.viewer(),i.entityIds().get(n++),part,p.values());}}
    private void sendMetadata(Player player,int id,ModelPart part,double[] a){Vector3f translation=new Vector3f((float)a[3],(float)a[7],(float)a[11]);Vector3f scale=new Vector3f((float)Math.sqrt(a[0]*a[0]+a[4]*a[4]+a[8]*a[8]),(float)Math.sqrt(a[1]*a[1]+a[5]*a[5]+a[9]*a[9]),(float)Math.sqrt(a[2]*a[2]+a[6]*a[6]+a[10]*a[10]));List<EntityData<?>> data=new ArrayList<>();data.add(new EntityData<>(DISPLAY_TRANSLATION,EntityDataTypes.VECTOR3F,translation));data.add(new EntityData<>(DISPLAY_SCALE,EntityDataTypes.VECTOR3F,scale));data.add(new EntityData<>(DISPLAY_LEFT_ROTATION,EntityDataTypes.QUATERNION,new Quaternion4f(0,0,0,1)));data.add(new EntityData<>(DISPLAY_RIGHT_ROTATION,EntityDataTypes.QUATERNION,new Quaternion4f(0,0,0,1)));data.add(new EntityData<>(DISPLAY_VIEW_RANGE,EntityDataTypes.FLOAT,48f));if(part.type()==ModelPart.PartType.BLOCK){WrappedBlockState state=WrappedBlockState.getByString(part.blockState()==null?"minecraft:stone":part.blockState());data.add(new EntityData<>(DISPLAY_CONTENT,EntityDataTypes.BLOCK_STATE,state.getGlobalId()));}else if(part.type()==ModelPart.PartType.ITEM){var itemType=ItemTypes.getByName(part.itemMaterial()==null?"minecraft:amethyst_shard":part.itemMaterial());if(itemType!=null){data.add(new EntityData<>(DISPLAY_CONTENT,EntityDataTypes.ITEMSTACK,ItemStack.builder().type(itemType).amount(1).build()));data.add(new EntityData<>(ITEM_DISPLAY_CONTEXT,EntityDataTypes.BYTE,(byte)0));}}send(player,new WrapperPlayServerEntityMetadata(id,data));}
    private void send(Player player,Object packet){PacketEvents.getAPI().getPlayerManager().sendPacket(player,packet);}
    public record Instance(UUID id,UUID viewerId,CompiledModel model,org.bukkit.Location root,List<Integer> entityIds){Instance(UUID id,UUID viewerId,CompiledModel model,org.bukkit.Location root){this(id,viewerId,model,root,new ArrayList<>());}Player viewer(){return org.bukkit.Bukkit.getPlayer(viewerId);}}
}




