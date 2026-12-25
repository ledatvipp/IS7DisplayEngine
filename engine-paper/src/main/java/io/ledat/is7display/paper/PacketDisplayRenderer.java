package io.ledat.is7display.paper;

import com.github.retrooper.packetevents.PacketEvents;
import com.github.retrooper.packetevents.protocol.entity.data.*;
import com.github.retrooper.packetevents.protocol.entity.type.EntityTypes;
import com.github.retrooper.packetevents.protocol.item.ItemStack;
import com.github.retrooper.packetevents.protocol.item.type.ItemTypes;
import com.github.retrooper.packetevents.protocol.world.Location;
import com.github.retrooper.packetevents.protocol.world.states.WrappedBlockState;
import com.github.retrooper.packetevents.protocol.world.states.type.StateTypes;
import com.github.retrooper.packetevents.util.*;
import com.github.retrooper.packetevents.wrapper.PacketWrapper;
import com.github.retrooper.packetevents.wrapper.play.server.*;
import io.ledat.is7display.api.*;
import io.ledat.is7display.core.*;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;
import org.bukkit.entity.Player;

/**
 * Packet-only virtual Display renderer supporting 3-tier LOD ({@code full}/{@code base}/{@code far}),
 * atomic {@link WrapperPlayServerBundle} framing, smooth clip crossfading, quaternion hemisphere
 * continuity, dirty epsilon culling, and shader-safe full-bright emissive blocks.
 * Never calls {@code World.spawnEntity}.
 */
public final class PacketDisplayRenderer {
    // 1.21.11 metadata slots
    private static final int INTERPOLATION_DELAY = 8;
    private static final int INTERPOLATION_DURATION = 9;
    private static final int DISPLAY_TRANSLATION = 11;
    private static final int DISPLAY_SCALE = 12;
    private static final int DISPLAY_LEFT_ROTATION = 13;
    private static final int DISPLAY_RIGHT_ROTATION = 14;
    private static final int DISPLAY_BRIGHTNESS = 16;
    private static final int DISPLAY_VIEW_RANGE = 17;
    private static final int DISPLAY_CONTENT = 23;
    private static final int ITEM_DISPLAY_CONTEXT = 24;

    private static final int FULL_BRIGHTNESS = (15 << 4) | (15 << 20);
    private static final int INTERP_TICKS = 2;
    private static final double BLEND_DURATION_SEC = 0.35;
    private static final float POS_EPS = 0.00005f;
    private static final float ROT_EPS = 0.0002f;
    private static final float SCALE_EPS = 0.0001f;

    private static final Set<String> EMISSIVE_STATES = Set.of(
            "minecraft:ochre_froglight", "minecraft:pearlescent_froglight", "minecraft:verdant_froglight",
            "minecraft:sea_lantern", "minecraft:glowstone", "minecraft:shroomlight",
            "minecraft:redstone_block", "minecraft:soul_lantern", "minecraft:magma_block");

    private final Map<UUID, Instance> instances = new HashMap<>();
    private final AtomicInteger nextId = new AtomicInteger(2_000_000);

    public Instance spawn(Player viewer, CompiledModel model, org.bukkit.Location root) {
        return spawn(viewer, model, Map.of(), root, "full");
    }

    public Instance spawn(Player viewer, CompiledModel model, Map<String, AnimationClip> clips, org.bukkit.Location root, String lodGroup) {
        Map<String, AnimationClip> safeClips = clips == null ? Map.of() : Map.copyOf(clips);
        String resolvedLod = (lodGroup == null || lodGroup.isBlank()) ? "full" : lodGroup;
        List<ModelPart> activeParts = model.partsForLod(resolvedLod);
        Instance instance = new Instance(
                UUID.randomUUID(),
                viewer.getUniqueId(),
                model,
                safeClips,
                resolvedLod,
                activeParts,
                root.clone());
        AnimationClip initial = findClip(safeClips, "idle");
        if (initial == null && !safeClips.isEmpty()) initial = safeClips.values().iterator().next();
        if (initial != null) instance.player = new ClipPlayer(model, initial);
        instances.put(instance.id, instance);
        sendBaseline(instance);
        return instance;
    }

    public boolean setClip(UUID instanceId, String clipShortName) {
        Instance inst = instances.get(instanceId);
        if (inst == null) return false;
        AnimationClip target = findClip(inst.clips, clipShortName);
        if (target == null) return false;
        if (inst.player != null && inst.player.clip().id().equals(target.id()) && target.loop()) return true;
        inst.prevPose = inst.currentPose;
        inst.blendElapsed = 0.0;
        inst.player = new ClipPlayer(inst.model, target);
        return true;
    }

    /** Advances active clip players at 10 Hz (called every 2 ticks) and sends atomic dirty bundles. */
    public void tick() {
        double dt = 0.1; // 2 ticks at 20 TPS
        Iterator<Instance> it = instances.values().iterator();
        while (it.hasNext()) {
            Instance inst = it.next();
            Player viewer = inst.viewer();
            if (viewer == null || !viewer.isOnline()) {
                it.remove();
                continue;
            }
            if (viewer.getWorld() != inst.root.getWorld()) {
                destroyQuiet(viewer, inst.entityIds);
                it.remove();
                continue;
            }
            if (inst.player == null) continue;
            if (!inst.player.clip().loop() && inst.player.time() >= inst.player.clip().durationSeconds()) {
                if (!setClip(inst.id, "idle")) continue;
            }
            inst.player.advance(dt);
            Map<String, Transform> pose = inst.player.pose();
            if (inst.prevPose != null) {
                inst.blendElapsed += dt;
                double blend = Math.min(1.0, inst.blendElapsed / BLEND_DURATION_SEC);
                pose = ClipPlayer.blendPoses(inst.model, inst.prevPose, pose, blend);
                if (blend >= 1.0) inst.prevPose = null;
            }
            inst.currentPose = pose;
            List<Transform> next = inst.model.evaluateDisplays(pose, inst.lodGroup);
            int count = Math.min(next.size(), inst.entityIds.size());
            boolean bundleOpened = false;
            try {
                for (int i = 0; i < count; i++) {
                    Transform prev = inst.lastTransforms.get(i);
                    Transform aligned = alignHemisphere(prev, next.get(i));
                    if (!approxEquals(prev, aligned)) {
                        if (!bundleOpened) {
                            send(viewer, new WrapperPlayServerBundle());
                            bundleOpened = true;
                        }
                        sendTransformUpdate(viewer, inst.entityIds.get(i), aligned);
                        inst.lastTransforms.set(i, aligned);
                    }
                }
            } finally {
                if (bundleOpened) {
                    try { send(viewer, new WrapperPlayServerBundle()); } catch (Throwable ignored) {}
                }
            }
        }
    }

    /** Removes all virtual instances owned by a disconnected or world-changing viewer. */
    public void destroyForViewer(UUID viewerId) {
        if (viewerId == null) return;
        List<Instance> owned = instances.values().stream()
                .filter(i -> viewerId.equals(i.viewerId))
                .toList();
        owned.forEach(this::destroy);
    }

    public void destroy(Instance instance) {
        if (instance == null || !instances.remove(instance.id, instance)) return;
        Player viewer = instance.viewer();
        if (viewer != null && viewer.isOnline() && !instance.entityIds.isEmpty()) {
            destroyQuiet(viewer, instance.entityIds);
        }
    }

    public void destroyAll() {
        new ArrayList<>(instances.values()).forEach(this::destroy);
    }

    public Instance get(UUID id) { return instances.get(id); }
    public Set<UUID> ids() { return Set.copyOf(instances.keySet()); }
    public int displayCount() { return instances.values().stream().mapToInt(i -> i.entityIds.size()).sum(); }
    public int instanceCount() { return instances.size(); }

    private void sendBaseline(Instance instance) {
        Player viewer = instance.viewer();
        if (viewer == null || !viewer.isOnline()) return;
        org.bukkit.Location root = instance.root;
        Map<String, Transform> pose = instance.player == null ? Map.of() : instance.player.pose();
        instance.currentPose = pose;
        List<Transform> transforms = instance.model.evaluateDisplays(pose, instance.lodGroup);
        send(viewer, new WrapperPlayServerBundle());
        try {
            for (int i = 0; i < instance.activeParts.size(); i++) {
                ModelPart part = instance.activeParts.get(i);
                Transform tr = transforms.get(i);
                int id = nextId.getAndIncrement();
                instance.entityIds.add(id);
                instance.lastTransforms.add(tr);
                var type = part.type() == ModelPart.PartType.ITEM ? EntityTypes.ITEM_DISPLAY : EntityTypes.BLOCK_DISPLAY;
                send(viewer, new WrapperPlayServerSpawnEntity(id, UUID.randomUUID(), type,
                        new Location(root.getX(), root.getY(), root.getZ(), 0, 0), 0, 0, new Vector3d(0, 0, 0)));
                sendBaselineMetadata(viewer, id, part, tr);
            }
        } finally {
            try { send(viewer, new WrapperPlayServerBundle()); } catch (Throwable ignored) {}
        }
    }

    private void sendBaselineMetadata(Player player, int id, ModelPart part, Transform transform) {
        var q = transform.rotation();
        String block = part.blockState() == null ? "minecraft:stone" : part.blockState();
        int properties = block.indexOf('[');
        String materialId = properties < 0 ? block : block.substring(0, properties);
        boolean fullBright = EMISSIVE_STATES.contains(materialId);
        List<EntityData<?>> data = new ArrayList<>(10);
        data.add(new EntityData<>(INTERPOLATION_DELAY, EntityDataTypes.INT, 0));
        data.add(new EntityData<>(INTERPOLATION_DURATION, EntityDataTypes.INT, 0));
        data.add(new EntityData<>(DISPLAY_TRANSLATION, EntityDataTypes.VECTOR3F, vector(transform.translation())));
        data.add(new EntityData<>(DISPLAY_SCALE, EntityDataTypes.VECTOR3F, vector(transform.scale())));
        data.add(new EntityData<>(DISPLAY_LEFT_ROTATION, EntityDataTypes.QUATERNION, new Quaternion4f((float) q.x(), (float) q.y(), (float) q.z(), (float) q.w())));
        data.add(new EntityData<>(DISPLAY_RIGHT_ROTATION, EntityDataTypes.QUATERNION, new Quaternion4f(0, 0, 0, 1)));
        data.add(new EntityData<>(DISPLAY_BRIGHTNESS, EntityDataTypes.INT, fullBright ? FULL_BRIGHTNESS : -1));
        data.add(new EntityData<>(DISPLAY_VIEW_RANGE, EntityDataTypes.FLOAT, 48f));
        if (part.type() == ModelPart.PartType.BLOCK) {
            var state = properties < 0
                    ? WrappedBlockState.getDefaultState(StateTypes.getByName(materialId))
                    : WrappedBlockState.getByString(block);
            data.add(new EntityData<>(DISPLAY_CONTENT, EntityDataTypes.BLOCK_STATE, state.getGlobalId()));
        } else if (part.type() == ModelPart.PartType.ITEM) {
            var material = ItemTypes.getByName(part.itemMaterial() == null ? "minecraft:amethyst_shard" : part.itemMaterial());
            if (material != null) {
                data.add(new EntityData<>(DISPLAY_CONTENT, EntityDataTypes.ITEMSTACK, ItemStack.builder().type(material).amount(1).build()));
                data.add(new EntityData<>(ITEM_DISPLAY_CONTEXT, EntityDataTypes.BYTE, (byte) 0));
            }
        }
        send(player, new WrapperPlayServerEntityMetadata(id, data));
    }

    private void sendTransformUpdate(Player player, int id, Transform t) {
        var q = t.rotation();
        send(player, new WrapperPlayServerEntityMetadata(id, List.of(
                new EntityData<>(INTERPOLATION_DELAY, EntityDataTypes.INT, 0),
                new EntityData<>(INTERPOLATION_DURATION, EntityDataTypes.INT, INTERP_TICKS),
                new EntityData<>(DISPLAY_TRANSLATION, EntityDataTypes.VECTOR3F, vector(t.translation())),
                new EntityData<>(DISPLAY_SCALE, EntityDataTypes.VECTOR3F, vector(t.scale())),
                new EntityData<>(DISPLAY_LEFT_ROTATION, EntityDataTypes.QUATERNION, new Quaternion4f((float) q.x(), (float) q.y(), (float) q.z(), (float) q.w())))));
    }

    private void destroyQuiet(Player viewer, List<Integer> entityIds) {
        if (entityIds.isEmpty()) return;
        try {
            send(viewer, new WrapperPlayServerDestroyEntities(entityIds.stream().mapToInt(Integer::intValue).toArray()));
        } catch (Throwable ignored) {}
    }

    private static Transform alignHemisphere(Transform prev, Transform next) {
        if (prev == null || next == null) return next;
        Quaternion a = prev.rotation(), b = next.rotation();
        double dot = a.x() * b.x() + a.y() * b.y() + a.z() * b.z() + a.w() * b.w();
        return dot < 0.0 ? new Transform(next.translation(), b.negate(), next.scale()) : next;
    }

    private static boolean approxEquals(Transform a, Transform b) {
        if (a == null || b == null) return false;
        Vec3 ta = a.translation(), tb = b.translation();
        if (Math.abs(ta.x() - tb.x()) > POS_EPS || Math.abs(ta.y() - tb.y()) > POS_EPS || Math.abs(ta.z() - tb.z()) > POS_EPS) return false;
        Vec3 sa = a.scale(), sb = b.scale();
        if (Math.abs(sa.x() - sb.x()) > SCALE_EPS || Math.abs(sa.y() - sb.y()) > SCALE_EPS || Math.abs(sa.z() - sb.z()) > SCALE_EPS) return false;
        Quaternion qa = a.rotation(), qb = b.rotation();
        double dot = Math.abs(qa.x() * qb.x() + qa.y() * qb.y() + qa.z() * qb.z() + qa.w() * qb.w());
        return dot >= (1.0 - ROT_EPS * ROT_EPS * 0.5);
    }

    private static AnimationClip findClip(Map<String, AnimationClip> clips, String name) {
        if (clips == null || clips.isEmpty()) return null;
        if (name != null) {
            AnimationClip exact = clips.get(name);
            if (exact != null) return exact;
            String want = ClipPlayer.canonicalClipAlias(name);
            for (var e : clips.entrySet()) {
                if (ClipPlayer.canonicalClipAlias(e.getKey()).equals(want)) {
                    return e.getValue();
                }
            }
        }
        return null;
    }

    private static Vector3f vector(Vec3 value) {
        return new Vector3f((float) value.x(), (float) value.y(), (float) value.z());
    }

    private void send(Player player, PacketWrapper<?> packet) {
        PacketEvents.getAPI().getPlayerManager().sendPacket(player, packet);
    }

    public static final class Instance {
        private final UUID id;
        private final UUID viewerId;
        private final CompiledModel model;
        private final Map<String, AnimationClip> clips;
        private final String lodGroup;
        private final List<ModelPart> activeParts;
        private final org.bukkit.Location root;
        private final List<Integer> entityIds = new ArrayList<>();
        private final List<Transform> lastTransforms = new ArrayList<>();
        private ClipPlayer player;
        private Map<String, Transform> prevPose, currentPose;
        private double blendElapsed;

        Instance(
                UUID id,
                UUID viewerId,
                CompiledModel model,
                Map<String, AnimationClip> clips,
                String lodGroup,
                List<ModelPart> activeParts,
                org.bukkit.Location root) {
            this.id = id;
            this.viewerId = viewerId;
            this.model = model;
            this.clips = clips;
            this.lodGroup = lodGroup;
            this.activeParts = activeParts;
            this.root = root;
        }

        public UUID id() { return id; }
        public UUID viewerId() { return viewerId; }
        public CompiledModel model() { return model; }
        public org.bukkit.Location root() { return root; }
        public List<Integer> entityIds() { return entityIds; }
        Player viewer() { return org.bukkit.Bukkit.getPlayer(viewerId); }
    }
}
