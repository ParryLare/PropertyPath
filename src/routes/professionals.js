const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticateToken, optionalAuth } = require('../middleware/auth');
const { logger } = require('../utils/logger');

const prisma = new PrismaClient();
const router = express.Router();

// Get all professionals (public)
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { role, location, state, verified } = req.query;

    const where = {
      ...(role && { role }),
      ...(location && { location: { contains: location, mode: 'insensitive' } }),
      ...(state && { state }),
      ...(verified !== undefined && { verified: verified === 'true' })
    };

    const professionals = await prisma.professional.findMany({
      where,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        businessName: true,
        role: true,
        bio: true,
        specialties: true,
        location: true,
        state: true,
        averageRating: true,
        totalReviews: true,
        verified: true,
        createdAt: true
      },
      orderBy: [
        { verified: 'desc' },
        { averageRating: 'desc' },
        { totalReviews: 'desc' }
      ]
    });

    res.json({ professionals });
  } catch (error) {
    logger.error('Get professionals error:', error);
    res.status(500).json({ error: 'Failed to retrieve professionals' });
  }
});

// Get single professional
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const professional = await prisma.professional.findUnique({
      where: { id: req.params.id },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        businessName: true,
        role: true,
        bio: true,
        specialties: true,
        location: true,
        state: true,
        averageRating: true,
        totalReviews: true,
        verified: true,
        verifiedAt: true,
        createdAt: true,
        reviews: {
          take: 10,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            rating: true,
            title: true,
            comment: true,
            createdAt: true,
            userId: true
          }
        }
      }
    });

    if (!professional) {
      return res.status(404).json({ error: 'Professional not found' });
    }

    res.json({ professional });
  } catch (error) {
    logger.error('Get professional error:', error);
    res.status(500).json({ error: 'Failed to retrieve professional' });
  }
});

// Connect with professional
router.post('/:id/connect', authenticateToken, async (req, res) => {
  try {
    const { message } = req.body;

    const professional = await prisma.professional.findUnique({
      where: { id: req.params.id }
    });

    if (!professional) {
      return res.status(404).json({ error: 'Professional not found' });
    }

    // Check if connection already exists
    const existing = await prisma.professionalConnection.findUnique({
      where: {
        userId_professionalId: {
          userId: req.user.id,
          professionalId: req.params.id
        }
      }
    });

    if (existing) {
      return res.status(400).json({ error: 'Connection already exists' });
    }

    const connection = await prisma.professionalConnection.create({
      data: {
        userId: req.user.id,
        professionalId: req.params.id,
        message: message || '',
        status: 'pending'
      }
    });

    // TODO: Send notification to professional

    res.status(201).json({
      message: 'Connection request sent',
      connection
    });
  } catch (error) {
    logger.error('Connect professional error:', error);
    res.status(500).json({ error: 'Failed to connect with professional' });
  }
});

// Get user's connections
router.get('/connections/my', authenticateToken, async (req, res) => {
  try {
    const connections = await prisma.professionalConnection.findMany({
      where: { userId: req.user.id },
      include: {
        professional: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            businessName: true,
            role: true,
            location: true,
            averageRating: true,
            totalReviews: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({ connections });
  } catch (error) {
    logger.error('Get connections error:', error);
    res.status(500).json({ error: 'Failed to retrieve connections' });
  }
});

// Update connection status
router.patch('/connections/:id', authenticateToken, async (req, res) => {
  try {
    const { status } = req.body;

    if (!['accepted', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const connection = await prisma.professionalConnection.findFirst({
      where: {
        id: req.params.id,
        userId: req.user.id
      }
    });

    if (!connection) {
      return res.status(404).json({ error: 'Connection not found' });
    }

    const updated = await prisma.professionalConnection.update({
      where: { id: req.params.id },
      data: { status }
    });

    res.json({
      message: `Connection ${status}`,
      connection: updated
    });
  } catch (error) {
    logger.error('Update connection error:', error);
    res.status(500).json({ error: 'Failed to update connection' });
  }
});

// Leave a review
router.post('/:id/reviews', authenticateToken, async (req, res) => {
  try {
    const { rating, title, comment } = req.body;

    if (rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5' });
    }

    // Check if user has a connection with this professional
    const connection = await prisma.professionalConnection.findFirst({
      where: {
        userId: req.user.id,
        professionalId: req.params.id,
        status: 'accepted'
      }
    });

    if (!connection) {
      return res.status(403).json({ error: 'You must have an active connection to leave a review' });
    }

    const review = await prisma.review.create({
      data: {
        professionalId: req.params.id,
        userId: req.user.id,
        rating,
        title,
        comment
      }
    });

    // Update professional's average rating
    const reviews = await prisma.review.findMany({
      where: { professionalId: req.params.id }
    });

    const avgRating = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;

    await prisma.professional.update({
      where: { id: req.params.id },
      data: {
        averageRating: avgRating,
        totalReviews: reviews.length
      }
    });

    res.status(201).json({
      message: 'Review submitted successfully',
      review
    });
  } catch (error) {
    logger.error('Submit review error:', error);
    res.status(500).json({ error: 'Failed to submit review' });
  }
});

// Search professionals
router.post('/search', async (req, res) => {
  try {
    const { query, roles, states, minRating } = req.body;

    const where = {
      AND: [
        {
          OR: [
            { firstName: { contains: query, mode: 'insensitive' } },
            { lastName: { contains: query, mode: 'insensitive' } },
            { businessName: { contains: query, mode: 'insensitive' } },
            { bio: { contains: query, mode: 'insensitive' } }
          ]
        },
        ...(roles && roles.length > 0 ? [{ role: { in: roles } }] : []),
        ...(states && states.length > 0 ? [{ state: { in: states } }] : []),
        ...(minRating ? [{ averageRating: { gte: minRating } }] : [])
      ]
    };

    const professionals = await prisma.professional.findMany({
      where,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        businessName: true,
        role: true,
        location: true,
        state: true,
        averageRating: true,
        totalReviews: true,
        verified: true
      },
      orderBy: [
        { averageRating: 'desc' },
        { totalReviews: 'desc' }
      ],
      take: 50
    });

    res.json({ professionals });
  } catch (error) {
    logger.error('Search professionals error:', error);
    res.status(500).json({ error: 'Failed to search professionals' });
  }
});

module.exports = router;
