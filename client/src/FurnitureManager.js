import { ITEMS } from './data/FurnitureData.js';

// 📁 src/FurnitureManager.js
export default class FurnitureManager {
  constructor(scene) {
    this.scene = scene;
    this.furniture = [];
    this.selectedPreview = null;
    this.placingItem = null;
    this.snap = 16;
    this.scale = 4;

    this.enterKey = this.scene.input.keyboard.addKey('ENTER');
    this.escapeKey = this.scene.input.keyboard.addKey('ESC');
  }

  startPlacing(itemName) {
    const item = ITEMS.find(i => i.name === itemName);
    if (!item) { console.error('Item not found:', itemName); return; }

    this.placingItem = item;

    // Top-left anchored container (Phaser Containers are inherently top-left)
    this.selectedPreview = this.scene.add.container(0, 0)
      .setAlpha(0.6)
      .setDepth(10000);

    try {
      const scale = this.scale;
      const TILE = this.snap; // 16

      if (item.allTiles && item.allTiles.length > 0) {
        // inside startPlacing(...) when building the preview container
        item.allTiles.forEach(t => {
          const img = this.scene.add.image(
              (t.localX * this.scale) - (t.cropX * this.scale),   // 👈 compensate crop X
              (t.localY * this.scale) - (t.cropY * this.scale),   // 👈 compensate crop Y
              item.key
            )
            .setOrigin(0, 0)                                      // top-left
            .setCrop(t.cropX, t.cropY, 16, 16)
            .setScale(this.scale)
            .setTint(0x00ff00);

          this.selectedPreview.add(img);
        });
        this.selectedPreview.setSize(item.width * this.scale, item.height * this.scale);

      } else if (item.tilesetRect) {
        const { x: tx, y: ty, w, h } = item.tilesetRect;
        const img = this.scene.add.image(0, 0, item.key)
          .setCrop(tx, ty, w, h)
          .setOrigin(0, 0)        // top-left
          .setScale(scale)
          .setTint(0x00ff00);
        this.selectedPreview.add(img);
        this.selectedPreview.setSize(w * scale, h * scale);
      }

      // Pointer follow
      this.scene.input.topOnly = false;
      this.scene.input.on('pointermove', this._onPointerMove, this);

      // snap immediately to cursor
      this._onPointerMove(this.scene.input.activePointer);

    } catch (e) {
      console.error('Error creating preview:', e);
      this.cancelPlacing();
    }
  }

  cancelPlacing() {
    if (this.selectedPreview) {
      this.selectedPreview.destroy();
      this.selectedPreview = null;
    }
    
    // Remove event listeners
    this.scene.input.off('pointermove', this._onPointerMove, this);
    
    this.placingItem = null;
    console.log('Placement cancelled');
  }

  confirmPlacement() {
    if (!this.placingItem || !this.selectedPreview) return;

    const cost = Number(this.placingItem.cost || 0);
    const player = this.scene.gameState.player;

    // 1) Block if not enough tokens
    if (cost > 0 && (player.tokens ?? 0) < cost) {
      this.scene.sound?.play?.('error'); // optional
      this.scene.add.text(this.selectedPreview.x, this.selectedPreview.y - 20, 'Not enough tokens', {
        fontFamily: 'monospace', fontSize: '12px', color: '#ff6666', backgroundColor: '#000000aa'
      }).setDepth(100000).setScrollFactor(0);
      return;
    }

    try {
      // 2) Place furniture (same render logic you used in startPlacing)
      const placed = this.scene.add.container(this.selectedPreview.x, this.selectedPreview.y)
        .setDepth(this.selectedPreview.depth - 1);

      if (this.placingItem.allTiles && this.placingItem.allTiles.length > 0) {
        const TILE = this.snap;  // 16
        const S = this.scale;

        this.placingItem.allTiles.forEach(t => {
          const img = this.scene.add.image(
            (t.localX * S) - (t.cropX * S),   // compensate crop offset
            (t.localY * S) - (t.cropY * S),
            this.placingItem.key
          )
            .setOrigin(0, 0)
            .setCrop(t.cropX, t.cropY, TILE, TILE)
            .setScale(S);

          placed.add(img);
        });

        placed.setSize(this.placingItem.width * S, this.placingItem.height * S);

      } else if (this.placingItem.tilesetRect) {
        const { x: tx, y: ty, w, h } = this.placingItem.tilesetRect;
        const S = this.scale;

        const img = this.scene.add.image(-tx * S, -ty * S, this.placingItem.key)
          .setOrigin(0, 0)
          .setCrop(tx, ty, w, h)
          .setScale(S);

        placed.add(img);
        placed.setSize(w * S, h * S);
      }

      placed.setInteractive().on('pointerdown', (pointer, _lx, _ly, evt) => {
        if (pointer.rightButtonDown()) {
          this.removeFurniture(placed);
          evt.stopPropagation();
        }
      });

      // Collider (center-based)
      const cx = placed.x + placed.width / 2;
      const cy = placed.y + placed.height / 2;
      const coll = this.scene.add.rectangle(cx, cy, placed.width, placed.height, 0x000000, 0);
      this.scene.physics.add.existing(coll);
      coll.body.setImmovable(true).setAllowGravity(false);
      this.scene.physics.add.collider(this.scene.player, coll);

      this.furniture.push({
        container: placed,
        collider: coll,
        item: JSON.parse(JSON.stringify(this.placingItem)),
        x: placed.x,
        y: placed.y
      });

      // 3) Save layout first
      this.saveFurnitureToSheet?.();

      // 4) Spend tokens (and update HUD state)
      if (cost > 0) {
        this._spendTokens(cost).catch(err => {
            console.error('Spend failed:', err);
            // optional rollback code...
        });
      }

      this.cancelPlacing();

    } catch (e) {
      console.error('Error placing furniture:', e);
      this.cancelPlacing();
    }
  }

  removeFurniture(container) {
    const index = this.furniture.findIndex(f => f.container === container);
    if (index !== -1) {
      this.furniture[index].container.destroy();
      this.furniture.splice(index, 1);
      console.log('Furniture removed');
    }
  }

  _onPointerMove(pointer) {
    if (!this.selectedPreview || !this.placingItem) return;

    const cam = this.scene.cameras.main;
    const worldX = pointer.worldX ?? (pointer.x / cam.zoom + cam.scrollX);
    const worldY = pointer.worldY ?? (pointer.y / cam.zoom + cam.scrollY);

    const step = this.snap * this.scale; // e.g. 16 * 4 = 64
    const snappedX = Math.round(worldX / step) * step;
    const snappedY = Math.round(worldY / step) * step;

    this.selectedPreview.setPosition(snappedX, snappedY);
  }


  // Render all furniture from saved data

  loadFurniture(placedItems) {
    // Expect an array of { name, key, x, y, ... } saved previously
    if (!Array.isArray(placedItems)) return;

    placedItems.forEach(saved => {
      // Find the base item definition from your ITEMS catalog
      const base = ITEMS.find(i => i.name === saved.name);
      if (!base) {
        console.warn(`⚠️ Furniture "${saved.name}" not found in ITEMS; skipping.`);
        return;
      }

      // Render a visual container using the same pipeline as placement
      const rendered = this._renderFurniture({ ...base, x: saved.x, y: saved.y });
      rendered.setDepth(saved.y);

      // Create a collider rectangle (center-anchored), same as confirmPlacement
      const cx = rendered.x + rendered.width / 2;
      const cy = rendered.y + rendered.height / 2;
      const coll = this.scene.add.rectangle(cx, cy, rendered.width, rendered.height, 0x000000, 0);
      this.scene.physics.add.existing(coll);
      coll.body.setImmovable(true).setAllowGravity(false);
      this.scene.physics.add.collider(this.scene.player, coll);

      // Push in the SAME shape used when placing new furniture
      this.furniture.push({
        container: rendered,
        collider: coll,
        item: JSON.parse(JSON.stringify(base)), // store the item spec we used
        x: saved.x,
        y: saved.y
      });
    });
  }

  update() {
    // Confirm placement with Enter
    if (Phaser.Input.Keyboard.JustDown(this.enterKey)) {
      this.confirmPlacement();
    }
    
    // Cancel placement with Escape
    if (Phaser.Input.Keyboard.JustDown(this.escapeKey)) {
      this.cancelPlacing();
    }
  }

  // Get save data for all placed furniture
  getSaveData() {
    // Produce a compact, stable payload the backend expects
    // Backward-compat: if some legacy entries lack `item`, fall back to the object itself.
    return this.furniture.map(entry => {
      const it = entry.item || entry; // legacy safeguard
      if (!it || !it.name) return null;

      // Prefer the explicitly tracked x/y; fallback to container position if needed
      const x = (typeof entry.x === 'number') ? entry.x : (entry.container?.x ?? 0);
      const y = (typeof entry.y === 'number') ? entry.y : (entry.container?.y ?? 0);

      return {
        name: it.name,
        key: it.key,
        x,
        y,
        // Keep minimal extras if you rely on them elsewhere:
        rect: it.tilesetRect || {},
        gid: it.gid ?? ''
      };
    }).filter(Boolean);
  }

  saveFurnitureToSheet() {
    try {
      const furnitureData = this.getSaveData();
      const player = this.scene.gameState?.player;
      const scriptUrl = this.scene.gameState?.scriptUrl;

      if (!player?.username || !scriptUrl) {
        console.warn('Skipping save: missing username or scriptUrl');
        return;
      }

      // Let URLSearchParams handle encoding — DO NOT pre-encode JSON
      const params = new URLSearchParams({
        username: player.username,
        placedFurniture: JSON.stringify(furnitureData)
      });

      fetch(`${scriptUrl}?${params.toString()}`)
        .then(r => {
          // Some Apps Script deployments return 200 with plain text;
          // try JSON first, fallback to text for logging.
          const ct = r.headers.get('content-type') || '';
          if (ct.includes('application/json')) return r.json();
          return r.text().then(t => ({ _raw: t }));
        })
        .then(resp => {
          console.log('✅ Furniture saved to sheet', resp);
        })
        .catch(err => {
          console.error('❌ Error saving furniture:', err);
        });

    } catch (e) {
      console.error('❌ saveFurnitureToSheet() failed:', e);
    }
  }
  
  _renderFurniture(item, alpha = 1, tint = null) {
    const S = this.scale;
    const TILE = this.snap || 16;

    // Top-left anchored container at saved position
    const container = this.scene.add.container(item.x || 0, item.y || 0)
      .setAlpha(alpha);

    if (item.allTiles && item.allTiles.length > 0) {
      const tiles = item.allTiles;

      // Derive logical size if not stored on the item
      const minLX = Math.min(...tiles.map(t => t.localX || 0));
      const minLY = Math.min(...tiles.map(t => t.localY || 0));
      const maxRX = Math.max(...tiles.map(t => (t.localX || 0) + (t.width || TILE)));
      const maxBY = Math.max(...tiles.map(t => (t.localY || 0) + (t.height || TILE)));
      const logicalW = (item.width  != null ? item.width  : (maxRX - minLX));
      const logicalH = (item.height != null ? item.height : (maxBY - minLY));

      tiles.forEach(t => {
        // NEW: use cropX/cropY; compensate crop offset; origin at top-left
        const img = this.scene.add.image(
          (t.localX * S) - (t.cropX * S),
          (t.localY * S) - (t.cropY * S),
          item.key
        )
          .setOrigin(0, 0)
          .setCrop(t.cropX, t.cropY, TILE, TILE)
          .setScale(S);

        if (tint) img.setTint(tint);
        container.add(img);
      });

      container.setSize(logicalW * S, logicalH * S);
      // Use y + height for draw ordering, so taller items layer correctly
      container.setDepth((item.y || 0) + (logicalH * S));

    } else if (item.tilesetRect) {
      // Single-tile fallback (still using crop); compensate offset the same way
      const { x: tx, y: ty, w, h } = item.tilesetRect;
      const img = this.scene.add.image(-tx * S, -ty * S, item.key)
        .setOrigin(0, 0)
        .setCrop(tx, ty, w, h)
        .setScale(S);

      if (tint) img.setTint(tint);
      container.add(img);
      container.setSize(w * S, h * S);
      container.setDepth((item.y || 0) + (h * S));
    }

    return container;
  }

  async _spendTokens(amount) {
    const player = this.scene.gameState.player;
    const qs = new URLSearchParams({
      action: 'spendTokens',       // <- your Apps Script should handle this
      username: player.username,
      amount: String(amount)
    });

    const url = `${this.scene.gameState.scriptUrl}?${qs.toString()}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Spend failed (${res.status})`);
    const data = await res.json();

    // Expect your script to return the new balance, e.g. { success:true, tokens: #### }
    if (!data?.success) throw new Error(data?.message || 'Spend failed');

    // Update local state so the HUD reflects the change immediately
    player.tokens = Number(data.tokens ?? player.tokens);
    // If you show tokens on-screen somewhere, update it here (emit event / call UI)
    this.scene.events.emit('tokens:changed', player.tokens);

    return data;
  }
}