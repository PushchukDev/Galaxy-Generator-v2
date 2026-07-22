varying vec3 vColor;
varying float vLayer;

void main() {
    float strength = distance(gl_PointCoord, vec2(0.5));
    strength = 1.0 - strength;

    float power = 9.0;
    if (vLayer > 1.5 && vLayer < 2.5) {
        power = 5.5;
    } else if (vLayer > 2.5) {
        power = 8.0;
    } else if (vLayer > 0.5) {
        power = 7.5;
    }

    strength = pow(max(strength, 0.0), power);

    float alpha = strength;
    if (vLayer > 1.5 && vLayer < 2.5) {
        alpha *= 0.65;
    }

    vec3 color = vColor * strength;
    gl_FragColor = vec4(color, alpha);
}
