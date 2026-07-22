uniform float uTime;
uniform float uSize;
uniform float uSpin;
uniform float uMorph;

attribute float aScale;
attribute vec3 aRandomness;
attribute float aLayer;
attribute vec3 aFrom;

varying vec3 vColor;
varying float vLayer;

void main() {
    vec3 basePosition = mix(aFrom, position, uMorph);
    // Scatter rotates with the galaxy so arms don't smear over time
    basePosition += aRandomness;

    vec4 modelPosition = modelMatrix * vec4(basePosition, 1.0);

    float angle = atan(modelPosition.x, modelPosition.z);
    float distanceToCenter = length(modelPosition.xz);
    // Rigid rotation — same angular speed for all radii (no winding collapse)
    float angleOffset = uTime * 0.08 * uSpin;
    angle += angleOffset;
    modelPosition.x = cos(angle) * distanceToCenter;
    modelPosition.z = sin(angle) * distanceToCenter;

    vec4 viewPosition = viewMatrix * modelPosition;
    vec4 projectedPosition = projectionMatrix * viewPosition;

    gl_Position = projectedPosition;

    float layerSize = 1.0;
    if (aLayer > 2.5) {
        layerSize = 1.15;
    } else if (aLayer > 1.5) {
        layerSize = 1.05;
    } else if (aLayer > 0.5) {
        layerSize = 1.1;
    }

    gl_PointSize = max(uSize * aScale * layerSize, 2.0);
    gl_PointSize *= (1.0 / -viewPosition.z);

    vColor = color;
    vLayer = aLayer;
}
