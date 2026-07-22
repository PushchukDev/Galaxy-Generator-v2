uniform float uTime;
uniform float uIntensity;
uniform float uSeed;
uniform float uType; // 0 elliptical, 1 spiral, 2 barred, 3 irregular
uniform float uBranches;
uniform float uSpin;
uniform float uBulge;
uniform float uEccentricity;
uniform float uRadius;
uniform float uArmLength;
uniform float uArmWidth;
uniform float uArmTaper;
uniform float uArmAttach;
uniform float uArmSpread;
uniform float uCoreSize;
uniform float uCoreShape;
uniform float uBarLength;
uniform float uBarWidth;
uniform float uNebulaHeight;
uniform float uNebulaSoftness;
uniform float uNebulaDensity;
uniform float uNebulaSwirl;
uniform float uLayerFade; // 0..1 how much this stack layer contributes
uniform vec3 uInsideColor;
uniform vec3 uOutsideColor;

varying vec2 vUv;
varying float vLayerY;

const float PI = 3.14159265;
const float TAU = 6.2831853;

float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
}

float hash21(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
    for (int i = 0; i < 5; i++) {
        v += a * noise(p);
        p = m * p;
        a *= 0.5;
    }
    return v;
}

float branchBase(float i, float b) {
    float even = (i / b) * TAU;
    float span = mix(TAU, 0.85, clamp(uArmSpread, 0.0, 1.0));
    float clustered = -span * 0.5 + ((i + 0.5) / b) * span;
    return mix(even, clustered, clamp(uArmSpread, 0.0, 1.0));
}

float spiralArms(vec2 p, float branches, float spin) {
    float r = length(p);
    float ang = atan(p.y, p.x);
    float arms = 0.0;
    float b = max(floor(branches + 0.5), 0.0);
    if (b < 1.0) {
        return smoothstep(1.05, 0.15, r) * 0.35;
    }
    float bulgeEdge = mix(0.15, 0.55, clamp(uArmAttach, 0.0, 1.0)) * mix(0.5, 1.0, clamp(uCoreSize, 0.0, 1.0));
    float rMax = mix(0.45, 1.05, clamp(uArmLength, 0.0, 1.5));
    float physicalHalf = mix(0.04, 0.22, clamp(uArmWidth, 0.0, 1.0));
    float taperStart = mix(0.2, 0.78, clamp(uArmTaper, 0.0, 1.0));

    for (int i = 0; i < 8; i++) {
        if (float(i) >= b) break;
        float base = branchBase(float(i), b);
        float phase = ang - base - max(r - bulgeEdge, 0.0) * spin * 0.85;
        float ribbon = abs(sin(phase * 0.5));
        float radialT = smoothstep(bulgeEdge, rMax, r);
        float tipT = clamp((radialT - taperStart) / max(1.0 - taperStart, 0.001), 0.0, 1.0);
        float tipThin = pow(tipT, mix(1.1, 2.2, clamp(uArmTaper, 0.0, 1.0)));
        float halfW = (physicalHalf * mix(1.0, 0.06, tipThin)) / max(r, 0.08);
        float lane = exp(-pow(ribbon / max(halfW, 0.02), 2.0));
        float fall =
            smoothstep(rMax * 1.08, bulgeEdge * 0.9, r) *
            smoothstep(0.02, bulgeEdge, r);
        arms = max(arms, lane * fall);
    }
    return arms;
}

float coreMask(vec2 p) {
    float n = 2.0 + clamp(uCoreShape, 0.0, 1.0) * 6.0;
    float a = 1.0 + uEccentricity * 0.85;
    float b = max(0.2, 1.0 - uEccentricity * 0.45);
    float coreR = mix(0.22, 0.55, clamp(uCoreSize, 0.0, 1.0));
    vec2 q = abs(p) / (vec2(a, b) * coreR);
    float d = pow(pow(q.x, n) + pow(q.y, n), 1.0 / n);
    return smoothstep(1.2, 0.12, d) * (0.4 + clamp(uBulge, 0.0, 1.0) * 0.6);
}

float barredMask(vec2 p, float spin) {
    float barLen = mix(0.25, 0.55, clamp(uBarLength, 0.0, 1.0));
    float barW = mix(0.04, 0.14, clamp(uBarWidth, 0.0, 1.0));
    float bar = exp(-pow(p.y / max(barW, 0.02), 2.0)) * smoothstep(barLen, 0.0, abs(p.x));
    float arms = spiralArms(p, max(uBranches, 0.0), spin * 0.9);
    float outer = smoothstep(barLen * 0.35, barLen * 1.05, length(p));
    return max(bar * 1.1, arms * outer);
}

float irregularMask(vec2 p, float seed) {
    float m = 0.0;
    for (int i = 0; i < 5; i++) {
        float fi = float(i);
        float ox = hash11(seed * 17.0 + fi * 3.1) * 2.0 - 1.0;
        float oy = hash11(seed * 29.0 + fi * 5.7) * 2.0 - 1.0;
        float rad = 0.18 + hash11(seed * 41.0 + fi) * 0.28;
        vec2 c = vec2(ox, oy) * 0.55;
        float d = length(p - c) / rad;
        m = max(m, smoothstep(1.0, 0.15, d));
    }
    float trail = exp(-pow((p.y - 0.05 * p.x) / 0.2, 2.0)) * smoothstep(-0.2, 0.9, p.x);
    return max(m, trail * 0.55);
}

float structureMask(vec2 p) {
    if (uType < 0.5) {
        return coreMask(p);
    }
    if (uType < 1.5) {
        return max(spiralArms(p, uBranches, uSpin), coreMask(p));
    }
    if (uType < 2.5) {
        return max(barredMask(p, uSpin), coreMask(p) * 0.85);
    }
    return irregularMask(p, uSeed);
}

void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    vec2 seedOff = vec2(
        hash11(uSeed * 0.0013),
        hash11(uSeed * 0.0021 + 1.7)
    ) * 40.0;

    float swirl = clamp(uNebulaSwirl, 0.0, 1.0);
    float ang = uTime * 0.015 * swirl * max(uSpin, 0.2);
    float ca = cos(ang);
    float sa = sin(ang);
    vec2 swirled = mat2(ca, -sa, sa, ca) * centered;

    float dist = length(centered);
    float structM = structureMask(swirled);

    vec2 drift = vec2(uTime * 0.008 * swirl, -uTime * 0.005 * swirl);
    // Height-ish variation per stack layer via vLayerY
    float n1 = fbm(swirled * 2.4 + seedOff * 0.15 + drift + vec2(vLayerY * 3.0));
    float n2 = fbm(swirled * 5.5 - seedOff * 0.08 - drift * 1.3);
    float n3 = fbm(swirled * 11.0 + seedOff * 0.05 + vLayerY);
    float wisps = n1 * 0.55 + n2 * 0.3 + n3 * 0.15;

    float dens = mix(0.55, 1.4, clamp(uNebulaDensity, 0.0, 1.0));
    float soft = mix(0.65, 1.35, clamp(uNebulaSoftness, 0.0, 1.0));

    float haze = structM * (0.28 + wisps * 0.9);
    haze += (1.0 - structM) * wisps * 0.08;
    haze *= smoothstep(1.25, 0.12, dist);
    haze *= dens * max(uIntensity, 0.0) * uLayerFade * soft;

    float coreMix = coreMask(swirled) * 0.85 + smoothstep(0.85, 0.05, dist) * 0.25;
    vec3 color = mix(uOutsideColor, uInsideColor, clamp(coreMix + structM * 0.3, 0.0, 1.0));
    color *= (0.55 + wisps * 0.7);

    float alpha = clamp(haze * 1.15, 0.0, 1.0);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(color * alpha, alpha);
}
