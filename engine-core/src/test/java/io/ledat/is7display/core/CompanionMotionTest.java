package io.ledat.is7display.core;

import io.ledat.is7display.api.*;
import java.nio.file.Path;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class CompanionMotionTest {
    @Test void bundledClipsAnimateBothDisplaySetsAndReturnToRest() throws Exception {
        var loader = new AssetLoader();
        var shapes = new HashSet<List<Transform>>();
        var actions = new HashSet<List<AnimationClip.Track>>();
        for (String id : List.of("jade_dragon","sun_tiger","cloud_leopard","bamboo_panda","maple_raccoon",
                "moon_hare","storm_ram","autumn_stag","ember_squirrel","sapphire_macaw","frost_puffin",
                "dawn_flamingo","royal_peacock","citrine_hummingbird","lunar_moth","garnet_bat",
                "aurora_orca","glacier_narwhal","coral_axolotl","eclipse_ray","sawtooth_shark",
                "lotus_betta","lantern_angler","snow_postman","winter_monarch")) {
            var file = Path.of("..","assets","archives",id+".ldpet");
            var archive = LdpetArchive.read(file);
            var model = new CompiledModel(archive.model());
            assertEquals("is7mc:"+id,model.asset().id());
            // Compare geometry without the material, asset name or part IDs.
            assertTrue(shapes.add(model.evaluateDisplays(Map.of(),"full")),id);
            assertTrue(model.partsForLod("base").size()<model.partsForLod("full").size(),id);
            for (String name : List.of("idle","glide","roar")) {
                String path = "animations/"+id+"_"+name+".json";
                var clip = loader.loadAnimation(archive.entries().get(path),path);
                assertTrue(model.asset().animations().contains(clip.id()));
                if (name.equals("roar")) assertTrue(actions.add(clip.tracks()),id);
                var player = new ClipPlayer(model,clip);
                var initial = player.pose();
                player.advance(clip.durationSeconds()*.25);
                var quarter = player.pose();
                for (String lod : List.of("full","base")) {
                    var rest = model.evaluateDisplays(initial,lod);
                    assertFalse(rest.isEmpty());
                    assertEquals(model.partsForLod(lod).size(),rest.size());
                    assertNotEquals(rest,model.evaluateDisplays(quarter,lod),path);
                }
                assertEquals(initial,ClipPlayer.blendPoses(model,initial,quarter,0));
                assertEquals(quarter,ClipPlayer.blendPoses(model,initial,quarter,1));
                player.seek(clip.durationSeconds());
                var end = player.pose();
                for (var b : model.bones()) {
                    var start = initial.get(b.id());
                    var last = end.get(b.id());
                    assertEquals(start.translation(),last.translation(),path);
                    assertEquals(start.rotation(),last.rotation(),path);
                }
            }
        }
    }
}
