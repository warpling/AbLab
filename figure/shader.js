// The figure is a distance field: each pixel walks along its ray until it touches the body.
export const vertexShader = `#version 300 es
out vec2 ndc;
void main() {
    ndc = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
    gl_Position = vec4(ndc, 0.0, 1.0);
}`;

export const fragmentShader = `#version 300 es
precision highp float;
precision highp int;

uniform vec4 eye;       // xyz, w = tan(half vertical field of view)
uniform vec4 right;     // xyz, w = aspect ratio
uniform vec4 up;        // xyz, w = viewport height in pixels
uniform vec4 forward;   // xyz, w = glow count
uniform vec4 ball;      // xyz, w = radius (0 = no ball)
uniform vec4 whole;     // sphere around everything
uniform vec3 pelvis[3], waist[3], chest[3];   // position, side axis, up axis
uniform vec4 parts[66]; // two per capsule: xyz = end point, w = radius there
uniform vec4 glows[16];

in vec2 ndc;
out vec4 fragment;

const vec3 linen = vec3(0.86, 0.765, 0.645), panel = vec3(0.93, 0.20, 0.03), stitch = vec3(0.26, 0.2, 0.15), tape = vec3(0.92, 0.9, 0.86);
const int torsoCount = 7, headIndex = 7, limbStart = 8, limbSize = 5, boundStart = 28;

float saturate(float x) { return clamp(x, 0.0, 1.0); }

vec2 capsule(vec3 p, int i) {
    vec4 a = parts[i * 2], b = parts[i * 2 + 1];
    vec3 pa = p - a.xyz, ba = b.xyz - a.xyz;
    float h = saturate(dot(pa, ba) / max(dot(ba, ba), 1e-6));
    return vec2(length(pa - ba * h) - mix(a.w, b.w, h), h);
}

// Exact distance, for parts whose radius changes a lot over a short length.
float roundCone(vec3 p, int i) {
    vec4 a = parts[i * 2], b = parts[i * 2 + 1];
    vec3 ba = b.xyz - a.xyz, pa = p - a.xyz;
    float l2 = dot(ba, ba), rr = a.w - b.w, a2 = l2 - rr * rr, il2 = 1.0 / l2;
    float y = dot(pa, ba), z = y - l2;
    vec3 side = pa * l2 - ba * y;
    float x2 = dot(side, side), y2 = y * y * l2, z2 = z * z * l2;
    float k = sign(rr) * rr * rr * x2;
    if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - b.w;
    if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - a.w;
    return (sqrt(x2 * a2 * il2) + y * rr) * il2 - a.w;
}

float smin(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * k * 0.25;
}

// Linen from the hips to the top of the neck.
float torso(vec3 p) {
    float d = capsule(p, 0).x;
    for (int i = 1; i < torsoCount; i++) d = smin(d, capsule(p, i).x, 0.1);
    return d;
}

// The steel cap that closes the neck, and the steel head on it.
float crown(vec3 p) {
    vec4 a = parts[(torsoCount - 1) * 2], b = parts[(torsoCount - 1) * 2 + 1];
    vec3 axis = normalize(b.xyz - a.xyz), q = p - b.xyz - axis * 0.012;
    float along = dot(q, axis);
    vec2 edge = vec2(length(q - axis * along) - 0.044, abs(along) - 0.014);
    float cap = min(max(edge.x, edge.y), 0.0) + length(max(edge, 0.0)) - 0.003;
    return min(cap, roundCone(p, headIndex));
}

// x = whole limb, y = root segment only, z = position along the root segment
vec3 limb(vec3 p, int index) {
    int c = limbStart + index * limbSize;
    vec4 center = parts[c * 2 + 2], inward = parts[c * 2 + 3], across = parts[c * 2 + 4], extra = parts[c * 2 + 5];
    vec2 root = capsule(p, c);

    vec3 q = p - center.xyz;
    float around = clamp(atan(dot(q, across.xyz), dot(q, inward.xyz)), -inward.w, inward.w);
    vec3 onArc = center.w * (inward.xyz * cos(around) + across.xyz * sin(around));
    float along = 0.5 + 0.5 * around / inward.w;
    float d = min(root.x, length(q - onArc) - mix(across.w, extra.w, along));

    // The calf and forearm swell a little and taper again.
    vec2 lower = capsule(p, c + 3);
    float swell = lower.y * (1.0 - lower.y);
    lower.x -= extra.x * 16.0 * swell * swell;
    // The hand or foot is a separate steel piece, so it only just blends in.
    d = smin(min(d, lower.x), capsule(p, c + 4).x, 0.012);
    return vec3(d, root);
}

// Only the root of a limb melts into the torso; elsewhere limbs stay separate shapes.
// Groups further away than the limit only report the distance to their bounds.
float body(vec3 p, float limit) {
    float d = capsule(p, boundStart).x;
    if (d < limit) d = min(torso(p), crown(p));
    for (int i = 0; i < 4; i++) {
        float b = capsule(p, boundStart + 1 + i).x;
        if (b > d + 0.1) continue;
        if (b > limit) { d = min(d, b); continue; }
        vec3 l = limb(p, i);
        float k = mix(0.1, 0.012, smoothstep(0.05, 0.6, l.z));
        d = min(smin(d, l.y, k), l.x);
    }
    return d;
}

float ballAt(vec3 p) { return ball.w > 0.0 ? length(p - ball.xyz) - ball.w : 1e3; }
float field(vec3 p, float limit) { return min(body(p, limit), ballAt(p)); }

vec3 normalAt(vec3 p) {
    const vec2 e = vec2(1.0, -1.0) * 0.0015;
    return normalize(e.xyy * field(p + e.xyy, 0.1) + e.yyx * field(p + e.yyx, 0.1) +
                     e.yxy * field(p + e.yxy, 0.1) + e.xxx * field(p + e.xxx, 0.1));
}

// Which steel piece this is: 0 none, 1 the cap or head, 2-5 a hand or foot.
int steelAt(vec3 p) {
    float d = body(p, 0.1) + 0.0025;
    if (crown(p) < d) return 1;
    for (int i = 0; i < 4; i++) if (capsule(p, limbStart + i * limbSize + 4).x < d) return i + 2;
    return 0;
}

// A dim studio with one large soft lamp, as steel would reflect it.
float studio(vec3 r, vec3 key) {
    float lamp = smoothstep(0.35, 0.95, dot(r, key));
    return 0.10 + 0.22 * smoothstep(-0.3, 0.9, r.y) + 0.95 * lamp * lamp + 0.16 * smoothstep(0.75, 0.0, abs(r.y + 0.1));
}

// Brushing runs around the piece, which stretches reflections along it.
vec3 steel(vec3 p, vec3 n, vec3 rd, vec3 key, int piece, float pixel) {
    int i = piece == 1 ? torsoCount - 1 : limbStart + (piece - 2) * limbSize + 4;
    vec3 axis = normalize(parts[i * 2 + 1].xyz - parts[i * 2].xyz);
    float along = dot(p - parts[i * 2].xyz, axis), light = 0.0;
    for (int k = -2; k <= 2; k++) light += studio(reflect(rd, normalize(n + axis * float(k) * 0.16)), key) * 0.2;
    float at = along / 0.0016, cell = floor(at);
    float scratch = mix(fract(sin(cell * 91.7) * 4375.5), fract(sin((cell + 1.0) * 91.7) * 4375.5), at - cell) - 0.5;
    return vec3(0.80, 0.82, 0.84) * light * (1.0 + scratch * 0.3 * (1.0 - smoothstep(0.0012, 0.004, pixel)));
}

// Stitched seams like those on a tailor's form. 1 on a line, 0 elsewhere.
float seams(vec3 p, float width) {
    float trunk = torso(p), line = 1e3;
    float limbs = 1e3;
    for (int i = 0; i < 4; i++) {
        vec3 l = limb(p, i);
        limbs = min(limbs, l.x);
        // Where the sleeve or leg is set in.
        if (l.x < trunk + 0.02) {
            int c = (limbStart + i * limbSize) * 2;
            vec3 axis = normalize(parts[c + 1].xyz - parts[c].xyz);
            line = min(line, abs(dot(p - parts[c].xyz, axis) - (i < 2 ? 0.05 : 0.12)));
        }
    }
    if (trunk < limbs + 0.012) {
        vec3 a = p - pelvis[0], b = p - waist[0], c = p - chest[0];
        float below = dot(b, waist[2]);
        float side = below < 0.0
            ? mix(dot(b, waist[1]), dot(a, pelvis[1]), smoothstep(0.0, 0.14, -below))
            : mix(dot(b, waist[1]), dot(c, chest[1]), smoothstep(0.0, 0.16, below));
        float top = dot(c, chest[2]);
        float gap = 0.05 + 0.35 * abs(below) * smoothstep(0.0, 0.1, abs(below));
        if (top < 0.2) line = min(line, min(abs(side), abs(abs(side) - min(gap, 0.095))));
    }
    return 1.0 - smoothstep(width * 0.5, width * 1.5, line);
}

vec3 shade(vec3 p, vec3 rd, vec3 key, float pixel) {
    vec3 n = normalAt(p);

    float occlusion = 0.0;
    for (int i = 1; i <= 4; i++) {
        float h = 0.035 * float(i * i) * 0.5 + 0.01;
        vec3 q = p + n * h;
        occlusion += max(0.0, h - min(field(q, h), q.y)) / h * (0.42 - 0.07 * float(i));
    }
    float ao = saturate(1.0 - occlusion);

    float shadow = 1.0, t = 0.03;
    for (int i = 0; i < 9 && shadow > 0.02; i++) {
        float d = field(p + key * t, 0.13);
        shadow = min(shadow, 0.5 + 0.5 * d / (0.13 * t));
        if (shadow < 0.0) break;
        t += clamp(d, 0.03, 0.12);
    }
    shadow = smoothstep(0.0, 1.0, saturate(shadow));

    int piece = 0;
    vec3 albedo = linen;
    float glow = 0.0, strongest = 0.0, ribs = 0.0;
    if (ballAt(p) < body(p, 0.1)) {
        albedo = vec3(0.17, 0.165, 0.16);
    } else if ((piece = steelAt(p)) == 0) {
        float total = body(p, 0.1);
        for (int i = 0; i < int(forward.w); i++) {
            vec4 ga = glows[i * 2], gb = glows[i * 2 + 1];
            vec3 pa = p - ga.xyz, ba = gb.xyz - ga.xyz;
            float h = saturate(dot(pa, ba) / max(dot(ba, ba), 1e-6));
            float w = 1.0 - smoothstep(0.68, 0.76, length(pa - ba * h) / ga.w);
            int group = int(gb.w);
            if (w > 0.0 && group >= 0) {
                float own = group == 0 ? torso(p) : limb(p, group - 1).x;
                w *= 1.0 - smoothstep(0.004, 0.03, own - total);
            }
            glow = 1.0 - (1.0 - glow) * (1.0 - w);
            if (w > strongest) {
                strongest = w;
                // Lines across the muscle, measured along it so they move with the body.
                float along = dot(pa, normalize(ba)) / 0.028;
                float line = abs(fract(along) - 0.5) * 0.028;
                ribs = 1.0 - smoothstep(0.0022, 0.0022 + pixel * 1.2, line);
            }
        }
        // Bright and ribbed, so worked muscles stand out by brightness and texture as well as color.
        albedo = mix(albedo, panel * mix(1.0, 0.12, ribs), glow);
        float facing = smoothstep(0.12, 0.4, dot(n, -rd));
        albedo = mix(albedo, stitch, 0.6 * facing * seams(p, pixel));
        // The white tape that marks the waist.
        if (torso(p) < total + 0.002) {
            float band = 1.0 - smoothstep(0.009, 0.009 + pixel, abs(dot(p - waist[0], waist[2])));
            albedo = mix(albedo, tape, band * 0.9);
        }
    }

    // Cloth scatters light: a broad soft falloff, no highlight and no bright rim.
    float wrap = saturate(dot(n, key) * 0.6 + 0.4);
    float sky = 0.5 + 0.5 * n.y;
    vec3 light = vec3(1.0, 0.97, 0.93) * wrap * mix(0.45, 1.0, shadow) * 0.72
                 + mix(vec3(0.30, 0.28, 0.26), vec3(0.42, 0.42, 0.42), sky) * ao;
    vec3 color = piece > 0
        ? steel(p, n, rd, key, piece, pixel) * mix(0.45, 1.0, ao) * mix(0.6, 1.0, shadow)
        : albedo * light * mix(0.7, 1.0, ao);
    // The nap of the cloth catches a little light at the edges.
    if (piece == 0) color += pow(1.0 - saturate(dot(n, -rd)), 3.0) * (0.25 + 0.75 * sky) * mix(0.5, 1.0, shadow) * 0.06 * ao;
    return pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));
}

void main() {
    const vec3 background = vec3(47.0, 50.0, 49.0) / 255.0;
    vec3 ro = eye.xyz;
    vec3 rd = normalize(forward.xyz + eye.w * (ndc.x * right.w * right.xyz + ndc.y * up.xyz));
    vec3 key = normalize(up.xyz * 0.25 + vec3(0.0, 0.75, 0.0) - right.xyz * 0.5 - forward.xyz * 0.5);
    float pixel = 2.0 * eye.w / up.w;

    vec3 color = background;
    float ground = rd.y < -1e-4 ? -ro.y / rd.y : 1e3;
    vec3 g = ro + rd * ground;
    if (ground < 1e3 && length(g - whole.xyz) < whole.w + 0.4) {
        vec3 rise = normalize(vec3(0.0, 1.0, 0.0) + key * 0.18);
        const float heights[5] = float[5](0.02, 0.06, 0.13, 0.25, 0.42);
        const float weights[5] = float[5](0.24, 0.24, 0.18, 0.13, 0.09);
        float dark = 0.0;
        for (int i = 0; i < 5; i++) {
            float o = saturate(1.0 - field(g + rise * heights[i], heights[i]) / heights[i]);
            dark += o * o * (3.0 - 2.0 * o) * weights[i];
        }
        // Noise hides banding, and is zero wherever there is no shadow.
        vec2 edge = 1.0 - smoothstep(0.8, 1.0, abs(ndc));
        dark *= edge.x * edge.y;
        float noise = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))) - 0.5;
        // A pool of light on the floor, for the shadow to show in.
        float reach = whole.w + 0.4;
        vec2 fade = 1.0 - smoothstep(0.35, 1.0, abs(ndc));
        float pool = (1.0 - smoothstep(whole.y / reach, 1.0, length(g - whole.xyz) / reach)) * fade.x * fade.y;
        color = color * (1.0 + 0.7 * pool) * (1.0 - dark * 0.85);
        color += noise * min((dark + pool) * 40.0, 1.0) / 255.0;
    }

    vec3 oc = ro - whole.xyz;
    float b = dot(oc, rd), disc = b * b - dot(oc, oc) + whole.w * whole.w;
    if (disc <= 0.0) { fragment = vec4(color, 1.0); return; }
    float root = sqrt(disc), t = max(-b - root, 0.0), end = min(-b + root, ground + 0.02);

    float nearest = 1e3, nearestT = t;
    // The closest the ray came to a part it then passed, and where.
    float grazed = 1e3, grazedT = 0.0, last = 1e3, lastT = t;
    for (int i = 0; i < 56 && t < end; i++) {
        float d = field(ro + rd * t, 0.06);
        float ratio = d / (pixel * t);
        if (ratio > last && last < grazed) { grazed = last; grazedT = lastT; }
        last = ratio; lastT = t;
        if (ratio < nearest) { nearest = ratio; nearestT = t; }
        if (d < 0.0008) { nearest = 0.0; nearestT = t; break; }
        t += d * 0.93;
    }
    // Land exactly on the surface, or the stopping distance shows up as contour rings.
    if (nearest < 0.35) for (int i = 0; i < 2; i++) nearestT += field(ro + rd * nearestT, 0.06);
    // Rays that just miss still blend in, which antialiases the outline.
    float coverage = 1.0 - smoothstep(0.35, 1.25, nearest);
    if (coverage > 0.0) {
        float grain = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
        vec3 surface = shade(ro + rd * nearestT, rd, key, pixel * nearestT) + grain * 0.014;
        // A darker edge around whatever is in front, or limbs vanish against the body.
        float edge = (1.0 - smoothstep(1.6, 3.4, grazed)) * smoothstep(0.015, 0.04, nearestT - grazedT);
        color = mix(color, mix(surface, vec3(0.33, 0.28, 0.23), edge * 0.75), coverage);
    }
    fragment = vec4(color, 1.0);
}`;
