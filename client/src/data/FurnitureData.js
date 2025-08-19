// 📁 src/data/FurnitureData.js
import furnitureMap from './FurnitureObjects.json';

const furnitureObjects = furnitureMap.layers
  .find(layer => layer.name === 'FurnitureObjects')
  .objects;

// Group by name
const grouped = {};

for (const obj of furnitureObjects) {
  const { name, x, y, width, height, properties = [], gid } = obj;

  if (!name || name.trim() === '') continue;

  const costProp = properties.find(p => p.name === 'cost')?.value;
  const levelProp = properties.find(p => p.name === 'level')?.value;
  const cost = costProp !== undefined ? parseInt(costProp) : Math.floor(Math.random() * 451 + 50);  // 50–500
  const level = levelProp !== undefined ? parseInt(levelProp) : Math.floor(Math.random() * 5 + 1);   // 1–5

  if (!grouped[name]) {
    grouped[name] = {
      name,
      key: 'furniture1', // 🧠 Change this if you split assets later
      cost,
      level,
      tiles: []
    };
  }

  grouped[name].tiles.push({
    x: Math.round(x / 16) * 16,
    y: Math.round(y / 16) * 16,
    width: Math.round(width),
    height: Math.round(height),
    gid
  });
}

// Tileset details (⚠️ update if your atlas changes)
const TILESET_WIDTH = 13; // Number of tiles horizontally
const TILE_SIZE = 16;

function gidToTilesetCoords(gid) {
  const index = gid - 1;
  return {
    x: (index % TILESET_WIDTH) * TILE_SIZE,
    y: Math.floor(index / TILESET_WIDTH) * TILE_SIZE
  };
}

export const ITEMS = Object.values(grouped).map(item => {
  if (item.tiles.length === 0) return null;

  // Assume each object is a "tile object" from Tiled with fields: { gid, x, y, width, height }
  const xs  = item.tiles.map(t => t.x);
  const ysT = item.tiles.map(t => t.y - t.height); // 👈 convert bottom-y to top-y
  const x2s = item.tiles.map(t => t.x + t.width);
  const y2s = item.tiles.map(t => (t.y - t.height) + t.height);

  const minX = Math.min(...xs);
  const minY = Math.min(...ysT);
  const maxX = Math.max(...x2s);
  const maxY = Math.max(...y2s);

  // helper: gid -> crop coordinates on the sheet
  function gidToCrop(gid) {
    const TILE = 16;
    const FIRST_GID = 1;     // update to your tileset's firstgid if different
    const SHEET_COLS = 13;   // imageWidth / TILE  (e.g., 208 / 16 = 13)
    const idx = gid - FIRST_GID;               // 0-based
    const cx  = (idx % SHEET_COLS) * TILE;
    const cy  = Math.floor(idx / SHEET_COLS) * TILE;
    return { cx, cy };
  }

  const localTiles = item.tiles.map(t => {
    const topY = t.y - t.height; // 👈 top-left
    const { cx, cy } = gidToCrop(t.gid);
    return {
      localX: t.x - minX,          // local top-left
      localY: topY - minY,
      width: t.width,
      height: t.height,
      gid: t.gid,
      cropX: cx,                   // for setCrop()
      cropY: cy
    };
  });

  return {
    name: item.name,
    key: item.key,
    cost: item.cost,
    level: item.level,
    width:  maxX - minX,
    height: maxY - minY,
    allTiles: localTiles
  };
}).filter(Boolean);

// 🧪 Debug
console.log('✅ Furniture items loaded:', ITEMS.length);
console.log('🪑 Sample item:', ITEMS[0]);
