import { describe, expect, it } from "vitest";
import {
  euclideanDistance,
  findDuplicateFaceOwner,
  matchesEnrolledFace,
} from "./face-signature";

describe("128-D AI face recognition descriptors", () => {
  it("matches the same person's 128-D embedding within 0.55 distance", () => {
    const base = Array.from({ length: 128 }, (_, i) => Math.sin(i) * 0.1);
    const samePerson = base.map((v, i) => v + (i % 2 === 0 ? 0.01 : -0.01));

    expect(euclideanDistance(base, samePerson)).toBeLessThan(0.2);
    expect(matchesEnrolledFace(samePerson, [base])).toBe(true);
  });

  it("rejects a different person's 128-D embedding", () => {
    const personA = Array.from({ length: 128 }, () => 0.1);
    const personB = Array.from({ length: 128 }, () => -0.1);

    expect(euclideanDistance(personA, personB)).toBeGreaterThan(2);
    expect(matchesEnrolledFace(personB, [personA])).toBe(false);
  });

  it("blocks duplicate face enrollment across different users", () => {
    const descA = Array.from({ length: 128 }, (_, i) => Math.cos(i) * 0.1);
    const descB = Array.from({ length: 128 }, () => -0.15);

    expect(
      findDuplicateFaceOwner([descA], "user-2", [
        { userId: "user-1", signatures: [descA] },
      ]),
    ).toBe("user-1");

    expect(
      findDuplicateFaceOwner([descB], "user-2", [
        { userId: "user-1", signatures: [descA] },
      ]),
    ).toBeNull();
  });
});
