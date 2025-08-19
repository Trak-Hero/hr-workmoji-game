// server.js
import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

const app = express();

// --- CORS: allow only your client origin (set in Render env var) ---
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
app.use(cors({ origin: CORS_ORIGIN, credentials: true }));

// If you plan to serve the built client from this same service:
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIR = path.join(__dirname, 'public'); // or 'dist' if you build
app.use(express.static(CLIENT_DIR));

// A simple health check endpoint
app.get('/health', (_req, res) => res.send('ok'));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: CORS_ORIGIN, credentials: true },
  transports: ['websocket', 'polling'], // Render supports websockets
});

const players = {}; // { socket.id: { username, x, y, scene } }

io.on('connection', socket => {
  console.log('🟢 Connected:', socket.id);

  socket.on('newPlayer', (playerData) => {
    players[socket.id] = {
      username: playerData.username,
      x: playerData.x,
      y: playerData.y,
      scene: playerData.scene || 'TownScene'
    };

    const others = Object.values(players).filter(p => p.username !== playerData.username);
    socket.emit('otherPlayers', others);

    io.emit('playerJoined', players[socket.id]);
  });

  socket.on('playerMove', (data) => {
    if (!players[socket.id]) return;
    players[socket.id].x = data.x;
    players[socket.id].y = data.y;
    io.emit('playerMoved', {
      username: players[socket.id].username,
      x: data.x,
      y: data.y
    });
  });

  socket.on('disconnect', () => {
    const p = players[socket.id];
    delete players[socket.id];
    if (p) io.emit('playerLeft', p.username);
    console.log('🔴 Disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT} (CORS_ORIGIN=${CORS_ORIGIN})`);
});
