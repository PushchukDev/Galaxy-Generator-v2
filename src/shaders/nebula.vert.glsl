varying vec2 vUv;
varying float vLayerY;

void main() {
    vUv = uv;
    vLayerY = position.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
