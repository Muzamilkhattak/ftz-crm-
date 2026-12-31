// Changes on every database write, so open tabs know when to refetch.
// In memory: the app runs as a single instance.
const store = globalThis as unknown as {
  crmLive?: { boot: number; writes: number };
};
const live = (store.crmLive ??= { boot: Date.now(), writes: 0 });

const WRITE_OPERATIONS = new Set([
  "create",
  "createMany",
  "createManyAndReturn",
  "update",
  "updateMany",
  "updateManyAndReturn",
  "upsert",
  "delete",
  "deleteMany",
]);

export function recordOperation(operation: string, result: unknown) {
  if (!WRITE_OPERATIONS.has(operation)) return;
  // updateMany/deleteMany that matched nothing changed nothing.
  if ((result as { count?: number } | null)?.count === 0) return;
  // Delayed so that a surrounding transaction has committed before tabs refetch.
  setTimeout(() => {
    live.writes += 1;
  }, 1000);
}

export function getLiveVersion() {
  return `${live.boot}-${live.writes}`;
}
