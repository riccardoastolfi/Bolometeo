import * as T from "three";
import { material, tile, terrain } from "./layers/geometry";
import { sky } from "./effects/sky";
import { areas, places, xy, read } from "../lib/data";
export async function view(
  container: HTMLElement,
  select: (x: number, z: number) => void,
  bearing: (a: number) => void,
) {
  const [grid, index] = await Promise.all([
    read("city/terrain"),
    read("city/index"),
  ]);
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
  const el = renderer.domElement,
    gl = renderer.getContext(),
    info = gl.getExtension("WEBGL_debug_renderer_info"),
    soft =
      !!info &&
      /swiftshader|llvmpipe/i.test(
        gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
      );
  container.prepend(el);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(45, 1, 1, 30000);
  const light = new T.DirectionalLight(),
    ambient = new T.HemisphereLight(0xfffaff, 0x89768c, 1);
  scene.add(light, ambient, light.target);
  renderer.shadowMap.type = T.PCFShadowMap;
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  Object.assign(light.shadow.camera, {
    left: -600,
    right: 600,
    bottom: -600,
    top: 600,
    near: 1,
    far: 3000,
  });
  light.shadow.normalBias = 0.65;
  let x = 0,
    z = 0,
    dist = innerWidth < 600 ? 510 : 395,
    angle = 0.96,
    pitch = innerWidth < 600 ? 0.48 : 0.29,
    lite = innerWidth < 700 || soft,
    dirty = true,
    dead = false;
  const night = { value: 0 },
    mat = material(night),
    dome = sky(),
    uniform = dome.material.uniforms;
  const base = new T.TextureLoader().load("./bologna.png", () => {
    dirty = true;
  });
  base.colorSpace = T.SRGBColorSpace;
  const aerialMat = new T.MeshBasicMaterial({ map: base });
  const land = terrain(grid, mat);
  scene.add(land, dome);
  const aerial = land.clone();
  aerial.geometry = land.geometry.clone();
  aerial.material = aerialMat;
  const p = aerial.geometry.attributes.position;
  for (let j = 0; j < p.count; j++)
    aerial.geometry.attributes.uv.setXY(
      j,
      (11.34672 + p.getX(j) / 79400 - 11.23) / 0.2,
      (44.4942 - p.getZ(j) / 111110 - 44.43) / 0.14,
    );
  scene.add(aerial);

  const fog = (scene.fog = new T.FogExp2(0xffbaa2, 0.00052));
  let density = 0.00086;
  const height = (x: number, z: number) => {
    const a = Math.max(0, Math.min(639.999, x / 50 + 320)),
      b = Math.max(0, Math.min(639.999, z / 50 + 320));
    const i = Math.floor(a),
      j = Math.floor(b);
    return T.MathUtils.lerp(
      T.MathUtils.lerp(grid[j][i], grid[j][i + 1], a - i),
      T.MathUtils.lerp(grid[j + 1][i], grid[j + 1][i + 1], a - i),
      b - j,
    );
  };
  const loaded = new Map<string, T.Mesh>(),
    pending = new Set<string>();
  let next = 0;
  function stream() {
    if (dist > 2100) return;
    const max = lite ? 1400 : 2700;
    const list = index
      .map((id: string) => {
        const [i, j] = id.split("_").map(Number);
        return { id, d: Math.hypot(i * 1000 + 500 - x, j * 1000 + 500 - z) };
      })
      .sort((a: any, b: any) => a.d - b.d);
    for (const { id, d } of list) {
      if (d > max + 800 && loaded.has(id)) {
        const m = loaded.get(id)!;
        scene.remove(m);
        m.geometry.dispose();
        loaded.delete(id);
      }
      if (d > max || loaded.has(id) || pending.has(id) || pending.size >= 4)
        continue;
      pending.add(id);
      read("city/" + id)
        .then((data) => {
          if (dead) return;
          const m = tile(data, height, mat, lite);
          scene.add(m);
          loaded.set(id, m);
          dirty = true;
        })
        .catch(() => {
          index.splice(index.indexOf(id), 1);
        })
        .finally(() => pending.delete(id));
    }
  }
  function update() {
    const { clientWidth: w, clientHeight: h } = container;
    renderer.setPixelRatio(
      soft ? 0.8 : Math.min(devicePixelRatio, lite ? 1 : 1.75),
    );
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    dirty = true;
  }
  const observer = new ResizeObserver(update);
  observer.observe(container);
  update();
  let heat = false;
  const points = areas.map(([name, lat, lon]) => {
    const [x, z] = xy(lat, lon),
      btn = document.createElement("button");
    btn.className = "spot";
    btn.title = name;
    btn.hidden = true;
    container.append(btn);
    btn.onclick = () => select(x, z);
    return { btn, pos: new T.Vector3(x, height(x, z) + 3, z) };
  });
  const tags = places.map(([name, lat, lon, h]) => {
    const [a, b] = xy(lat, lon);
    const btn = document.createElement("button");
    btn.textContent = name;
    btn.className = "pin";
    container.append(btn);
    btn.onclick = () => select(a, b);
    return { btn, pos: new T.Vector3(a, height(a, b) + h, b) };
  });
  function draw(t: number) {
    if (dead) return;
    requestAnimationFrame(draw);
    if (t > next) {
      next = t + 350;
      stream();
    }
    if (!last && pending.size && loaded.size < 4 && t < 6000) return;
    if (!dirty && (lite || t - last < 180 || document.hidden)) return;
    last = t;
    dirty = false;
    const y = height(x, z),
      dx = Math.sin(angle),
      dz = Math.cos(angle);
    camera.position.set(
      x + dist * dx * Math.cos(pitch),
      y + dist * Math.sin(pitch) + 33,
      z - dist * dz * Math.cos(pitch),
    );
    camera.position.y = Math.max(
      camera.position.y,
      height(camera.position.x, camera.position.z) + 25,
    );
    camera.lookAt(x, y + 33, z);
    camera.updateMatrixWorld();
    dome.position.copy(camera.position);
    uniform.time.value = t * 0.000012;
    light.target.position.set(x, y, z);
    light.position
      .copy(uniform.sun.value)
      .multiplyScalar(1200)
      .add(light.target.position);
    const high = dist > 2100;
    aerial.visible = high;
    land.visible = !high;
    fog.density = density * Math.min(1, 580 / dist);
    for (const m of loaded.values()) m.visible = !high;
    const used: number[][] = [];
    for (const { pos, btn } of points) {
      const p = pos.clone().project(camera),
        a = ((p.x + 1) * el.clientWidth) / 2,
        b = ((1 - p.y) * el.clientHeight) / 2;
      btn.hidden =
        !heat ||
        !btn.textContent ||
        p.z >= 1 ||
        used.some(([u, v]) => Math.abs(u - a) < 64 && Math.abs(v - b) < 35);
      if (!btn.hidden) {
        btn.style.transform =
          "translate(" + a + "px," + b + "px) translate(-50%,-50%)";
        used.push([a, b]);
      }
    }

    for (const { btn, pos } of tags) {
      const p = pos.clone().project(camera),
        a = ((p.x + 1) * el.clientWidth) / 2,
        b = ((1 - p.y) * el.clientHeight) / 2;
      const show =
        !heat &&
        !(a < 328 && b < 450 && el.clientWidth > 600) &&
        !(b < 130) &&
        !(el.clientWidth > 849 && a > el.clientWidth - 410 && b < 620) &&
        !(el.clientWidth < 600 && b < el.clientHeight * 0.38) &&
        p.z < 1 &&
        p.z > 0 &&
        a > 50 &&
        a < el.clientWidth - 48 &&
        b > 78 &&
        b < el.clientHeight - 100 &&
        !used.some(([u, v]) => Math.abs(u - a) < 150 && Math.abs(v - b) < 88);
      btn.hidden = !show;
      if (show) {
        btn.style.transform =
          "translate(calc(" + a + "px - 50%),calc(" + b + "px - 100% - 35px))";
        used.push([a, b]);
      }
    }
    renderer.render(scene, camera);
  }
  let last = 0;
  requestAnimationFrame(draw);
  const pointers = new Map<number, [number, number]>();
  let moved = 0;
  el.oncontextmenu = (e) => e.preventDefault();
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    moved = pointers.size > 1 ? 10 : 0;
  };
  function zoom(f: number) {
    dist = T.MathUtils.clamp(dist * f, 95, 10500);
    dirty = true;
  }
  el.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.exp(e.deltaY * 0.0015));
  };
  el.onpointermove = (e) => {
    const old = pointers.get(e.pointerId);
    if (!old) return;
    const a = e.clientX - old[0],
      b = e.clientY - old[1];
    moved += Math.hypot(a, b);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    const other = [...pointers].find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      const [u, v] = other;
      zoom(
        Math.hypot(old[0] - u, old[1] - v) /
          Math.max(1, Math.hypot(e.clientX - u, e.clientY - v)),
      );
      angle +=
        Math.atan2(e.clientY - v, e.clientX - u) -
        Math.atan2(old[1] - v, old[0] - u);
      pitch += b * 0.004;
    } else if (e.buttons === 2 || e.shiftKey) {
      angle += a * 0.006;
      pitch += b * 0.004;
    } else {
      const s = (dist / el.clientHeight) * 0.85,
        k = b / Math.sin(pitch);
      x += (a * Math.cos(angle) + k * Math.sin(angle)) * s;
      z += (a * Math.sin(angle) - k * Math.cos(angle)) * s;
    }
    x = T.MathUtils.clamp(x, -10900, 6200);
    z = T.MathUtils.clamp(z, -7750, 5800);
    pitch = T.MathUtils.clamp(pitch, 0.17, 1.565);
    bearing(angle);
    dirty = true;
  };
  el.onpointercancel = (e) => pointers.delete(e.pointerId);
  el.onpointerup = (e) => {
    pointers.delete(e.pointerId);
    if (moved > 5) return;
    const ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        (e.clientX / el.clientWidth) * 2 - 1,
        1 - (e.clientY / el.clientHeight) * 2,
      ),
      camera,
    );
    const p = ray.intersectObjects(
      [...loaded.values(), aerial.visible ? aerial : land],
      false,
    )[0]?.point;
    if (p) select(p.x, p.z);
  };
  return {
    zoom,
    layer(values: number[], lo: number, hi: number) {
      if (values.length && !heat) {
        dist = 10100;
        pitch = 1.565;
        angle = Math.PI;
        bearing(angle);
        x = -850;
        z = -650;
      }
      if (!values.length && heat) {
        dist = 435;
        pitch = 0.32;
        angle = 0.96;
        bearing(angle);
      }
      heat = !!values.length;
      points.forEach(({ btn }, k) => {
        const value = values[k];
        btn.textContent = value != null ? String(value) : "";
        const hue = Math.max(
          0,
          Math.min(230, 225 - (225 * (value - lo)) / (hi - lo)),
        );
        btn.style.setProperty("--color", "hsl(" + hue + " 86% 54%)");
      });
      dirty = true;
    },
    go(a: number, b: number) {
      x = a;
      z = b;
      dist = 435;
      pitch = 0.32;
      dirty = true;
    },
    north() {
      angle = Math.PI;
      bearing(angle);
      dirty = true;
    },
    toggle() {
      pitch = pitch > 1 ? 0.32 : 1.565;
      dirty = true;
      return pitch > 1;
    },
    quality(low: boolean) {
      lite = low;
      update();
    },
    weather(alt: number, az: number, cloud: number, vis: number, code: number) {
      const day = T.MathUtils.smoothstep(alt, -0.16, 0.22),
        dusk = Math.exp(-Math.abs(alt) * 7);
      uniform.sun.value.set(
        -Math.sin(az) * Math.cos(alt),
        Math.sin(alt),
        Math.cos(az) * Math.cos(alt),
      );
      uniform.light.value = day;
      uniform.cloud.value = cloud / 100;
      night.value = 1 - T.MathUtils.smoothstep(alt, -0.08, 0.24);
      fog.color
        .set("#293756")
        .lerp(new T.Color("#b6d6ed"), day)
        .lerp(new T.Color("#ffb491"), dusk * 0.88);
      uniform.haze.value.copy(fog.color);
      density = Math.max(
        0.00086,
        Math.min(0.00135, 1.6 / (vis || 10000)),
        [45, 48].includes(code) ? 0.00108 : 0,
      );
      ambient.intensity = 0.55 + day * 1.35;
      ambient.color.set("#819bed").lerp(new T.Color("#ffece4"), day);
      light.intensity = (1 - cloud * 0.005) * (0.65 + day * 2.15);
      light.color
        .set("#98abff")
        .lerp(new T.Color("#ffab63"), dusk)
        .lerp(new T.Color("#fff1db"), Math.max(0, alt));
      renderer.shadowMap.enabled = !lite;
      dirty = true;
    },
    dispose() {
      dead = true;
      observer.disconnect();
      renderer.dispose();
      container.replaceChildren();
    },
  };
}
