import Phaser from 'phaser';
import HomeScene from './scene/HomeScene';
import TownScene from './scene/TownScene';
import io from 'socket.io-client';

const GOOGLE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbzHkGZmUGs8F11Bsih1DWYFCHBqG8ZLEEsMThN_GrQ7j_pvTxSyW0b9y3LRiMPf-857/exec';

let username = localStorage.getItem('phaser_username');
if (!username) {
  username = prompt("Enter your username:");
  if (username) localStorage.setItem('phaser_username', username);
}

if (!username) {
  alert("Username is required to play.");
  throw new Error("❌ No username provided");
}

// ✅ Step 1: Create socket early
// Use same-origin if client is served by the Node server; otherwise allow an override
 const SOCKET_URL =
   window.__SOCKET_URL__ ||          // optional: inject via <script> before bundle
   (location.hostname === 'localhost'
     ? 'http://localhost:3000'
     : location.origin);             // production: same origin as the hosted page
 const socket = io(SOCKET_URL, { transports: ['websocket', 'polling'] });

fetch(`${GOOGLE_SCRIPT_URL}?username=${username}`)
  .then(response => response.json())
  .then(data => {
    console.log('✅ Player loaded:', data);

    // ✅ Step 2: Create gameState including socket and allClaims
    const gameState = {
      currentScene: data.lastScene || 'TownScene',
      player: {
        username: data.username,
        x: Number(data.posX) || 100,
        y: Number(data.posY) || 100,
        level: Number(data.level) || 1,
        tokens: Number(data.tokens) || 0,
        avatar: data.avatar || 'player_right',
        viewingHouseOwner: '',
        houseId: data.houseId || '',
        placedFurniture: data.placedFurniture || ''
      },
      inventory: (data.ownedItems || '').split(',').filter(x => x),
      allClaims: data.allClaims || [],
      isLoggedIn: true,
      scriptUrl: GOOGLE_SCRIPT_URL,
      socket
    };

    const config = {
      type: Phaser.AUTO,
      width: window.innerWidth,
      height: window.innerHeight,
      parent: 'game-container',
      pixelArt: true,
      physics: {
        default: 'arcade',
        arcade: {
          debug: false
        }
      },
      scene: [new TownScene(gameState), new HomeScene(gameState)]
    };

    const game = new Phaser.Game(config);

    // ✅ Responsive resizing
    window.addEventListener('resize', () => {
      game.scale.resize(window.innerWidth, window.innerHeight);
    });
  })
  .catch(err => {
    console.error('❌ Failed to load player data:', err);
    alert('Error loading player data.');
  });
