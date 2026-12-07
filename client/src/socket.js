// client/src/socket.js
import { io } from 'socket.io-client';

const socket = io(window.location.origin, {
  autoConnect: false // Подключаем вручную в App.jsx
});

export default socket;