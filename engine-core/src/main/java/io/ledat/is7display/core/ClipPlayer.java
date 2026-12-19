package io.ledat.is7display.core;

import io.ledat.is7display.api.*;
import java.util.*;

/** Deterministic clip evaluator. Keyframes are absolute local transforms. */
public final class ClipPlayer {
    private final CompiledModel model; private final AnimationClip clip; private double time;
    public ClipPlayer(CompiledModel model, AnimationClip clip) { this.model=model; this.clip=clip; }
    public void advance(double seconds) { if(!Double.isFinite(seconds)||seconds<0) throw new IllegalArgumentException("seconds must be finite and non-negative"); time += seconds; if(clip.loop()) time %= clip.durationSeconds(); else time=Math.min(time,clip.durationSeconds()); }
    public void seek(double seconds) { time=Math.max(0,Math.min(seconds,clip.durationSeconds())); }
    public double time(){return time;}
    public Map<String,Transform> pose() { Map<String,Transform> out=new HashMap<>(); for(var b:model.bones()) out.put(b.id(),new Transform(b.pivot(),b.rotation(),b.scale())); for(var t:clip.tracks()){var b=out.get(t.bone());if(b==null)continue;var k=sample(t.keys(),time,clip.durationSeconds(),t.channel());if(k==null)continue;out.put(t.bone(),switch(t.channel()){case TRANSLATION -> new Transform(k.vector(),b.rotation(),b.scale());case ROTATION -> new Transform(b.translation(),k.rotation(),b.scale());case SCALE -> new Transform(b.translation(),b.rotation(),k.vector());});} return out; }
    private static AnimationClip.Keyframe sample(List<AnimationClip.Keyframe> keys,double t,double duration,AnimationClip.Channel channel){if(keys.size()==1)return keys.get(0);AnimationClip.Keyframe a=keys.get(0),b=keys.get(keys.size()-1);for(int i=1;i<keys.size();i++){if(t<=keys.get(i).time()){b=keys.get(i);a=keys.get(i-1);break;}}double span=b.time()-a.time();double u=span<=0?0:Math.max(0,Math.min(1,(t-a.time())/span));if(channel==AnimationClip.Channel.ROTATION)return new AnimationClip.Keyframe(t,null,Quaternion.slerp(a.rotation(),b.rotation(),u));return new AnimationClip.Keyframe(t,new Vec3(a.vector().x()+(b.vector().x()-a.vector().x())*u,a.vector().y()+(b.vector().y()-a.vector().y())*u,a.vector().z()+(b.vector().z()-a.vector().z())*u),null);}
}
