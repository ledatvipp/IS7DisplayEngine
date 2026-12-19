package io.ledat.is7display.api;

public record Transform(Vec3 translation, Quaternion rotation, Vec3 scale) {
    public static final Transform IDENTITY = new Transform(Vec3.ZERO, Quaternion.IDENTITY, Vec3.ONE);
    public Transform { if (translation == null || rotation == null || scale == null) throw new IllegalArgumentException("Transform values are required"); rotation = rotation.normalized(); if (scale.x() <= 0 || scale.y() <= 0 || scale.z() <= 0) throw new IllegalArgumentException("Scale must be positive"); }
}
