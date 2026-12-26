/* Draws the creatures on the phone's graphics chip (WebGL2). No library.
 * It takes the same prepared models as solid.js and gives the same picture: same faces, same paint, same light.
 * A creature is one mesh, one small picture with all its paint, and one draw call. Every part has its own matrix. */

import { SEE, DEPTH } from './view.js'
import { LAND } from './beyond.js'

const MOST_PARTS = 20
// The same light for everything: bright where it faces us and the sun, darker underneath. `day` colours it by the hour.
const LIGHT = `
uniform vec3 day;
vec3 lit(vec3 n) { return day * clamp(0.42 + 0.44 * max(0.0, n.z) + 0.4 * max(0.0, dot(n, vec3(-0.38, 0.78, 0.5))) + 0.1 * n.y, 0.34, 1.12); }
`
/* `FOLD` is for a creature with a second shape to fold into: its corners move between the two.
 * `SINK` is for one that swims or digs: what is under the ground is not drawn. Pandafk in the pond needs both. */
const BOTH = 'FOLD\n#define SINK'
const VERTEX = kind => `#version 300 es${kind ? `\n#define ${kind}` : ''}
layout(location=0) in vec3 pos;
layout(location=1) in vec3 nor;
layout(location=2) in vec2 uv;
layout(location=3) in float part;
#ifdef FOLD
layout(location=4) in vec3 pos2;
layout(location=5) in vec3 nor2;
layout(location=6) in vec2 uv2;    // below 0 where nothing folds
uniform float fold;
out vec3 other;
#endif
uniform vec4 parts[${MOST_PARTS * 3}];
uniform vec4 root[3];      // turn, lean and camera tilt
uniform vec3 squash;
uniform vec4 wave;         // sideways strength, how many bends, where in the wave, stretch along the body
uniform vec4 spot;         // where it stands and its size, in clip space
uniform float deep;
out vec2 at;
out vec3 light;
#ifdef SINK
out float height;
#endif
${LIGHT}void main() {
  int i = int(part) * 3;
  vec4 p = vec4(pos, 1.0);
  vec3 q = vec3(dot(parts[i], p), dot(parts[i + 1], p), dot(parts[i + 2], p));
  vec3 n = vec3(dot(parts[i].xyz, nor), dot(parts[i + 1].xyz, nor), dot(parts[i + 2].xyz, nor));
#ifdef FOLD
  float f = uv2.x < 0.0 ? 0.0 : fold;
  vec4 p2 = vec4(pos2, 1.0);
  q = mix(q, vec3(dot(parts[0], p2), dot(parts[1], p2), dot(parts[2], p2)), f);
  if (f > 0.0) n = normalize(mix(n, vec3(dot(parts[0].xyz, nor2), dot(parts[1].xyz, nor2), dot(parts[2].xyz, nor2)), f) + 1e-4);
  other = vec3(uv2, f);
#endif
  float turn = q.z * wave.y - wave.z;
  q.x += sin(turn) * wave.x;
  q.z += sin(turn) * wave.w;
  q *= squash;
  vec3 v = vec3(dot(root[0], vec4(q, 1.0)), dot(root[1], vec4(q, 1.0)), dot(root[2], vec4(q, 1.0)));
  n = vec3(dot(root[0].xyz, n), dot(root[1].xyz, n), dot(root[2].xyz, n));
  light = lit(n);
#ifdef SINK
  height = v.y * ${Math.cos(0.3).toFixed(6)} + v.z * ${Math.sin(0.3).toFixed(6)};
#endif
  at = uv;
  gl_Position = vec4(spot.xy + v.xy * spot.zw, deep - v.z * 0.02, 1.0);
}`
const FRAGMENT = kind => `#version 300 es${kind ? `\n#define ${kind}` : ''}
precision mediump float;
in vec2 at;
in vec3 light;
uniform sampler2D paint;
uniform float faded;        // 0 to 1, how much colour is gone
out vec4 color;
vec4 toned(vec3 c) { return vec4(mix(c, vec3(dot(c, vec3(0.3, 0.55, 0.15))) * vec3(0.9, 0.94, 1.04), faded), 1.0); }
#ifdef FOLD
in vec3 other;
#endif
#ifdef SINK
in float height;
#endif
void main() {
#ifdef SINK
  if (height < 0.0) discard;
#endif
  vec3 c = texture(paint, at).rgb;
#ifdef FOLD
  c = mix(c, texture(paint, other.xy).rgb, other.z);
#endif
  color = toned(c * light);
}`

const SHADE_VERTEX = `#version 300 es
uniform vec4 spot;
uniform vec4 shape;        // half width, half length, sine and cosine of the turn
uniform float tilt;        // lying on the ground, or 1 for a light in the air
out vec2 at;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vec2 p = c * max(shape.x, shape.y) * 1.12;
  at = vec2(p.x * shape.w - p.y * shape.z, p.x * shape.z + p.y * shape.w) / shape.xy;
  gl_Position = vec4(spot.x + p.x * spot.z, spot.y - p.y * spot.w * tilt, 0.0, 1.0);
}`
const SHADE_FRAGMENT = `#version 300 es
precision mediump float;
in vec2 at;
uniform vec4 tone;         // colour and strength; no strength of its own means light
out vec4 color;
void main() {
  float d = length(at);
  float a = tone.a > 0.0 ? clamp((1.12 - d) / 0.35, 0.0, 1.0) : pow(clamp(1.0 - d, 0.0, 1.0), 1.8);
  color = vec4(tone.rgb * a, tone.a * a);
}`

/* The scenery: all things of one stretch of the world are one mesh that never changes. Every corner knows where its thing stands. */
const THING_VERTEX = kind => `#version 300 es${kind ? `\n#define ${kind}` : ''}
layout(location=0) in vec3 pos;
layout(location=1) in vec3 nor;
layout(location=2) in vec2 uv;
layout(location=3) in vec3 stand;    // where its thing stands, and how easily it bends
uniform float time;
uniform vec3 feet[12];               // who walks there: x, z and how wide. After the last one comes a width of 0
uniform vec4 shakes[4];              // what trembles: x, z, how wide and how far it leans. The same
${SEE}
out vec2 at;
out vec3 light;
${LIGHT}
const float C = ${Math.cos(0.3).toFixed(6)}, S = ${Math.sin(0.3).toFixed(6)};
void main() {
  vec3 bent = pos;
  if (stand.z > 0.0) {
    bent.x += sin(time * 1.7 + stand.x * 1.3 + stand.y) * 0.05 * pos.y * stand.z;
    for (int i = 0; i < 12 && feet[i].z > 0.0; i++) {
      vec2 away = stand.xy - feet[i].xy;
      float d = length(away);
      float press = clamp(1.0 - d / (feet[i].z + 0.2), 0.0, 1.0) * step(0.5, stand.z);
      bent.xz += away / max(d, 0.01) * press * pos.y * 1.1;
      bent.y *= 1.0 - press * 0.45;
    }
  }
  for (int i = 0; i < 4 && shakes[i].z > 0.0; i++) bent.x += shakes[i].w * pos.y * step(length(stand.xy - shakes[i].xy), shakes[i].z);
  vec3 v = vec3(bent.x, C * bent.y - S * bent.z, S * bent.y + C * bent.z);
  vec3 n = vec3(nor.x, C * nor.y - S * nor.z, S * nor.y + C * nor.z);
  light = lit(n);
  at = uv;
  float s = sizeAt(stand.y) * see.y;
  vec2 p = vec2(screen.x * 0.5 + (stand.x - see.x + v.x) * s, lineAt(stand.y) - v.y * s);
#ifdef BEYOND
  gl_Position = vec4(p / screen * vec2(2.0, -2.0) + vec2(-1.0, 1.0), max(0.8 - 1.6 * stand.y / ${DEPTH.toFixed(2)}, -0.95) - v.z * 0.02, 1.0);
#else
  gl_Position = vec4(p / screen * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.8 - 1.6 * stand.y / ${DEPTH.toFixed(2)} - v.z * 0.02, 1.0);
#endif
}`

/* Sky, hills and ground: one picture over the whole screen. The ground is a painted map, looked up for every dot.
 * `BEYOND` is for a big screen: grass and the path go on past the painted map (LAND in beyond.js), and the sky grows with the zoom. */
const BACK_VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }`
const BACK_FRAGMENT = kind => `#version 300 es${kind ? `\n#define ${kind}` : ''}
precision highp float;
${SEE}
uniform vec3 day;
uniform vec4 sky;            // horizon, dots of the screen for one point, rainbow, night
uniform vec4 land;           // size of the ground picture in units, how far it starts before 0, how high the phone's own bar is
uniform vec3 roof;           // the colour of that bar
uniform sampler2D ground, far, clouds;
uniform float drift;
out vec4 color;
#ifdef BEYOND
uniform float zoom;
${LAND}
#endif
void main() {
  vec2 p = vec2(gl_FragCoord.x, screen.y * sky.y - gl_FragCoord.y) / sky.y;
  if (p.y > see.z - 3.0) {
    float z = deepAt(max(p.y, see.z));
    float x = (p.x - screen.x * 0.5) / (see.y * sizeAt(z)) + see.x;
#ifdef BEYOND
    float map = min(min(x + land.z, land.x - land.z - x), land.y - z);
    vec3 painted = texture(ground, vec2(x + land.z, z) / land.xy).rgb;
    color = vec4(mix(grown(vec2(x, z)), painted, smoothstep(0.05, 0.9, map)) * day, 1.0);
#else
    color = vec4(texture(ground, vec2(x + land.z, z) / land.xy).rgb * day, 1.0);
#endif
    return;
  }
  float down = p.y;                                       // from the top of the screen, whatever the zoom
#ifdef BEYOND
  p = vec2((p.x - screen.x * 0.5) / zoom + screen.x * 0.5, sky.x + (p.y - sky.x) / zoom);
#endif
  float up = (sky.x - p.y) / 230.0;                       // 0 at the horizon
  vec3 c = mix(vec3(0.80, 0.94, 0.99), vec3(0.22, 0.60, 0.93), clamp(pow(max(up, 0.0), 0.75), 0.0, 1.0));
  c = mix(c, mix(vec3(0.36, 0.38, 0.66), vec3(0.07, 0.09, 0.26), clamp(up, 0.0, 1.0)), sky.w);
  if (sky.w > 0.1) {
    vec2 g = floor((p + vec2(see.x * 2.0, 0.0)) / 9.0), f = fract((p + vec2(see.x * 2.0, 0.0)) / 9.0) - 0.5;
    float h = fract(sin(dot(g, vec2(12.9898, 78.233))) * 43758.5453);
    c += step(0.93, h) * smoothstep(0.16, 0.04, length(f)) * sky.w * smoothstep(0.1, 0.5, up) * (0.4 + 6.0 * (h - 0.93));
  }
  if (sky.w > 0.3) {                                       // the moon
    vec2 m = p - vec2(screen.x * 0.8 - see.x * 1.5, sky.x - 128.0);
    float d = length(m);
    float shape = smoothstep(17.0, 15.6, d) * smoothstep(14.0, 16.0, length(m - vec2(-7.0, -4.0)));
    c = mix(c, vec3(1.0, 0.97, 0.82), shape * smoothstep(0.3, 0.8, sky.w)) + vec3(0.10, 0.10, 0.08) * sky.w * smoothstep(60.0, 0.0, d);
  }
  if (sky.z > 0.0) {
    float r = length(vec2(p.x - screen.x * 0.72 + see.x * 3.0, (p.y - sky.x) * 1.12)) / 205.0;
    float t = (1.0 - r) / 0.17;
    if (t > 0.0 && t < 1.0) c = mix(c, clamp(abs(fract(vec3(0.0, 0.667, 0.333) + t * 0.8) * 6.0 - 3.0) - 1.0, 0.0, 1.0) * 0.55 + 0.45, sky.z * 0.62 * smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.88, t));
  }
  vec4 cloud = texture(clouds, vec2((p.x + see.x * 5.0 + drift) / 900.0, clamp(1.0 - up / 1.05, 0.0, 1.0)));
  c = mix(c, cloud.rgb * mix(vec3(1.0), vec3(0.45, 0.48, 0.72), sky.w), cloud.a * (1.0 - 0.4 * sky.w));
  if (land.w > 0.0) c = mix(roof, c, smoothstep(land.w, land.w + 70.0, down));      // the sky runs into the bar without a line
  vec4 hill = texture(far, vec2((p.x + see.x * 15.0) / 1100.0, clamp((p.y - sky.x + 92.0) / 110.0, 0.0, 1.0)));
  color = vec4(mix(c, hill.rgb * day, hill.a), 1.0);
}`

/* The painted ground with blades of grass and grains of sand in it (grain.js). Done once at the start, so no picture after that has more work with it. */
const LAY_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D ground, grain;
uniform vec4 land;           // size of the picture in dots, dots for one unit, how far it starts before 0
const vec2 ROUGH = vec2(0.20, 0.17);      // how much of it shows on grass and on paths
out vec4 color;
void main() {
  vec4 soil = texture(ground, gl_FragCoord.xy / land.xy);
  vec2 fine = texture(grain, (gl_FragCoord.xy / land.z - vec2(land.w, 0.0)) * 0.25).rg * 2.0 - 1.0;
  vec2 kind = vec2(max(0.0, soil.a * 2.0 - 1.0), 1.0 - abs(soil.a * 2.0 - 1.0));      // grass, path; what is 0 stays plain
  color = vec4(soil.rgb * (1.0 + dot(fine, ROUGH * kind)), 1.0);
}`
const FINEST = 104 // dots for one unit of the finished ground

function program(gl, vertex, fragment) {
  const made = gl.createProgram()
  for (const [type, text] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment]
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, text)
    gl.compileShader(shader)
    gl.attachShader(made, shader)
  }
  gl.linkProgram(made)
  if (!gl.getProgramParameter(made, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(made))
  const names = [...Array(gl.getProgramParameter(made, gl.ACTIVE_UNIFORMS))].map((_, i) => gl.getActiveUniform(made, i).name)
  return { made, at: Object.fromEntries(names.map(n => [n.replace('[0]', ''), gl.getUniformLocation(made, n)])) }
}

/** `canvas` may also be a ready WebGL2 context. Gives null when the phone has no WebGL2. */
export function createStage(canvas) {
  const gl = canvas.getContext ? canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' }) : canvas
  if (!gl) return null
  const loaded = []
  let body, folding, sinking, foldingIn, shade, close, near, thingFar, backFar, empty, using
  const day = new Float32Array([1, 1, 1])
  let scenery = null
  let more = null // the land beyond the ranch, on a big screen
  let [wide, high] = [1, 1]
  const feet = new Float32Array(36)
  const shaking = new Float32Array(16)
  const count = { calls: 0, corners: 0 } // of the last picture

  function setUp() {
    body = program(gl, VERTEX(''), FRAGMENT(''))
    folding = program(gl, VERTEX('FOLD'), FRAGMENT('FOLD'))
    sinking = program(gl, VERTEX('SINK'), FRAGMENT('SINK'))
    foldingIn = program(gl, VERTEX(BOTH), FRAGMENT(BOTH))
    shade = program(gl, SHADE_VERTEX, SHADE_FRAGMENT)
    close = program(gl, THING_VERTEX(''), FRAGMENT(''))
    near = program(gl, BACK_VERTEX, BACK_FRAGMENT(''))
    empty = gl.createVertexArray()
    gl.enable(gl.CULL_FACE)
    gl.depthFunc(gl.LEQUAL)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    loaded.forEach(send)
    if (scenery) build(scenery)
    if (more) grow()
  }

  function send(mesh) {
    const { paint, corners, faces, folds, wide } = mesh
    mesh.count = faces.length
    mesh.bytes = paint.data.length + corners.byteLength + faces.byteLength
    mesh.array = gl.createVertexArray()
    mesh.buffers = [gl.createBuffer(), gl.createBuffer()]
    gl.bindVertexArray(mesh.array)
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffers[0])
    gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.buffers[1])
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW)
    ;[
      [3, 0],
      [3, 12],
      [2, 24],
      [1, 32],
      [3, 36],
      [3, 48],
      [2, 60]
    ]
      .slice(0, folds ? 7 : 4)
      .forEach(([n, from], i) => {
        gl.enableVertexAttribArray(i)
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, wide * 4, from)
      })
    gl.bindVertexArray(null)
    mesh.texture = picture(paint)
    if (!mesh.lids?.length) return
    mesh.asleep = picture(paint)
    for (const { x, y, w, h, data } of mesh.lids) gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data)
  }

  function picture({ data, w, h }, repeat) {
    const made = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, made)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data)
    for (const [name, value] of [
      ['MIN_FILTER', 'LINEAR'],
      ['MAG_FILTER', 'LINEAR'],
      ['WRAP_S', repeat ? 'REPEAT' : 'CLAMP_TO_EDGE'],
      ['WRAP_T', 'CLAMP_TO_EDGE']
    ])
      gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${name}`], gl[value])
    return made
  }

  /** The finished ground: painted once, by the graphics chip itself. */
  function laid({ ground, grain }) {
    const fine = Math.min(FINEST, (gl.getParameter(gl.MAX_TEXTURE_SIZE) / ground.w) * ground.fine)
    const [w, h] = [ground.w, ground.h].map(v => Math.floor((v / ground.fine) * fine))
    const [below, above, made, frame] = [picture(ground), picture(grain, true), picture({ data: null, w, h }), gl.createFramebuffer()]
    gl.bindTexture(gl.TEXTURE_2D, above)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, made, 0)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.deleteFramebuffer(frame)
      ;[above, made].forEach(t => gl.deleteTexture(t))
      return below
    }
    const lay = program(gl, BACK_VERTEX, LAY_FRAGMENT)
    gl.useProgram(lay.made)
    gl.viewport(0, 0, w, h)
    gl.uniform4f(lay.at.land, w, h, fine, ground.pad)
    ;[
      ['ground', below],
      ['grain', above]
    ].forEach(([name, t], i) => {
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.uniform1i(lay.at[name], i)
    })
    gl.activeTexture(gl.TEXTURE0)
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.CULL_FACE)
    gl.disable(gl.BLEND)
    gl.bindVertexArray(empty)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.deleteFramebuffer(frame)
    gl.deleteProgram(lay.made)
    ;[below, above].forEach(t => gl.deleteTexture(t))
    return made
  }
  /** The scenery of scenery.js: painted pictures, and meshes for each stretch of the world. */
  function build(plan) {
    plan.shown = { ground: laid(plan), far: picture(plan.far, true), clouds: picture(plan.clouds, true), paint: picture(plan.paint) }
    plan.shown.stretches = stretch(plan.stretches)
  }
  function grow() {
    thingFar = program(gl, THING_VERTEX('BEYOND'), FRAGMENT(''))
    backFar = program(gl, BACK_VERTEX, BACK_FRAGMENT('BEYOND'))
    more.shown = stretch(more.stretches)
  }
  function stretch(list) {
    return list.map(({ corners, faces, from, to }) => {
      const array = gl.createVertexArray()
      gl.bindVertexArray(array)
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW)
      ;[
        [3, 0],
        [3, 12],
        [2, 24],
        [3, 32]
      ].forEach(([n, at], i) => {
        gl.enableVertexAttribArray(i)
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, 44, at)
      })
      gl.bindVertexArray(null)
      return { array, count: faces.length, from, to }
    })
  }
  const seen = (p, view, x) => {
    gl.uniform4f(p.at.see, x, view.unit, view.back, view.front)
    gl.uniform2f(p.at.screen, view.wide, view.high)
    gl.uniform3fv(p.at.day, day)
  }

  /** Pixels to clip space. */
  const spot = (at, { x, y, unit }) => gl.uniform4f(at, (x / wide) * 2 - 1, 1 - (y / high) * 2, (unit / wide) * 2, (unit / high) * 2)

  const FLAT = Math.sin(0.3)
  /** Soft round spots without depth, between the ground and the creatures. */
  function blots(list, tilt, look) {
    if (!list.length) {
      gl.enable(gl.CULL_FACE)
      gl.enable(gl.DEPTH_TEST)
      return
    }
    gl.useProgram(shade.made)
    gl.bindVertexArray(empty)
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.CULL_FACE)
    gl.enable(gl.BLEND)
    gl.uniform1f(shade.at.tilt, tilt)
    for (const s of list) {
      spot(shade.at.spot, s)
      look(s)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      count.calls++
    }
    gl.disable(gl.BLEND)
    gl.enable(gl.CULL_FACE)
    gl.enable(gl.DEPTH_TEST)
    using = null
  }

  setUp()
  // iPhones may take the graphics memory back while the page is away
  canvas.addEventListener?.('webglcontextlost', e => e.preventDefault())
  return {
    gl,
    count,
    onrestore(f) {
      canvas.addEventListener?.('webglcontextrestored', () => {
        setUp()
        f()
      })
    },
    /** `model` for its parts, `art` from gather(). */
    load(model, art) {
      const mesh = { model, ...art }
      loaded.push(mesh)
      send(mesh)
      return mesh
    },
    /** Forgets something that was loaded, like a signpost that says something else now. */
    unload(mesh) {
      loaded.splice(loaded.indexOf(mesh), 1)
      gl.deleteVertexArray(mesh.array)
      gl.deleteTexture(mesh.texture)
      mesh.buffers.forEach(b => gl.deleteBuffer(b))
    },
    set scenery(plan) {
      scenery = plan
      build(plan)
    },
    /** What stands on the land beyond the ranch, from beyond.js. Made once, the first time the screen is big. */
    set beyond(plan) {
      if (more) return
      more = plan
      grow()
    },
    /** Colour of the daylight, 1 1 1 at noon. */
    set day(rgb) {
      day.set(rgb)
      using = null
    },
    /** Sky, hills and ground. `x` is where the camera looks, `dots` how many screen dots one point has. */
    back(view, x, dots, { rainbow = 0, night = 0, drift = 0, bar = 0, roof = [0, 0, 0] } = {}) {
      const { ground, shown } = scenery
      const back = view.far ? backFar : near
      gl.useProgram(back.made)
      if (view.far) gl.uniform1f(back.at.zoom, view.sky)
      seen(back, view, x)
      gl.uniform4f(back.at.sky, view.horizon, dots, rainbow, night)
      gl.uniform4f(back.at.land, ground.w / ground.fine, ground.h / ground.fine, ground.pad, bar)
      gl.uniform3fv(back.at.roof, roof)
      gl.uniform1f(back.at.drift, drift)
      ;['ground', 'far', 'clouds'].forEach((name, i) => {
        gl.activeTexture(gl.TEXTURE0 + i)
        gl.bindTexture(gl.TEXTURE_2D, shown[name])
        gl.uniform1i(back.at[name], i)
      })
      gl.activeTexture(gl.TEXTURE0)
      gl.bindVertexArray(empty)
      gl.disable(gl.DEPTH_TEST)
      gl.disable(gl.CULL_FACE)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      count.calls++
    },
    /** All things that stand still, as far as they are on the screen. Grass and flowers move in the wind and under the feet of `walkers`, `shakes` are things that tremble. */
    things(view, x, time = 0, walkers = [], shakes = []) {
      const thing = view.far ? thingFar : close
      gl.useProgram(thing.made)
      gl.uniform1f(thing.at.time, time)
      feet.fill(0) // width 0: nobody
      walkers.slice(0, 12).forEach((o, i) => feet.set([o.x, o.z, o.r], i * 3))
      gl.uniform3fv(thing.at.feet, feet)
      shaking.fill(0)
      shakes.forEach((s, i) => shaking.set([s.x, s.z, s.wide, s.lean], i * 4))
      gl.uniform4fv(thing.at.shakes, shaking)
      seen(thing, view, x)
      gl.bindTexture(gl.TEXTURE_2D, scenery.shown.paint)
      const half = view.half / view.size(0)
      for (const s of view.far ? [...scenery.shown.stretches, ...more.shown] : scenery.shown.stretches)
        if (s.to > x - half && s.from < x + half) {
          gl.bindVertexArray(s.array)
          gl.drawElements(gl.TRIANGLES, s.count, gl.UNSIGNED_SHORT, 0)
          count.calls++
          count.corners += s.count
        }
      using = null
    },
    begin(w, h) {
      ;[wide, high] = [w, h]
      count.calls = count.corners = 0
      gl.viewport(0, 0, w, h)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    },
    /** Draws only inside this box from now on; without one everywhere again. */
    inside(x, y, w, h) {
      if (w) {
        gl.enable(gl.SCISSOR_TEST)
        gl.scissor(x, high - y - h, w, h)
      } else gl.disable(gl.SCISSOR_TEST)
    },
    /** `list` holds { x, y, unit } on the picture, { wide, long, turn, dark } of the shade. Drawn before the creatures. */
    shadows(list) {
      blots(list, FLAT, s => {
        gl.uniform4f(shade.at.shape, s.wide, s.long, Math.sin(s.turn), Math.cos(s.turn))
        gl.uniform4f(shade.at.tone, 0.184 * s.dark, 0.42 * s.dark, 0.165 * s.dark, s.dark)
      })
    },
    /** Lights: { x, y, unit } and { wide, color, flat }. They only add brightness. */
    glows(list) {
      for (const flat of [true, false])
        blots(
          list.filter(s => !!s.flat === flat),
          flat ? FLAT : 1,
          s => {
            gl.uniform4f(shade.at.shape, s.wide, s.wide, 0, 1)
            gl.uniform4f(shade.at.tone, ...s.color, 0)
          }
        )
    },
    /** `parts` and `root` are rows of four numbers, `deep` from -0.9 (near) to 0.9 (far). */
    draw(
      mesh,
      { x, y, unit, deep = 0, parts, root, squash = [1, 1, 1], wave = [0, 0, 0, 0], fold = 0, sinks = false, faded = 0, shut = false }
    ) {
      const want = mesh.folds ? (sinks ? foldingIn : folding) : sinks ? sinking : body
      if (using !== want) {
        gl.useProgram((using = want).made)
        gl.uniform3fv(want.at.day, day)
      }
      spot(want.at.spot, { x, y, unit })
      gl.uniform1f(want.at.deep, deep)
      gl.uniform1f(want.at.faded, faded)
      gl.uniform4fv(want.at.parts, parts)
      gl.uniform4fv(want.at.root, root)
      gl.uniform3fv(want.at.squash, squash)
      gl.uniform4fv(want.at.wave, wave)
      if (mesh.folds) gl.uniform1f(want.at.fold, fold)
      gl.bindTexture(gl.TEXTURE_2D, (shut && mesh.asleep) || mesh.texture)
      gl.bindVertexArray(mesh.array)
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0)
      count.calls++
      count.corners += mesh.count
    }
  }
}
