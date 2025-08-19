// 📁 src/scenes/HomeScene.js
import Phaser from 'phaser';
import Player from '../player.js';
import FurnitureManager from '../FurnitureManager.js';
import FurnitureShop from '../ui/FurnitureShop.js';
import gameState from '../gameState.js'; // make sure this is at the top

export default class HomeScene extends Phaser.Scene {
  constructor(gameState) {
    super({ key: 'HomeScene' });
    this.gameState = gameState;
  }

  preload() {
    this.load.image('tiles_floors', 'assets/tiles/TopDownHouse_FloorsAndWalls.png');
    this.load.image('tiles_open_doors', 'assets/tiles/TopDownHouse_FloorsAndWalls_OpenDoors.png');
    this.load.image('tiles_doors_windows', 'assets/tiles/TopDownHouse_DoorsAndWindows.png');
    this.load.audio('bgMusic', 'assets/audio/home1.mp3');
    this.load.audio('bgmTown', 'assets/audio/town1.mp3');

    // ✅ FIXED: load as plain image, not spritesheet
    this.load.image('furniture1', 'assets/furniture/TopDownHouse_FurnitureState1.png');

    this.load.spritesheet('furniture2', 'assets/furniture/TopDownHouse_FurnitureState2.png', {
      frameWidth: 48,
      frameHeight: 48
    });

    this.load.spritesheet('small_items', 'assets/furniture/TopDownHouse_SmallItems.png', {
      frameWidth: 32,
      frameHeight: 32
    });

    this.load.image('interior_extra', 'assets/furniture/interior free.png');
    this.load.spritesheet('player_left', 'assets/characters/player_left.png', { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet('player_right', 'assets/characters/player_right.png', { frameWidth: 32, frameHeight: 32 });
  }

  create() {
    const gameState = this.gameState;
    const socket = gameState.socket;
    this.socket = socket;
    const ownerUsername = gameState.viewingHouseOwner || gameState.player.username;

    this.input.topOnly = false;

    const bg = this.add.image(0, 0, 'tiles_floors').setOrigin(0).setScale(9);
    const scale = 9;
    const roomWidth = 270 * scale;
    const roomHeight = 192 * scale;
    this.physics.world.setBounds(0, 0, roomWidth, roomHeight);
    this.cameras.main.setBounds(0, 0, roomWidth, roomHeight);

    this.createAnimations();
    this.otherPlayers = {};

    document.getElementById('usernameDisplay').textContent = `👤 Player: ${this.gameState.player.username}`;
    document.getElementById('levelDisplay').textContent = `🧪 Level: ${this.gameState.player.level}`;
    document.getElementById('tokenDisplay').textContent = `🪙 Tokens: ${this.gameState.player.tokens}`;


    // ✅ Pause town music
    if (this.gameState.bgmTown && this.gameState.bgmTown.isPlaying) {
      this.gameState.bgmTown.pause();
    }

    // ✅ Play home music
    if (!this.gameState.bgmHome) {
      this.gameState.bgmHome = this.sound.add('bgMusic', { loop: true, volume: 0.5 });
      this.gameState.bgmHome.play();
    } else {
      this.gameState.bgmHome.resume();
    }

    this.add.text(25, 405, '🏘️ Go to Town', {
      fontSize: '16px',
      fill: '#ffffff',
      fontFamily: 'monospace',
      backgroundColor: 'rgba(0,0,0,0.6)',
      padding: { x: 8, y: 4 },
      borderRadius: 4
    }).setDepth(1000);

    // 🪑 FurnitureManager (early)
    this.furnitureManager = new FurnitureManager(this, { snap: 16 });

    // ✅ Create player
    const { x, y, avatar } = gameState.player;
    this.player = new Player(this, x, y, avatar, gameState.player.username, socket);
    this.player.setScale(5);
    this.physics.add.existing(this.player);
    this.player.setDepth(9999);
    this.cameras.main.startFollow(this.player);
    this.cameras.main.setZoom(1);
    this.cursors = this.input.keyboard.createCursorKeys();

    // 🔄 Helper to load furniture and enable collision
    const loadFurniture = (furnitureData) => {
      try {
        const parsedData = typeof furnitureData === 'string' ? JSON.parse(furnitureData) : furnitureData;
        this.furnitureManager.loadFurniture(parsedData);
        this.furnitureManager.furniture.forEach(f => {
          this.physics.add.collider(this.player, f.container);
        });
      } catch (err) {
        console.warn('⚠️ Could not parse furniture data:', err);
      }
    };

    // 🛋️ If viewing own house, use local cached data
    if (ownerUsername === gameState.player.username && gameState.player.placedFurniture) {
      loadFurniture(gameState.player.placedFurniture);

      const level = parseInt(gameState.player.level || '0', 10);
      const unlockedItems = (gameState.player.unlockedItems || '').split(',');
      this.furnitureShop = new FurnitureShop(this, this.furnitureManager, {
        level,
        unlockedItems
      });

      const shopBtn = document.getElementById('shop-btn');
      if (shopBtn && !shopBtn._clickBound) {
        shopBtn.addEventListener('click', () => this.toggleShopMenu());
        shopBtn._clickBound = true;
      }

      this.gameState.player.level = level;
    } else {
      // 🧍 Visiting someone else's house — fetch from server
      fetch(`${gameState.scriptUrl}?username=${ownerUsername}`)
        .then(res => res.json())
        .then(ownerData => {
          const furnitureData = ownerData.placedFurniture || '[]';
          loadFurniture(furnitureData);

          const level = parseInt(ownerData.level || '0', 10);
          const unlockedItems = (ownerData.unlockedItems || '').split(',');
          this.furnitureShop = new FurnitureShop(this, this.furnitureManager, {
            level,
            unlockedItems
          });

          const shopBtn = document.getElementById('shop-btn');
          if (shopBtn && !shopBtn._clickBound) {
            shopBtn.addEventListener('click', () => this.toggleShopMenu());
            shopBtn._clickBound = true;
          }

          this.gameState.player.level = level;
        });
    }

    // 🌐 Multiplayer setup
    this.socket.emit('newPlayer', { username: gameState.player.username, x, y });

    this.socket.on('otherPlayers', players => {
      players.forEach(player => {
        if (player.username !== gameState.player.username) {
          this.addOtherPlayer(player);
        }
      });
    });

    this.socket.on('playerJoined', player => {
      if (player.username !== gameState.player.username && !this.otherPlayers[player.username]) {
        this.addOtherPlayer(player);
      }
    });

    this.socket.on('playerMoved', player => {
      const other = this.otherPlayers[player.username];
      if (other) {
        other.sprite.setPosition(player.x, player.y);
        other.label.setPosition(player.x, player.y - 20);
      }
    });

    this.socket.on('playerLeft', username => {
      const other = this.otherPlayers[username];
      if (other) {
        other.sprite.destroy();
        other.label.destroy();
        delete this.otherPlayers[username];
      }
    });

    // 🚪 Door logic
    this.doorZone = this.add.zone(10, 420, 32, 32);
    this.physics.add.existing(this.doorZone);
    this.doorZone.body.setAllowGravity(false);
    this.doorZone.body.setImmovable(true);

    this.allowExit = false;
    this.time.delayedCall(1500, () => {
      this.allowExit = true;
    });

    this.physics.add.overlap(this.player, this.doorZone, () => {
      if (this.allowExit) {
        gameState.viewingHouseOwner = '';
        this.scene.start('TownScene');
      }
    }, null, this);
  }

  toggleShopMenu() {
    if (this.furnitureShop) {
      this.furnitureShop.toggle();
    }
  }

  createAnimations() {
    this.anims.create({
      key: 'walk-left',
      frames: this.anims.generateFrameNumbers('player_left', { start: 0, end: 3 }),
      frameRate: 8,
      repeat: -1
    });

    this.anims.create({
      key: 'walk-right',
      frames: this.anims.generateFrameNumbers('player_right', { start: 0, end: 3 }),
      frameRate: 8,
      repeat: -1
    });
  }

  addOtherPlayer(playerData) {
    const sprite = this.add.sprite(playerData.x, playerData.y, 'player_right').setScale(5);
    const label = this.add.text(playerData.x, playerData.y - 15, playerData.username, {
      fontSize: '13px',
      fill: '#fff',
      backgroundColor: 'rgba(0,0,0,0.4)',
      padding: { x: 4, y: 2 }
    }).setOrigin(0.5);

    this.otherPlayers[playerData.username] = { sprite, label };
  }

  update(time, delta) {
    if (!this.player) return;

    this.player.update(this.cursors);

    const { username } = this.gameState.player;
    const { x, y } = this.player;
    this.gameState.player.x = x;
    this.gameState.player.y = y;

    this.socket.emit('playerMove', { username, x, y });

    if (!this.lastSaveTime) this.lastSaveTime = 0;
    if (time - this.lastSaveTime > 5000) {
      this.lastSaveTime = time;
      const url = `${this.gameState.scriptUrl}?username=${username}&posX=${x}&posY=${y}&scene=${this.scene.key}`;
      fetch(url).then(res => res.json()).then(console.log).catch(console.error);
    }

    // ✅ Ensure furniture placement update runs
    this.furnitureManager.update();
  }

  loadSavedFurniture() {
    const username = this.gameState.viewingHouseOwner || this.gameState.player.username;

    fetch(`${this.gameState.scriptUrl}?username=${username}`)
      .then(res => res.json())
      .then(data => {
        if (data.placedFurniture) {
          const furnitureData = JSON.parse(data.placedFurniture);
          this.furnitureManager.loadFurniture(furnitureData);
          console.log('🪑 Loaded furniture:', furnitureData);
        }
      })
      .catch(err => console.error('❌ Failed to load furniture:', err));
  }

}
