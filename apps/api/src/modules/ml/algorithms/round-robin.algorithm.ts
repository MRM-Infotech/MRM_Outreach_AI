export interface AssigneeCandidate {
  id: string;
  name: string;
  weight: number;
  activeLeads: number;
  isActive: boolean;
}

export interface RoundRobinAssignment {
  itemId: string;
  assignedToId: string;
  assignedToName: string;
  algorithm: 'ROUND_ROBIN' | 'WEIGHTED_ROUND_ROBIN' | 'LEAST_LOADED';
  turnIndex: number;
}

export function runRoundRobinSequence(
  itemIds: string[],
  candidates: AssigneeCandidate[],
  mode: 'ROUND_ROBIN' | 'WEIGHTED_ROUND_ROBIN' | 'LEAST_LOADED' = 'WEIGHTED_ROUND_ROBIN',
  startCursor = 0,
): { assignments: RoundRobinAssignment[]; nextCursor: number } {
  const pool = candidates.filter((c) => c.isActive && c.weight > 0);
  if (pool.length === 0 || itemIds.length === 0) {
    return { assignments: [], nextCursor: startCursor };
  }

  if (mode === 'LEAST_LOADED') {
    const loads = new Map(pool.map((c) => [c.id, c.activeLeads]));
    const assignments: RoundRobinAssignment[] = itemIds.map((itemId, idx) => {
      const chosen = [...pool].sort(
        (a, b) => (loads.get(a.id) ?? 0) - (loads.get(b.id) ?? 0) || a.id.localeCompare(b.id),
      )[0];
      loads.set(chosen.id, (loads.get(chosen.id) ?? 0) + 1);
      return {
        itemId,
        assignedToId: chosen.id,
        assignedToName: chosen.name,
        algorithm: mode,
        turnIndex: idx,
      };
    });
    return { assignments, nextCursor: (startCursor + itemIds.length) % pool.length };
  }

  const ring: AssigneeCandidate[] = [];
  for (const member of pool) {
    const slots = mode === 'WEIGHTED_ROUND_ROBIN' ? Math.min(Math.max(Math.round(member.weight), 1), 10) : 1;
    for (let i = 0; i < slots; i++) {
      ring.push(member);
    }
  }

  let cursor = startCursor % ring.length;
  const assignments: RoundRobinAssignment[] = itemIds.map((itemId, idx) => {
    const chosen = ring[cursor];
    cursor = (cursor + 1) % ring.length;
    return {
      itemId,
      assignedToId: chosen.id,
      assignedToName: chosen.name,
      algorithm: mode,
      turnIndex: idx,
    };
  });

  return { assignments, nextCursor: cursor };
}
