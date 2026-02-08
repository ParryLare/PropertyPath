const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const { logger } = require('../utils/logger');

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

const connectedUsers = new Map(); // Store socket connections by userId

const initializeWebSocket = (io) => {
  // Authentication middleware for WebSocket
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      
      if (!token) {
        return next(new Error('Authentication error'));
      }

      const decoded = jwt.verify(token, JWT_SECRET);
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true
        }
      });

      if (!user) {
        return next(new Error('User not found'));
      }

      socket.userId = user.id;
      socket.user = user;
      next();
    } catch (error) {
      logger.error('WebSocket authentication error:', error);
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket) => {
    logger.info(`User connected: ${socket.userId}`);
    
    // Store connection
    connectedUsers.set(socket.userId, socket.id);
    
    // Join user's personal room
    socket.join(`user:${socket.userId}`);

    // Send connection success
    socket.emit('connected', {
      userId: socket.userId,
      user: socket.user
    });

    // Handle sending messages
    socket.on('send_message', async (data) => {
      try {
        const { receiverId, receiverType, content } = data;

        // Validate receiver
        if (receiverType === 'professional') {
          const professional = await prisma.professional.findUnique({
            where: { id: receiverId }
          });
          
          if (!professional) {
            return socket.emit('error', { message: 'Professional not found' });
          }
        }

        // Save message to database
        const message = await prisma.message.create({
          data: {
            senderId: socket.userId,
            senderType: 'user',
            receiverId,
            receiverType,
            content,
            read: false
          }
        });

        // Emit to sender
        socket.emit('message_sent', {
          messageId: message.id,
          timestamp: message.createdAt
        });

        // Emit to receiver if online
        const receiverSocketId = connectedUsers.get(receiverId);
        if (receiverSocketId) {
          io.to(receiverSocketId).emit('new_message', {
            id: message.id,
            senderId: socket.userId,
            senderName: `${socket.user.firstName} ${socket.user.lastName}`,
            content: message.content,
            timestamp: message.createdAt
          });
        }

        logger.info(`Message sent from ${socket.userId} to ${receiverId}`);
      } catch (error) {
        logger.error('Send message error:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // Handle marking messages as read
    socket.on('mark_read', async (data) => {
      try {
        const { messageId } = data;

        await prisma.message.update({
          where: { id: messageId },
          data: {
            read: true,
            readAt: new Date()
          }
        });

        socket.emit('message_read', { messageId });
      } catch (error) {
        logger.error('Mark read error:', error);
      }
    });

    // Handle typing indicators
    socket.on('typing_start', (data) => {
      const { receiverId } = data;
      const receiverSocketId = connectedUsers.get(receiverId);
      
      if (receiverSocketId) {
        io.to(receiverSocketId).emit('user_typing', {
          userId: socket.userId,
          userName: `${socket.user.firstName} ${socket.user.lastName}`
        });
      }
    });

    socket.on('typing_stop', (data) => {
      const { receiverId } = data;
      const receiverSocketId = connectedUsers.get(receiverId);
      
      if (receiverSocketId) {
        io.to(receiverSocketId).emit('user_stopped_typing', {
          userId: socket.userId
        });
      }
    });

    // Handle joining conversation rooms
    socket.on('join_conversation', (data) => {
      const { conversationId } = data;
      socket.join(`conversation:${conversationId}`);
      logger.info(`User ${socket.userId} joined conversation ${conversationId}`);
    });

    // Handle leaving conversation rooms
    socket.on('leave_conversation', (data) => {
      const { conversationId } = data;
      socket.leave(`conversation:${conversationId}`);
      logger.info(`User ${socket.userId} left conversation ${conversationId}`);
    });

    // Handle video call signaling
    socket.on('call_request', async (data) => {
      const { receiverId, offer } = data;
      const receiverSocketId = connectedUsers.get(receiverId);
      
      if (receiverSocketId) {
        io.to(receiverSocketId).emit('incoming_call', {
          callerId: socket.userId,
          callerName: `${socket.user.firstName} ${socket.user.lastName}`,
          offer
        });
      }
    });

    socket.on('call_answer', (data) => {
      const { callerId, answer } = data;
      const callerSocketId = connectedUsers.get(callerId);
      
      if (callerSocketId) {
        io.to(callerSocketId).emit('call_answered', {
          answer,
          answererId: socket.userId
        });
      }
    });

    socket.on('ice_candidate', (data) => {
      const { peerId, candidate } = data;
      const peerSocketId = connectedUsers.get(peerId);
      
      if (peerSocketId) {
        io.to(peerSocketId).emit('ice_candidate', {
          candidate,
          senderId: socket.userId
        });
      }
    });

    socket.on('call_end', (data) => {
      const { peerId } = data;
      const peerSocketId = connectedUsers.get(peerId);
      
      if (peerSocketId) {
        io.to(peerSocketId).emit('call_ended', {
          userId: socket.userId
        });
      }
    });

    // Handle disconnection
    socket.on('disconnect', () => {
      logger.info(`User disconnected: ${socket.userId}`);
      connectedUsers.delete(socket.userId);
    });

    // Handle errors
    socket.on('error', (error) => {
      logger.error('Socket error:', error);
    });
  });

  // Helper function to send notification to user
  const sendNotification = (userId, notification) => {
    const socketId = connectedUsers.get(userId);
    if (socketId) {
      io.to(socketId).emit('notification', notification);
    }
  };

  // Expose for use in other parts of the app
  io.sendNotification = sendNotification;

  return io;
};

module.exports = {
  initializeWebSocket
};
