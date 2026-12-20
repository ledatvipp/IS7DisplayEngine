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
    // 1.21.11: eight Entity slots, then three interpolation fields before translation.
    private static final int DISPLAY_TRANSLATION = 11, DISPLAY_SCALE = 12,
        DISPLAY_LEFT_ROTATION = 13, DISPLAY_RIGHT_ROTATION = 14, DISPLAY_VIEW_RANGE = 17,
        DISPLAY_CONTENT = 23, ITEM_DISPLAY_CONTEXT = 24;
    private final Map<UUID, Instance> instances = new HashMap<>();
    private int nextId = 2_000_000;
    public Instance spawn(Player viewer, CompiledModel model, org.bukkit.Location root) {
        Instance instance = new Instance(UUID.randomUUID(), viewer.getUniqueId(), model, root.clone());
        instances.put(instance.id(), instance); sendBaseline(instance); return instance;
    }
    public void tick() {
        // Static bind poses need one baseline. Never resend unchanged metadata.
        instances.values().removeIf(i -> {
            var viewer = i.viewer();
            return viewer == null || !viewer.isOnline();
        });
    }
    public void destroy(Instance instance) { if(instance==null)return; send(instance.viewer(),new WrapperPlayServerDestroyEntities(instance.entityIds().stream().mapToInt(Integer::intValue).toArray())); instances.remove(instance.id()); }
    public void destroyAll() { new ArrayList<>(instances.values()).forEach(this::destroy); }
    public int instanceCount(){return instances.size();}
    private void sendBaseline(Instance instance) {
        var viewer = instance.viewer();
        var root = instance.root();
        var transforms = instance.model().bindDisplays();
        int index = 0;
        for (var part : instance.model().parts()) {
            int id = nextId++;
            instance.entityIds().add(id);
            var type = part.type() == ModelPart.PartType.ITEM ? EntityTypes.ITEM_DISPLAY : EntityTypes.BLOCK_DISPLAY;
            var packet = new WrapperPlayServerSpawnEntity(id, UUID.randomUUID(), type,
                new Location(root.getX(), root.getY(), root.getZ(), 0, 0), 0, 0, new Vector3d(0, 0, 0));
            send(viewer, packet);
            sendMetadata(viewer, id, part, transforms.get(index++));
        }
    }

    private static Vector3f vector(Vec3 value) {
        return new Vector3f((float)value.x(), (float)value.y(), (float)value.z());
    }

    private void sendMetadata(Player player, int id, ModelPart part, Transform transform) {
        var q = transform.rotation();
        var rotation = new Quaternion4f((float)q.x(), (float)q.y(), (float)q.z(), (float)q.w());
        List<EntityData<?>> data = new ArrayList<>();
        data.add(new EntityData<>(DISPLAY_TRANSLATION, EntityDataTypes.VECTOR3F, vector(transform.translation())));
        data.add(new EntityData<>(DISPLAY_SCALE, EntityDataTypes.VECTOR3F, vector(transform.scale())));
        data.add(new EntityData<>(DISPLAY_LEFT_ROTATION, EntityDataTypes.QUATERNION, rotation));
        data.add(new EntityData<>(DISPLAY_RIGHT_ROTATION, EntityDataTypes.QUATERNION, new Quaternion4f(0,0,0,1)));
        data.add(new EntityData<>(DISPLAY_VIEW_RANGE, EntityDataTypes.FLOAT, 48f));
        if (part.type() == ModelPart.PartType.BLOCK) {
            var state = WrappedBlockState.getByString(part.blockState() == null ? "minecraft:stone" : part.blockState());
            data.add(new EntityData<>(DISPLAY_CONTENT, EntityDataTypes.BLOCK_STATE, state.getGlobalId()));
        } else if (part.type() == ModelPart.PartType.ITEM) {
            var material = ItemTypes.getByName(part.itemMaterial() == null ? "minecraft:amethyst_shard" : part.itemMaterial());
            if (material != null) {
                data.add(new EntityData<>(DISPLAY_CONTENT, EntityDataTypes.ITEMSTACK, ItemStack.builder().type(material).amount(1).build()));
                data.add(new EntityData<>(ITEM_DISPLAY_CONTEXT, EntityDataTypes.BYTE, (byte)0));
            }
        }
        send(player, new WrapperPlayServerEntityMetadata(id, data));
    }
    private void send(Player player,Object packet){PacketEvents.getAPI().getPlayerManager().sendPacket(player,packet);}
    public record Instance(UUID id,UUID viewerId,CompiledModel model,org.bukkit.Location root,List<Integer> entityIds){Instance(UUID id,UUID viewerId,CompiledModel model,org.bukkit.Location root){this(id,viewerId,model,root,new ArrayList<>());}Player viewer(){return org.bukkit.Bukkit.getPlayer(viewerId);}}
}




