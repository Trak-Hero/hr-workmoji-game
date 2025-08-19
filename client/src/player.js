export default class Player extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, avatarKey, username, socket) {
    super(scene, x, y, avatarKey);

    this.scene = scene;
    this.avatarKey = avatarKey;
    this.username = username;
    this.socket = socket; // ✅ Save the passed-in socket

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setCollideWorldBounds(true);
    this.setSize(16, 16);
    this.setOffset(8, 16);

    this.speed = 2;
    this.cursors = scene.input.keyboard.createCursorKeys();
  }

  update() {
    if (!this.cursors || !this.anims) return;

    let moved = false;

    if (this.cursors.left.isDown) {
      this.x -= this.speed;
      this.anims.play('walk-left', true);
      moved = true;
    } else if (this.cursors.right.isDown) {
      this.x += this.speed;
      this.anims.play('walk-right', true);
      moved = true;
    } else {
      this.anims.stop();
    }

    if (this.cursors.up.isDown) {
      this.y -= this.speed;
      moved = true;
    } else if (this.cursors.down.isDown) {
      this.y += this.speed;
      moved = true;
    }

    if (moved) {
      this.setDepth(this.y);
      if (this.socket) {
        this.socket.emit('playerMoved', {
          username: this.username,
          x: this.x,
          y: this.y
        });
      } else {
        console.warn('⚠️ No socket found in Player instance!');
      }
    }
  }
}
