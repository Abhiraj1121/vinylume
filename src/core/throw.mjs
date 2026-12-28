// Which device a thrown song lands on. The throw is carried a little further along its speed (pixels per second).
export function pickTarget(release, velocity, targets, reach = 110) {
  const ahead = { x: release.x + velocity.x * 0.2, y: release.y + velocity.y * 0.2 };
  let best = null;
  let distance = reach;
  for (const t of targets) {
    // The whole path counts, so a fast throw that passes over a device still lands on it
    const dx = ahead.x - release.x;
    const dy = ahead.y - release.y;
    const along = Math.max(0, Math.min(1, ((t.x - release.x) * dx + (t.y - release.y) * dy) / (dx * dx + dy * dy || 1)));
    const d = Math.hypot(t.x - release.x - dx * along, t.y - release.y - dy * along);
    if (d <= distance) { best = t; distance = d; }
  }
  return best;
}
