import Phaser from 'phaser';
import Player from '../player.js';
import gameState from '../gameState.js';

export default class TownScene extends Phaser.Scene {
  constructor(state) {
    super('TownScene');
    this.gameState = state;
    this.remotePlayers = {};
    this.houses = [];
    this.claimedHouse = null;
  }

  preload() {
    this.load.tilemapTiledJSON('townMap', 'assets/maps/town_map.json');
    this.load.image('Autotile_Grass_and_Dirt_Path_Tileset', 'assets/tilesets/Autotile_Grass_and_Dirt_Path_Tileset.png');
    this.load.image('house1', 'assets/house1.png');
    this.load.image('house2', 'assets/house2.png');
    this.load.image('house3', 'assets/house3.png');
    this.load.image('house4', 'assets/house4.png');
    this.load.image('house5', 'assets/house5.png');
    this.load.image('house6', 'assets/house6.png');
    this.load.image('house8', 'assets/house8.png');
    this.load.spritesheet('player_left', 'assets/characters/player_left.png', { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet('player_right', 'assets/characters/player_right.png', { frameWidth: 32, frameHeight: 32 });
    this.load.audio('bgmTown', 'assets/audio/town1.mp3');
    this.load.audio('bgMusic', 'assets/audio/home1.mp3');
  }

  create() {
    this.gameState.currentScene = 'TownScene';

    // Register input
    this.enterKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.F);

    document.getElementById('usernameDisplay').textContent = `👤 Player: ${this.gameState.player.username}`;
    document.getElementById('levelDisplay').textContent = `🧪 Level: ${this.gameState.player.level}`;
    document.getElementById('tokenDisplay').textContent = `🪙 Tokens: ${this.gameState.player.tokens}`;


    // ✅ Pause home music
    if (this.gameState.bgmHome && this.gameState.bgmHome.isPlaying) {
      this.gameState.bgmHome.pause();
    }

    // ✅ Play town music
    if (!this.gameState.bgmTown) {
      this.gameState.bgmTown = this.sound.add('bgmTown', { loop: true, volume: 0.5 });
      this.gameState.bgmTown.play();
    } else {
      this.gameState.bgmTown.resume();
    }
    // Create map and tileset
    const map = this.make.tilemap({ key: 'townMap' });
    const tileset = map.addTilesetImage('Autotile_Grass_and_Dirt_Path_Tileset', 'Autotile_Grass_and_Dirt_Path_Tileset');

    if (!tileset) {
        console.warn('⚠️ Tileset failed to load.');
        return;
    }

    map.createLayer('Tile Layer 1', tileset, 0, 0);
    map.createLayer('Tile Layer 2', tileset, 0, 0);

    const mapWidth = map.widthInPixels;
    const mapHeight = map.heightInPixels;

    this.physics.world.setBounds(0, 0, mapWidth, mapHeight);
    this.cameras.main.setBounds(0, 0, mapWidth, mapHeight);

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

    // Define fixed house positions
    const houseData = [
        { x: 180, y: 170, type: 'house1' }, { x: 410, y: 180, type: 'house2' }, { x: 300, y: 210, type: 'house3' },
        { x: 530, y: 230, type: 'house4' }, { x: 690, y: 200, type: 'house5' }, { x: 160, y: 340, type: 'house6' },
        { x: 350, y: 330, type: 'house8' }, { x: 480, y: 350, type: 'house1' }, { x: 630, y: 310, type: 'house2' },
        { x: 790, y: 360, type: 'house3' }, { x: 200, y: 480, type: 'house4' }, { x: 370, y: 460, type: 'house5' },
        { x: 540, y: 500, type: 'house6' }, { x: 700, y: 470, type: 'house8' }, { x: 830, y: 440, type: 'house1' },
        { x: 140, y: 620, type: 'house2' }, { x: 320, y: 610, type: 'house3' }, { x: 490, y: 640, type: 'house4' },
        { x: 670, y: 610, type: 'house5' }, { x: 860, y: 620, type: 'house6' }, { x: 180, y: 770, type: 'house8' },
        { x: 380, y: 760, type: 'house1' }, { x: 550, y: 780, type: 'house2' }, { x: 730, y: 750, type: 'house3' },
        { x: 910, y: 770, type: 'house4' }, { x: 160, y: 910, type: 'house5' }, { x: 310, y: 890, type: 'house6' },
        { x: 470, y: 920, type: 'house8' }, { x: 640, y: 900, type: 'house1' }, { x: 820, y: 930, type: 'house2' },
        { x: 220, y: 1080, type: 'house3' }, { x: 410, y: 1060, type: 'house4' }, { x: 580, y: 1080, type: 'house5' },
        { x: 740, y: 1050, type: 'house6' }, { x: 900, y: 1090, type: 'house8' }
    ];

    this.houses = [];
    this.claimedHouse = null;
    const currentUser = this.gameState.player.username;
    const claimedIndex = parseInt(this.gameState.player.houseId);
    const allClaims = this.gameState.allClaims || [];

    houseData.forEach((data, index) => {
        const ownerRecord = allClaims.find(c => parseInt(c.houseIndex) === index);
        const ownerUsername = ownerRecord?.username || null;

        const house = this.add.image(data.x, data.y, data.type)
        .setOrigin(0.5).setDepth(0).setScale(0.15);
        house.setData('index', index);
        house.setData('owner', ownerUsername);

        const labelText = ownerUsername
        ? `${ownerUsername}'s House`
        : 'Press E to claim';

        const labelStyle = ownerUsername
        ? { backgroundColor: 'rgba(255,255,255,0.1)', fill: '#ffeb3b' }
        : { backgroundColor: 'rgba(0,0,0,0.5)', fill: '#ffffff' };

        const label = this.add.text(data.x, data.y - 40, labelText, {
        fontSize: '10px',
        padding: { x: 2, y: 2 },
        ...labelStyle
        }).setOrigin(0.5).setDepth(10).setVisible(true);

        this.houses.push({
        sprite: house,
        label,
        x: data.x,
        y: data.y,
        ownerUsername,
        type: data.type
        });

        // Track if this is the current user's claimed house
        if (!isNaN(claimedIndex) && claimedIndex === index && ownerUsername === currentUser) {
        this.claimedHouse = index;
        }
    });

    // Input key for claiming
    this.claimKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E);

    // Create player
    const { username, x, y, avatar } = this.gameState.player;
    const socket = this.gameState.socket;
    this.player = new Player(this, x, y, avatar, username, socket);
    this.player.setDepth(1);
    this.player.setScale(1);
    this.socket = this.gameState.socket;

    // Camera
    this.cameras.main.startFollow(this.player);
    this.cameras.main.setZoom(6);
    this.cursors = this.input.keyboard.createCursorKeys();

    this.addOtherPlayer = (playerData) => {
    const sprite = this.add.sprite(playerData.x, playerData.y, 'player_right').setScale(1);
    const label = this.add.text(playerData.x, playerData.y - 15, playerData.username, {
      fontSize: '10px',
      fill: '#fff',
      backgroundColor: 'rgba(0,0,0,0.4)',
      padding: { x: 4, y: 2 }
    }).setOrigin(0.5);

    this.otherPlayers[playerData.username] = { sprite, label };
  };

    this.otherPlayers = {}; // just like HomeScene

    // 🌐 Join multiplayer
    this.socket.emit('newPlayer', { username, x, y });

    this.socket.on('otherPlayers', players => {
      players.forEach(player => {
        if (player.username !== username && !this.otherPlayers[player.username]) {
          this.addOtherPlayer(player);
        }
      });
    });

    this.socket.on('playerJoined', player => {
      if (player.username !== username && !this.otherPlayers[player.username]) {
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

    // Setup socket
    if (!this.socket) {
        console.error('❌ gameState.socket is undefined. Cannot emit join-scene.');
        return;
    }

    this.socket.emit('join-scene', {
        scene: 'TownScene',
        username,
        x: this.player.x,
        y: this.player.y
    });

    this.socket.on('players-update', players => {
        Object.keys(players).forEach(id => {
        if (id === this.socket.id) return;
        const data = players[id];
        if (!this.remotePlayers[id]) {
            const remote = new Player(this, data.x, data.y, data.avatar || 'player_left', data.username);
            remote.setAlpha(0.6);
            this.remotePlayers[id] = remote;
        } else {
            this.remotePlayers[id].setPosition(data.x, data.y);
        }
        });

        // Remove disconnected
        Object.keys(this.remotePlayers).forEach(id => {
        if (!players[id]) {
            this.remotePlayers[id].destroy();
            delete this.remotePlayers[id];
        }
        });
    });

    this.socket.on('player-moved', ({ id, x, y }) => {
        if (id !== this.socket.id && this.remotePlayers[id]) {
        this.remotePlayers[id].setPosition(x, y);
        }
    });
    }


    update() {
      if (this.player) {
        this.player.update(this.cursors);

        const { username } = this.gameState.player;
        this.gameState.player.x = this.player.x;
        this.gameState.player.y = this.player.y;

        this.socket.emit('playerMove', {
          username,
          x: this.player.x,
          y: this.player.y
        });

      }

      // 💰 House Prices by type
      const HOUSE_PRICES = {
        house1: 850,
        house2: 950,
        house3: 150,
        house4: 200,
        house5: 200,
        house6: 250,
        house8: 300
      };

      if (Phaser.Input.Keyboard.JustDown(this.claimKey)) {
        this.houses.forEach((house, idx) => {
          const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, house.x, house.y);
          if (dist < 40 && !house.ownerUsername && !this.claimedHouse) {
            const price = HOUSE_PRICES[house.type] || 0;
            const currentTokens = this.gameState.player.tokens || 0;

            if (currentTokens < price) {
              house.label.setText(`Need ${price} tokens`);
              this.time.delayedCall(1200, () => {
                house.label.setText(`Press E to buy (${price} tokens)`);
              });
              return;
            }

            // ✅ Deduct tokens and update game state
            this.gameState.player.tokens = currentTokens - price;
            this.gameState.player.houseId = idx;
            house.ownerUsername = this.gameState.player.username;
            house.label.setText(`${house.ownerUsername}'s House`);
            house.label.setStyle({ backgroundColor: 'rgba(255,255,255,0.1)', fill: '#ffeb3b' });
            this.claimedHouse = idx;

            // ✅ Send claim to backend
            const scriptURL = this.gameState.scriptUrl || 'https://script.google.com/macros/s/AKfycbyxanr6xHShPqLs790isNG4PCvQO5KZ6dqAB-0wZOoqLjJxkS_3ejKjrAkV--nh8DTY/exec';
            const params = new URLSearchParams({
              action: 'claimHouse',
              username: this.gameState.player.username,
              houseIndex: idx,
              cost: price,
              tokens: this.gameState.player.tokens
            });

            const img = new Image();
            img.src = `${scriptURL}?${params.toString()}`;
            console.log('✅ Claimed house and deducted tokens:', img.src);
          }
        });
      }

      // Show/Hide house labels
      this.houses.forEach(house => {
        const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, house.x, house.y);
        house.label.setVisible(dist < 60);

        if (!house.ownerUsername && !this.claimedHouse) {
          const price = HOUSE_PRICES[house.type] || 0;
          house.label.setText(`Press E to buy (${price} tokens)`);
        }
      });

      // Enter house
      if (Phaser.Input.Keyboard.JustDown(this.enterKey)) {
        this.houses.forEach((house, idx) => {
          const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, house.x, house.y);
          if (dist < 40 && house.ownerUsername) {
            this.gameState.viewingHouseOwner = house.ownerUsername;
            this.scene.start('HomeScene');
          }
        });
      }
    }
}
