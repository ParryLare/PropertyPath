const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticateToken } = require('../middleware/auth');
const { logger } = require('../utils/logger');

const prisma = new PrismaClient();
const router = express.Router();

// Get user profile
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        householdIncome: true,
        monthlyInvestment: true,
        riskTolerance: true,
        createdAt: true,
        emailVerified: true
      }
    });

    res.json({ user });
  } catch (error) {
    logger.error('Get profile error:', error);
    res.status(500).json({ error: 'Failed to retrieve profile' });
  }
});

// Update user profile
router.patch('/profile', authenticateToken, async (req, res) => {
  try {
    const { firstName, lastName, phone, householdIncome, monthlyInvestment, riskTolerance } = req.body;

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        ...(firstName && { firstName }),
        ...(lastName && { lastName }),
        ...(phone && { phone }),
        ...(householdIncome !== undefined && { householdIncome }),
        ...(monthlyInvestment !== undefined && { monthlyInvestment }),
        ...(riskTolerance && { riskTolerance })
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        householdIncome: true,
        monthlyInvestment: true,
        riskTolerance: true
      }
    });

    res.json({ message: 'Profile updated successfully', user });
  } catch (error) {
    logger.error('Update profile error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Get investment goals
router.get('/goals', authenticateToken, async (req, res) => {
  try {
    const goals = await prisma.investmentGoal.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' }
    });

    res.json({ goals });
  } catch (error) {
    logger.error('Get goals error:', error);
    res.status(500).json({ error: 'Failed to retrieve goals' });
  }
});

// Create investment goal
router.post('/goals', authenticateToken, async (req, res) => {
  try {
    const goal = await prisma.investmentGoal.create({
      data: {
        userId: req.user.id,
        ...req.body
      }
    });

    res.status(201).json({ message: 'Goal created successfully', goal });
  } catch (error) {
    logger.error('Create goal error:', error);
    res.status(500).json({ error: 'Failed to create goal' });
  }
});

module.exports = router;
