// Stamina: sprinting and pressing drain it; a drained player is slower
// and misplaces passes; it recovers slowly in play and faster at halftime.
// Rolling substitutions exist because stamina is a real resource.
export function drainStamina(p, amount) {
  p.stamina = Math.max(0, p.stamina - amount);
}

export function recoverStamina(players, dt, halftime) {
  for (const p of players) {
    if (!p.onCourt) { p.stamina = Math.min(100, p.stamina + dt * (halftime ? 12 : 2)); continue; }
    // In play: slow recovery when not sprinting or pressing.
    if (!p.pressing) p.stamina = Math.min(100, p.stamina + dt * 0.9);
  }
}

export function halftimeRecovery(players) {
  for (const p of players) p.stamina = Math.min(100, p.stamina + 25);
}

export function teamStamina(players, team) {
  const on = players.filter((p) => p.team === team && p.onCourt && p.role !== 'GK');
  if (!on.length) return 100;
  return Math.round(on.reduce((s, p) => s + p.stamina, 0) / on.length);
}

export function mostDrained(players, team) {
  const on = players.filter((p) => p.team === team && p.onCourt && p.role !== 'GK');
  if (!on.length) return null;
  return on.reduce((a, b) => (a.stamina <= b.stamina ? a : b));
}
