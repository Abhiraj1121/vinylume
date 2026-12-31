// Island size and position rules, shared by the main process and tests
const shape = require('./island-shape.json');

// Is the pointer still over the expanded island? A small margin forgives the edges.
function isInside(point, bounds, zoom) {
  const half = (shape.open[0] / 2 + 5) * zoom;
  const height = (shape.top + shape.open[1] + 14) * zoom;
  return Math.abs(point.x - (bounds.x + bounds.width / 2)) <= half && point.y >= bounds.y && point.y <= bounds.y + height;
}

// Keeps the whole island window on the screen
function clamp(pos, width, height, area) {
  const between = (v, min, max) => Math.round(Math.min(Math.max(v, min), Math.max(min, max)));
  return { x: between(pos.x, area.x, area.x + area.width - width), y: between(pos.y, area.y, area.y + area.height - height) };
}

module.exports = { shape, isInside, clamp };
