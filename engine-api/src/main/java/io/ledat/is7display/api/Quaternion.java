package io.ledat.is7display.api;

public record Quaternion(double x, double y, double z, double w) {
    public static final Quaternion IDENTITY = new Quaternion(0, 0, 0, 1);
    public Quaternion { if (!Double.isFinite(x) || !Double.isFinite(y) || !Double.isFinite(z) || !Double.isFinite(w)) throw new IllegalArgumentException("Quaternion must be finite"); }
    public Quaternion normalized() {
        double n = Math.sqrt(x*x + y*y + z*z + w*w);
        if (n < 1e-12) throw new IllegalArgumentException("Quaternion length is zero");
        return new Quaternion(x/n, y/n, z/n, w/n);
    }
    public Quaternion negate() { return new Quaternion(-x, -y, -z, -w); }
    public Quaternion multiply(Quaternion b) { return new Quaternion(w*b.x+x*b.w+y*b.z-z*b.y, w*b.y-x*b.z+y*b.w+z*b.x, w*b.z+x*b.y-y*b.x+z*b.w, w*b.w-x*b.x-y*b.y-z*b.z).normalized(); }
    public static Quaternion slerp(Quaternion from, Quaternion to, double t) {
        Quaternion a = from.normalized(), b = to.normalized();
        double dot = a.x*b.x+a.y*b.y+a.z*b.z+a.w*b.w;
        if (dot < 0) { b = b.negate(); dot = -dot; }
        if (dot > 0.9995) return new Quaternion(a.x+(b.x-a.x)*t, a.y+(b.y-a.y)*t, a.z+(b.z-a.z)*t, a.w+(b.w-a.w)*t).normalized();
        double theta = Math.acos(Math.max(-1, Math.min(1, dot))), sin = Math.sin(theta);
        double aWeight = Math.sin((1-t)*theta)/sin, bWeight = Math.sin(t*theta)/sin;
        return new Quaternion(a.x*aWeight+b.x*bWeight, a.y*aWeight+b.y*bWeight, a.z*aWeight+b.z*bWeight, a.w*aWeight+b.w*bWeight).normalized();
    }
}
