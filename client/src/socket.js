// Socket.IO connects to the separately deployed backend in production.
import { io } from 'socket.io-client';

const apiUrl = import.meta.env.VITE_API_URL;
const socketUrl = import.meta.env.VITE_SOCKET_URL || (apiUrl ? new URL(apiUrl).origin : window.location.origin);

const socket = io(socketUrl, { autoConnect: false });

export default socket;
