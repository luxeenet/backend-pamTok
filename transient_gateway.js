const WebSocket = require('ws');

// In-memory connection map for sub-50ms O(1) routing
const activeConnections = new Map(); // Map<userId, WebSocket>

function initializeGateway(server) {
  const wss = new WebSocket.Server({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    // Basic path parsing (e.g. /gateway?userId=123)
    const url = new URL(request.url, `http://${request.headers.host}`);
    const userId = url.searchParams.get('userId');

    if (!userId) {
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request, userId);
    });
  });

  wss.on('connection', (ws, request, userId) => {
    // Store user connection
    activeConnections.set(userId, ws);
    console.log(`[Gateway] User connected: ${userId} (Total: ${activeConnections.size})`);

    // Setup ping-pong heartbeats to purge dead TCP sockets
    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    // Flush any pending offline messages
    flushOfflineQueue(userId, ws);

    ws.on('message', async (message) => {
      try {
        const payload = JSON.parse(message);
        await routeMessage(userId, payload, ws);
      } catch (err) {
        ws.send(JSON.stringify({ event: 'error', message: 'Invalid payload format' }));
      }
    });

    ws.on('close', () => {
      activeConnections.delete(userId);
      console.log(`[Gateway] User disconnected: ${userId}`);
    });

    ws.on('error', (err) => {
      console.error(`[Gateway] Socket error for ${userId}:`, err);
    });
  });

  // Keep-alive check interval (30 seconds)
  const interval = setInterval(() => {
    wss.clients.forEach((ws) => {
      if (ws.isAlive === false) {
        return ws.terminate();
      }
      ws.isAlive = false;
      ws.ping();
    });
  }, 30000);

  wss.on('close', () => {
    clearInterval(interval);
  });

  return wss;
}

/**
 * Routes messaging payload between socket connections
 */
async function routeMessage(senderId, payload, senderSocket) {
  const { recipientId, content, type, localId, chatTopicId } = payload;
  const messageId = generateMessageId(); // Mock or database ObjectId generation

  // 1. Send instant Server-ACK back to sender (Single Tick confirmation)
  senderSocket.send(JSON.stringify({
    event: 'SERVER_RECEIVED',
    localId: localId,
    messageId: messageId,
    status: 2 // Sent status
  }));

  // 2. Lookup recipient in O(1) connection map
  if (activeConnections.has(recipientId)) {
    const recipientSocket = activeConnections.get(recipientId);
    
    // Route instantly
    recipientSocket.send(JSON.stringify({
      event: 'message',
      data: {
        id: messageId,
        chatTopicId,
        senderUserId: senderId,
        receiverUserId: recipientId,
        message: content,
        messageType: type,
        createdAt: new Date().toISOString(),
        status: 2 // Sent
      }
    }));

    // Trigger Client Delivered ACK (Double Gray Ticks) back to sender
    senderSocket.send(JSON.stringify({
      event: 'CLIENT_DELIVERED',
      messageId: messageId
    }));
  } else {
    // Recipient is offline: store to DB/Redis queue
    await enqueueOfflineMessage(recipientId, {
      messageId,
      chatTopicId,
      senderUserId: senderId,
      message: content,
      messageType: type
    });
  }
}

function flushOfflineQueue(userId, ws) {
  // Read offline messages from MongoDB/Redis, transmit in batch, and clear
  console.log(`[Gateway] Flushing offline queue for user: ${userId}`);
}

async function enqueueOfflineMessage(userId, message) {
  // Persist to MongoDB/Redis offline table
  console.log(`[Gateway] Enqueued offline message for ${userId}`);
}

function generateMessageId() {
  return require('crypto').randomBytes(12).toString('hex');
}

module.exports = { initializeGateway };
