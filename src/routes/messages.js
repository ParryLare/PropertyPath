const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticateToken } = require('../middleware/auth');
const { logger } = require('../utils/logger');

const prisma = new PrismaClient();
const router = express.Router();

// Get conversation history
router.get('/conversation/:peerId', authenticateToken, async (req, res) => {
  try {
    const messages = await prisma.message.findMany({
      where: {
        OR: [
          { senderId: req.user.id, receiverId: req.params.peerId },
          { senderId: req.params.peerId, receiverId: req.user.id }
        ]
      },
      orderBy: { createdAt: 'asc' },
      take: 100
    });

    res.json({ messages });
  } catch (error) {
    logger.error('Get conversation error:', error);
    res.status(500).json({ error: 'Failed to retrieve messages' });
  }
});

// Get all conversations
router.get('/conversations', authenticateToken, async (req, res) => {
  try {
    const messages = await prisma.message.findMany({
      where: {
        OR: [
          { senderId: req.user.id },
          { receiverId: req.user.id }
        ]
      },
      orderBy: { createdAt: 'desc' },
      distinct: ['senderId', 'receiverId']
    });

    // Group by conversation partner
    const conversations = new Map();
    
    messages.forEach(msg => {
      const partnerId = msg.senderId === req.user.id ? msg.receiverId : msg.senderId;
      if (!conversations.has(partnerId)) {
        conversations.set(partnerId, {
          partnerId,
          lastMessage: msg,
          unreadCount: 0
        });
      }
    });

    res.json({ conversations: Array.from(conversations.values()) });
  } catch (error) {
    logger.error('Get conversations error:', error);
    res.status(500).json({ error: 'Failed to retrieve conversations' });
  }
});

module.exports = router;
