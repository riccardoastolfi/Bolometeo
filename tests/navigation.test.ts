import { it, expect } from "vitest";
import { offset, isTilt, twist } from "../src/map/navigation";
import { PerspectiveCamera, Vector3 } from "three";

it("il punto toccato segue il dito in ogni orientamento e inclinazione", () => {
  for (const angle of [0, 0.96, Math.PI, 4.2])
    for (const pitch of [0.29, 0.48, 1.565]) {
      const dist = 510,
        w = 390,
        h = 844,
        pose = { angle, pitch, dist };
      const cam = new PerspectiveCamera(45, w / h, 1, 30000);
      const before = offset([136, 400], pose, w, h),
        after = offset([229, 485], pose, w, h);
      const x = before[0] - after[0],
        z = before[1] - after[1];
      cam.position.set(
        x + dist * Math.cos(pitch) * Math.sin(angle),
        dist * Math.sin(pitch),
        z - dist * Math.cos(pitch) * Math.cos(angle),
      );
      cam.lookAt(x, 0, z);
      cam.updateMatrixWorld();
      const p = new Vector3(before[0], 0, before[1]).project(cam);
      expect(((p.x + 1) * w) / 2).toBeCloseTo(229);
      expect(((1 - p.y) * h) / 2).toBeCloseTo(485);
    }
});
it("distingue lo zoom e la rotazione da due dita parallele", () => {
  expect(
    isTilt(
      [
        [50, 300],
        [250, 300],
      ],
      [
        [50, 320],
        [250, 320],
      ],
    ),
  ).toBe(true);
  expect(
    isTilt(
      [
        [50, 300],
        [250, 300],
      ],
      [
        [35, 310],
        [265, 310],
      ],
    ),
  ).toBe(false);
  expect(
    isTilt(
      [
        [50, 300],
        [250, 300],
      ],
      [
        [50, 280],
        [250, 320],
      ],
    ),
  ).toBe(false);
  expect(twist(2 * Math.PI - 0.03)).toBeCloseTo(-0.03);
});
