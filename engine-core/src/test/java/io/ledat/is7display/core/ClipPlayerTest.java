package io.ledat.is7display.core;
import io.ledat.is7display.api.*;
import org.junit.jupiter.api.Test;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
class ClipPlayerTest {
 @Test void loopsAndInterpolatesRotation() {
  var bone = new ModelAsset.BoneDefinition("root", null, Vec3.ZERO, Quaternion.IDENTITY, Vec3.ONE);
  var model = new CompiledModel(new ModelAsset(1,"x","x","block","basis",List.of(bone),List.of(),List.of()));
  var keys = List.of(new AnimationClip.Keyframe(0,null,Quaternion.IDENTITY), new AnimationClip.Keyframe(2,null,new Quaternion(0,1,0,0)));
  var track = new AnimationClip.Track("root", AnimationClip.Channel.ROTATION, keys);
  var clip = new AnimationClip(1,"x",2,true,List.of(track),List.of());
  var p = new ClipPlayer(model,clip);
  p.advance(2.5);
  assertEquals(.5,p.time(),1e-9);
  assertTrue(p.pose().get("root").rotation().w()>0);
 }
}
