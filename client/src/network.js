// src/network.js
import { io } from "socket.io-client";

const SOCKET_URL =
   window.__SOCKET_URL__ ||
   (location.hostname === 'localhost'
     ? 'http://localhost:3000'
     : location.origin);
 const socket = io(SOCKET_URL, { transports: ['websocket', 'polling'] });


// Export socket to use in other parts of your client code
export default socket;
