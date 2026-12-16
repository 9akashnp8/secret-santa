import { describe, expect, it } from "vitest";
import { DrawError, drawLoop, type Exclusion } from "./draw";

const people = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

function expectSingleLoop(ids: string[], result: Map<string, string>) {
  expect(result.size).toBe(ids.length);
  expect(new Set(result.values())).toEqual(new Set(ids));

  const start = ids[0];
  const seen = new Set<string>();
  let current = start;
  for (let i = 0; i < ids.length; i++) {
    seen.add(current);
    const next = result.get(current)!;
    expect(next).not.toBe(current);
    current = next;
  }
  expect(current).toBe(start);
  expect(seen.size).toBe(ids.length);
}

describe("drawLoop", () => {
  it("makes one single loop where everyone gives and receives once", () => {
    for (const n of [3, 4, 5, 8, 13, 20]) {
      for (let run = 0; run < 50; run++) {
        const ids = people(n);
        expectSingleLoop(ids, drawLoop(ids, []));
      }
    }
  });

  it("respects exclusions in both directions", () => {
    const ids = people(6);
    const exclusions: Exclusion[] = [
      ["p0", "p1"],
      ["p2", "p3"],
      ["p4", "p5"],
    ];
    for (let run = 0; run < 200; run++) {
      const result = drawLoop(ids, exclusions);
      expectSingleLoop(ids, result);
      for (const [a, b] of exclusions) {
        expect(result.get(a)).not.toBe(b);
        expect(result.get(b)).not.toBe(a);
      }
    }
  });

  it("finds the one loop that's left when exclusions are tight", () => {
    // Allowed partners form the ring p0-p1-p2-p3-p0, so only that loop
    // (in one direction or the other) is valid.
    const ids = people(4);
    const result = drawLoop(ids, [
      ["p0", "p2"],
      ["p1", "p3"],
    ]);
    expectSingleLoop(ids, result);
    expect(result.get("p0")).not.toBe("p2");
    expect(result.get("p1")).not.toBe("p3");
  });

  it("produces different draws across runs", () => {
    const ids = people(6);
    const draws = new Set<string>();
    for (let run = 0; run < 50; run++) {
      draws.add(JSON.stringify([...drawLoop(ids, [])]));
    }
    expect(draws.size).toBeGreaterThan(10);
  });

  it("can produce every possible loop", () => {
    // 4 people have (4-1)! = 6 distinct directed loops.
    const ids = people(4);
    const loops = new Set<string>();
    for (let run = 0; run < 500; run++) {
      const result = drawLoop(ids, []);
      const order = ["p0"];
      while (order.length < 4) order.push(result.get(order[order.length - 1])!);
      loops.add(order.join(">"));
    }
    expect(loops.size).toBe(6);
  });

  it("names the person who is excluded from too many others", () => {
    const ids = people(5);
    const run = () =>
      drawLoop(ids, [
        ["p0", "p1"],
        ["p0", "p2"],
        ["p0", "p3"],
      ]);
    expect(run).toThrow(DrawError);
    try {
      run();
    } catch (error) {
      expect((error as DrawError).participantId).toBe("p0");
    }
  });

  it("reports when exclusions make a loop impossible", () => {
    // Everyone has at least two allowed partners, but the allowed pairs form
    // two groups (p0,p1) and (p2,p3,p4) where people may only draw across
    // groups. A loop would have to alternate groups, which 2 vs 3 can't do.
    const ids = people(5);
    const exclusions: Exclusion[] = [
      ["p0", "p1"],
      ["p2", "p3"],
      ["p2", "p4"],
      ["p3", "p4"],
    ];
    expect(() => drawLoop(ids, exclusions)).toThrow(/impossible/);
  });

  it("rejects groups that are too small or have duplicates", () => {
    expect(() => drawLoop(people(2), [])).toThrow(/at least 3/);
    expect(() => drawLoop(["a", "b", "a"], [])).toThrow(DrawError);
  });

  it("uses the random source it's given", () => {
    const ids = people(5);
    const alwaysZero = () => 0;
    expect([...drawLoop(ids, [], alwaysZero)]).toEqual([...drawLoop(ids, [], alwaysZero)]);
  });
});
