package io.ledat.is7display.core;

import io.ledat.is7display.api.*;
import java.util.*;

public final class Mat4 {
    private final double[] m;
    private Mat4(double[] m) { this.m = m; }
    public static Mat4 identity() { return new Mat4(new double[]{1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1}); }
    public static Mat4 translation(Vec3 v) { return new Mat4(new double[]{1,0,0,v.x(), 0,1,0,v.y(), 0,0,1,v.z(), 0,0,0,1}); }
    public static Mat4 scale(Vec3 v) { return new Mat4(new double[]{v.x(),0,0,0, 0,v.y(),0,0, 0,0,v.z(),0, 0,0,0,1}); }
    public static Mat4 rotation(Quaternion q0) { Quaternion q=q0.normalized(); double x=q.x(),y=q.y(),z=q.z(),w=q.w(); return new Mat4(new double[]{1-2*y*y-2*z*z,2*x*y-2*z*w,2*x*z+2*y*w,0, 2*x*y+2*z*w,1-2*x*x-2*z*z,2*y*z-2*x*w,0, 2*x*z-2*y*w,2*y*z+2*x*w,1-2*x*x-2*y*y,0, 0,0,0,1}); }
    public Mat4 multiply(Mat4 b) { double[] r=new double[16]; for(int row=0;row<4;row++) for(int col=0;col<4;col++) { double s=0; for(int k=0;k<4;k++) s+=m[row*4+k]*b.m[k*4+col]; r[row*4+col]=s; } return new Mat4(r); }
    public Vec3 transformPoint(Vec3 v) { return new Vec3(m[0]*v.x()+m[1]*v.y()+m[2]*v.z()+m[3], m[4]*v.x()+m[5]*v.y()+m[6]*v.z()+m[7], m[8]*v.x()+m[9]*v.y()+m[10]*v.z()+m[11]); }
    public double[] values() { return m.clone(); }
    Vec3 axisLengths() { return new Vec3(axisLength(0), axisLength(1), axisLength(2)); }
    private double axisLength(int i) { return Math.hypot(m[i], Math.hypot(m[i+4], m[i+8])); }
    public static Mat4 from(Transform t) { return translation(t.translation()).multiply(rotation(t.rotation())).multiply(scale(t.scale())); }
}
