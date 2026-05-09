// pathfinder.js — Generates a random waypoint path across the grid

const PATHFINDER_CONFIG = {
  cols: 20,       // number of grid columns
  rows: 15,       // number of grid rows
  minSegments: 4, // minimum number of turns in the path
  maxSegments: 7, // maximum number of turns in the path
};

/**
 * Generates an ordered array of waypoints {col, row} forming a left-to-right path.
 * The path starts at the left edge, zigzags vertically, and ends at the right edge.
 * @returns {Array<{col: number, row: number}>}
 */
function generatePath() {
  const { cols, rows, minSegments, maxSegments } = PATHFINDER_CONFIG;
  const waypoints = [];

  const numSegments = randInt(minSegments, maxSegments);

  // Start point: column 0, random row
  let currentRow = randInt(2, rows - 3);
  waypoints.push({ col: 0, row: currentRow });

  // Spread turn columns evenly across the grid width
  const segmentWidth = Math.floor((cols - 2) / numSegments);

  for (let i = 0; i < numSegments; i++) {
    const col = segmentWidth * (i + 1);

    // Pick a new row sufficiently different from the current one
    let newRow;
    do {
      newRow = randInt(2, rows - 3);
    } while (Math.abs(newRow - currentRow) < 2);

    // Add the corner (same col, old row then new row)
    waypoints.push({ col, row: currentRow });
    waypoints.push({ col, row: newRow });
    currentRow = newRow;
  }

  // End point: last column, same row
  waypoints.push({ col: cols - 1, row: currentRow });

  return waypoints;
}

/**
 * Converts a waypoint list into a set of {col, row} cells that make up the path.
 * Used to determine which cells are occupied by the path (unbuildable).
 * @param {Array<{col: number, row: number}>} waypoints
 * @returns {Set<string>} set of "col,row" keys representing path cells
 */
function buildPathCells(waypoints) {
  const cells = new Set();

  for (let i = 0; i < waypoints.length - 1; i++) {
    const from = waypoints[i];
    const to   = waypoints[i + 1];

    // Movement is horizontal or vertical only (never diagonal)
    const dc = Math.sign(to.col - from.col);
    const dr = Math.sign(to.row - from.row);

    let c = from.col;
    let r = from.row;
    while (c !== to.col || r !== to.row) {
      cells.add(`${c},${r}`);
      c += dc;
      r += dr;
    }
    cells.add(`${to.col},${to.row}`);
  }

  return cells;
}

/**
 * Returns a random integer between min and max (inclusive).
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
