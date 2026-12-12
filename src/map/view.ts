import { clamp, offset, pair, twist, isTilt, type Point } from "./navigation";
import * as T from "three";
import { material, tile, terrain } from "./layers/geometry";
import { sky } from "./effects/sky";
import { areas, places, xy, read } from "../lib/data";
export async function view(
  container: HTMLElement,
  select: (x: number, z: number) => void,
  bearing: (a: number) => void,
  onFlat: (flat: boolean) => void,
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
  let width = 1,
    heightPx = 1,
    normalRatio = 1;
  function update() {
    const { clientWidth: w, clientHeight: h } = container;
    width = w;
    heightPx = h;
    normalRatio = soft ? 0.8 : Math.min(devicePixelRatio, lite ? 1 : 1.75);
    renderer.setPixelRatio(normalRatio);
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
  const dot = document.createElement("span");
  dot.className = "gps-dot";
  dot.setAttribute("role", "img");
  dot.setAttribute("aria-label", "Posizione rilevata");
  dot.hidden = true;
  container.append(dot);
  let locationPoint: T.Vector3 | undefined;
  let focusHeight = 33;
  function draw(t: number) {
    if (dead) return;
    requestAnimationFrame(draw);
    motion(t);
    if (t > next && (!pointers.size || loaded.size === 0 || t > next + 850)) {
      next = t + 350;
      stream();
    }
    if (!last && !pointers.size && pending.size && loaded.size < 4 && t < 6000)
      return;
    if (!dirty && (lite || t - last < 180 || document.hidden)) return;
    last = t;
    dirty = false;
    const y = height(x, z),
      dx = Math.sin(angle),
      dz = Math.cos(angle);
    camera.position.set(
      x + dist * dx * Math.cos(pitch),
      y + dist * Math.sin(pitch) + focusHeight,
      z - dist * dz * Math.cos(pitch),
    );
    camera.position.y = Math.max(
      camera.position.y,
      height(camera.position.x, camera.position.z) + 25,
    );
    camera.lookAt(x, y + focusHeight, z);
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
    if (locationPoint) {
      const p = locationPoint.clone().project(camera);
      dot.hidden = p.z < 0 || p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1;
      if (!dot.hidden) {
        const a = ((p.x + 1) * width) / 2,
          b = ((1 - p.y) * heightPx) / 2;
        dot.style.left = a + "px";
        dot.style.top = b + "px";
        used.push([a, b]);
      }
    } else dot.hidden = true;
    for (const { pos, btn } of points) {
      const p = pos.clone().project(camera),
        a = ((p.x + 1) * width) / 2,
        b = ((1 - p.y) * heightPx) / 2;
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
        a = ((p.x + 1) * width) / 2,
        b = ((1 - p.y) * heightPx) / 2;
      const show =
        !heat &&
        !(a < 328 && b < 450 && width > 600) &&
        !(b < 130) &&
        !(width > 849 && a > width - 410 && b < 620) &&
        !(width < 600 && b < heightPx * 0.38) &&
        p.z < 1 &&
        p.z > 0 &&
        a > 50 &&
        a < width - 48 &&
        b > 78 &&
        b < heightPx - 100 &&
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
  const pointers = new Map<number, Point>();
  let previous: Point[] = [],
    start: Point[] = [],
    gesture: "wait" | "pan" | "orbit" | "tilt" | "pinch" = "wait";
  let tapped: HTMLElement | null = null,
    multi = false,
    lastTap = 0,
    tapPoint: Point = [0, 0];
  let vx = 0,
    vz = 0,
    moveTime = 0,
    coast = 0,
    activeUntil = 0,
    lowRes = false,
    slowFrames = 0;
  let lastAngle = angle,
    lastFlat = pitch > 1;
  function pose() {
    return { angle, pitch, dist };
  }
  function project(p: Point) {
    return offset(p, pose(), width, heightPx);
  }
  function translate(dx: number, dz: number) {
    x = clamp(x + dx, -10900, 6200);
    z = clamp(z + dz, -7750, 5800);
    dirty = true;
  }
  function stop() {
    coast = 0;
    vx = vz = 0;
  }
  function zoom(f: number, point?: Point) {
    stop();
    const anchor = point && project(point);
    dist = clamp(dist * f, 95, 10500);
    if (anchor && point) {
      const after = project(point);
      translate(anchor[0] - after[0], anchor[1] - after[1]);
    }
    dirty = true;
  }
  function begin() {
    previous = start = Array.from(pointers.values());
    stop();
    moveTime = performance.now();
  }
  function apply(t: number) {
    if (!pointers.size || !inputChanged) return;
    inputChanged = false;
    const next = Array.from(pointers.values());
    const dx = next[0][0] - previous[0][0],
      dy = next[0][1] - previous[0][1];
    if (next.length === 1) {
      if (gesture === "wait") {
        if (Math.hypot(dx, dy) < 5) return;
        gesture = "pan";
      }
      if (gesture === "orbit") {
        angle -= dx * 0.006;
        pitch = clamp(pitch + dy * 0.004, 0.17, 1.565);
      } else {
        const a = project(previous[0]),
          b = project(next[0]);
        const sx = a[0] - b[0],
          sz = a[1] - b[1];
        translate(sx, sz);
        const dt = Math.max(12, t - moveTime),
          limit = dist * 0.002;
        vx = clamp(0.3 * vx + (0.7 * sx) / dt, -limit, limit);
        vz = clamp(0.3 * vz + (0.7 * sz) / dt, -limit, limit);
      }
    } else {
      const a = pair(previous),
        b = pair(next);
      const turn = twist(b.angle - a.angle);
      if (gesture === "wait") {
        if (isTilt(start, next)) gesture = "tilt";
        else if (
          Math.abs(b.span - a.span) > 5 ||
          Math.abs(turn) > 0.075 ||
          Math.hypot(b.center[0] - a.center[0], b.center[1] - a.center[1]) > 16
        )
          gesture = "pinch";
        else return;
      }
      if (gesture === "tilt") {
        pitch = clamp(pitch + (b.center[1] - a.center[1]) * 0.004, 0.17, 1.565);
      } else {
        const anchor = project(a.center);
        dist = clamp((dist * a.span) / b.span, 95, 10500);
        if (rotating || Math.abs(twist(b.angle - pair(start).angle)) > 0.075) {
          rotating = true;
          angle -= turn;
        }
        const after = project(b.center);
        translate(anchor[0] - after[0], anchor[1] - after[1]);
      }
    }
    previous = next;
    moveTime = t;
    activeUntil = t + 180;
    dirty = true;
  }
  let rotating = false,
    inputChanged = false;
  function motion(t: number) {
    apply(t);
    if (coast) {
      const dt = Math.min(48, t - coast);
      coast = t;
      if (dt > 0) {
        const decay = Math.exp(-dt / 115);
        translate(vx * 115 * (1 - decay), vz * 115 * (1 - decay));
        vx *= decay;
        vz *= decay;
        if (Math.hypot(vx, vz) < dist * 0.00005) stop();
        else activeUntil = t + 110;
      }
    }
    if (lastFlat !== pitch > 1) {
      lastFlat = pitch > 1;
      onFlat(lastFlat);
    }
    if (lastAngle !== angle) {
      lastAngle = angle;
      bearing(angle);
    }
    const moving = t < activeUntil;
    if (moving && dirty && last && t - last > 33) slowFrames++;
    else if (!moving) slowFrames = 0;
    const reduce = moving && slowFrames >= 2 && !soft;
    if (reduce !== lowRes) {
      lowRes = reduce;
      renderer.setPixelRatio(
        reduce ? Math.max(0.7, normalRatio * 0.7) : normalRatio,
      );
      dirty = true;
    }
    if (renderer.shadowMap.enabled !== (!lite && !moving)) {
      renderer.shadowMap.enabled = !lite && !moving;
      dirty = true;
    }
  }
  container.oncontextmenu = (e) => e.preventDefault();
  container.onpointerdown = (e) => {
    if (pointers.size >= 2) return;
    apply(performance.now());
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    container.setPointerCapture(e.pointerId);
    tapped = (e.target as HTMLElement).closest("button");
    multi = pointers.size === 2;
    rotating = false;
    gesture = !multi && (e.button === 2 || e.shiftKey) ? "orbit" : "wait";
    begin();
  };
  el.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.exp(e.deltaY * 0.0015), [e.clientX, e.clientY]);
    activeUntil = performance.now() + 150;
  };
  container.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    inputChanged = true;
  };
  function finish(e: PointerEvent, cancelled: boolean) {
    if (!pointers.has(e.pointerId)) return;
    const t = performance.now();
    if (!cancelled) apply(t);
    pointers.delete(e.pointerId);
    if (pointers.size) {
      gesture = "wait";
      begin();
      return;
    }
    if (cancelled || multi) return;
    if (
      gesture === "pan" &&
      e.pointerType === "touch" &&
      t - moveTime < 65 &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      coast = t;
    if (gesture !== "wait") return;
    if (tapped) {
      tapped.click();
      return;
    }
    const at: Point = [e.clientX, e.clientY];
    if (e.pointerType === "touch") {
      if (
        t - lastTap < 300 &&
        Math.hypot(at[0] - tapPoint[0], at[1] - tapPoint[1]) < 30
      ) {
        clearTimeout(tapTimer);
        lastTap = 0;
        zoom(0.5, at);
        return;
      }
      lastTap = t;
      tapPoint = at;
      clearTimeout(tapTimer);
      tapTimer = window.setTimeout(() => {
        if (!pointers.size) pick(at);
      }, 300);
    } else pick(at);
  }
  let tapTimer = 0;
  container.onpointercancel = container.onlostpointercapture = (e) =>
    finish(e, true);
  container.onpointerup = (e) => finish(e, false);
  function pick(at: Point) {
    const ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2((at[0] / width) * 2 - 1, 1 - (at[1] / heightPx) * 2),
      camera,
    );
    const p = ray.intersectObjects(
      aerial.visible ? [aerial] : [...loaded.values(), land],
      false,
    )[0]?.point;
    if (p) select(p.x, p.z);
  }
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
    position(fix?: { x: number; z: number }) {
      locationPoint = fix
        ? new T.Vector3(fix.x, height(fix.x, fix.z) + 1, fix.z)
        : undefined;
      dirty = true;
    },
    go(a: number, b: number, isGPS = false) {
      focusHeight = isGPS ? 1 : 33;
      heat = false;
      next = 0;
      stop();
      x = a;
      z = b;
      dist = isGPS ? 365 : 435;
      pitch = isGPS ? 0.95 : 0.32;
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
    get lite() {
      return lite;
    },
    quality(low: boolean) {
      lite = low;
      renderer.shadowMap.enabled = !lite;
      next = 0;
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
      clearTimeout(tapTimer);
      dead = true;
      observer.disconnect();
      renderer.dispose();
      container.replaceChildren();
    },
  };
}
