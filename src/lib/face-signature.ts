// Computes Euclidean distance between two 128-D neural face embeddings.
// Standard face-api threshold: <= 0.55 means the same person.
export function euclideanDistance(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return Number.POSITIVE_INFINITY;
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

export function matchesEnrolledFace(
  liveDescriptor: number[],
  enrolledDescriptors: number[][],
  maxDistance = 0.55,
): boolean {
  if (enrolledDescriptors.length === 0) return false;
  return enrolledDescriptors.some(
    (desc) => euclideanDistance(liveDescriptor, desc) <= maxDistance,
  );
}

export function findDuplicateFaceOwner(
  newDescriptors: number[][],
  currentUserId: string,
  existingProfiles: { userId: string; signatures: number[][] }[],
  maxDistance = 0.55,
): string | null {
  for (const profile of existingProfiles) {
    if (profile.userId === currentUserId) continue;
    for (const liveDesc of newDescriptors) {
      if (matchesEnrolledFace(liveDesc, profile.signatures, maxDistance)) {
        return profile.userId;
      }
    }
  }
  return null;
}
