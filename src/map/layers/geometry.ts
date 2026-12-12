import * as T from "three";
type Pt = [number, number];
type Height = (x: number, z: number) => number;
function pack(v: number[], c: number[], uv: number[], material: T.Material) {
  const g = new T.BufferGeometry();
  for (const [name, data, size] of [
    ["position", v, 3],
    ["color", c, 3],
    ["uv", uv, 2],
  ] as const)
    g.setAttribute(name, new T.Float32BufferAttribute(data, size));
  g.computeVertexNormals();
  const mesh = new T.Mesh(g, material);
  mesh.receiveShadow = true;
  return mesh;
}
export function tile(
  [buildings, trees, roads]: [[number, Pt[][]][], Pt[], [number, Pt[]][]],
  height: Height,
  mat: T.Material,
  lite: boolean,
) {
  const v: number[] = [],
    c: number[] = [],
    uv: number[] = [];
  function add(
    x: number,
    y: number,
    z: number,
    color: T.Color,
    u = -1,
    w = -1,
  ) {
    v.push(x, y, z);
    c.push(color.r, color.g, color.b);
    uv.push(u, w);
  }
  const colors = [
    "#cd8569",
    "#e0a57b",
    "#d39972",
    "#ad6555",
    "#eed1a3",
    "#e0ad91",
    "#ba8169",
  ].map((x) => new T.Color(x));
  const roofs = [
    "#ae563d",
    "#d68259",
    "#b96346",
    "#cc7350",
    "#915443",
    "#e29569",
  ].map((x) => new T.Color(x));
  for (const [h, rings] of buildings) {
    const [x, z] = rings[0][0],
      y = height(x, z),
      seed = Math.abs(Math.floor(x * 27 + z * 13));
    if (lite && h < 6) continue;
    const wall = colors[seed % 7],
      roof = roofs[seed % 6];
    const shape = rings.map((r) => r.map(([a, b]) => new T.Vector2(a, b)));
    const faces = T.ShapeUtils.triangulateShape(shape[0], shape.slice(1)),
      p = shape.flat();
    for (const face of faces)
      for (const i of face.reverse()) add(p[i].x, y + h, p[i].y, roof);
    for (const ring of rings)
      for (let i = 0; i < ring.length; i++) {
        const [a, b] = ring[i],
          [d, e] = ring[(i + 1) % ring.length],
          l = Math.hypot(d - a, e - b);
        const low = y - 3,
          high = y + h;
        add(a, low, b, wall, seed % 150, 0);
        add(d, low, e, wall, l + (seed % 150), 0);
        add(d, high, e, wall, l + (seed % 150), h + 3);
        add(a, low, b, wall, seed % 150, 0);
        add(d, high, e, wall, l + (seed % 150), h + 3);
        add(a, high, b, wall, seed % 150, h + 3);
      }
  }
  const green = new T.Color("#477352");
  for (const [x, z] of trees) {
    const y = height(x, z),
      s = 2 + Math.abs(x % 2);
    for (let i = 0; i < 5; i++) {
      for (const a of [i, i + 1])
        add(x + s * Math.cos(a * 1.257), y, z + s * Math.sin(a * 1.257), green);
      add(x, y + 2.6 * s, z, green);
    }
  }
  const water = new T.Color("#497b90"),
    street = new T.Color("#ffe1ac");
  for (const [type, pts] of roads)
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = pts[i - 1],
        [x, z] = pts[i],
        l = Math.hypot(a - x, b - z) || 1,
        w = (type === 0 ? 8 : type === 1 ? 2 : 4) / l;
      const dx = (b - z) * w,
        dz = (x - a) * w;
      for (const [q, r, f] of [
        [a, b, -1],
        [a, b, 1],
        [x, z, 1],
        [x, z, 1],
        [x, z, -1],
        [a, b, -1],
      ])
        add(
          q + dx * f,
          height(q, r) + 0.65,
          r + dz * f,
          type ? street : water,
          type ? -2 : -1,
          -1,
        );
    }
  const mesh = pack(v, c, uv, mat);
  mesh.castShadow = !lite;
  return mesh;
}
export function terrain(grid: number[][], mat: T.Material) {
  const g = new T.PlaneGeometry(32000, 32000, 160, 160).rotateX(-Math.PI / 2),
    p = g.attributes.position;
  const c = [];
  for (let i = 0; i < p.count; i++) {
    const h = grid[Math.floor(i / 161) * 4][(i % 161) * 4];
    p.setY(i, h);
    const color = new T.Color(h > 105 ? "#52694e" : "#8c8473");
    c.push(color.r, color.g, color.b);
    g.attributes.uv.setXY(i, -1, -1);
  }
  g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
  const mesh = new T.Mesh(g, mat);
  mesh.receiveShadow = true;
  return mesh;
}
export function material(night: { value: number }) {
  const m = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  m.onBeforeCompile = (s) => {
    s.uniforms.night = night;
    s.vertexShader =
      "varying vec2 coord;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ncoord=uv;",
      );
    s.fragmentShader =
      "varying vec2 coord;uniform float night;\n" +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 if(coord.x>=0.0){
 vec2 cell=coord/vec2(3.65,3.8);
 vec2 p=abs(fract(cell)-.5);
 float n=fract(sin(dot(floor(cell),vec2(32.7,72.1)))*1753.3);
 float windowMask=(1.-smoothstep(.115,.16,p.x))*(1.-smoothstep(.18,.24,p.y))*step(3.5,coord.y);
 outgoingLight *= .45+.55*smoothstep(3.,16.,coord.y);
 outgoingLight =mix(outgoingLight,outgoingLight*.19+vec3(1.,.51,.18)*night*step(.74,n)*1.4,windowMask);
 } else if(coord.x==-1.0 && diffuseColor.r>diffuseColor.g*1.25){
 outgoingLight*=.95+.05*sin(gl_FragCoord.x*2.);
 } else if(coord.x < -1.5)outgoingLight+=vec3(.86,.37,.09)*night;
 #include <opaque_fragment>`,
      );
  };
  return m;
}
