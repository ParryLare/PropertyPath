const express = require('express');
const { body, validationResult } = require('express-validator');
const { PrismaClient } = require('@prisma/client');
const { authenticateToken } = require('../middleware/auth');
const { logger } = require('../utils/logger');

const prisma = new PrismaClient();
const router = express.Router();

// Create new property
router.post('/',
  authenticateToken,
  [
    body('address').trim().notEmpty(),
    body('suburb').trim().notEmpty(),
    body('state').trim().notEmpty(),
    body('postcode').trim().notEmpty(),
    body('purchasePrice').isFloat({ min: 0 }),
    body('purchaseDate').isISO8601(),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const property = await prisma.property.create({
        data: {
          userId: req.user.id,
          ...req.body
        }
      });

      await prisma.auditLog.create({
        data: {
          userId: req.user.id,
          action: 'CREATE_PROPERTY',
          resource: 'PROPERTY',
          resourceId: property.id,
          details: { address: property.address }
        }
      });

      logger.info(`Property created by user ${req.user.id}: ${property.address}`);

      res.status(201).json({
        message: 'Property created successfully',
        property
      });
    } catch (error) {
      logger.error('Property creation error:', error);
      res.status(500).json({ error: 'Failed to create property' });
    }
  }
);

// Get all user properties
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { status } = req.query;

    const where = {
      userId: req.user.id,
      ...(status && { status })
    };

    const properties = await prisma.property.findMany({
      where,
      include: {
        documents: {
          select: {
            id: true,
            originalName: true,
            category: true,
            createdAt: true
          }
        },
        expenses: {
          select: {
            id: true,
            date: true,
            amount: true,
            category: true
          },
          orderBy: { date: 'desc' },
          take: 5
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    // Calculate metrics for each property
    const propertiesWithMetrics = properties.map(property => {
      const equity = property.currentValue - property.loanAmount;
      const lvr = property.currentValue > 0 ? (property.loanAmount / property.currentValue) * 100 : 0;
      const annualRent = property.weeklyRent ? property.weeklyRent * 52 : 0;
      const grossYield = property.currentValue > 0 ? (annualRent / property.currentValue) * 100 : 0;
      
      const totalAnnualCosts = (property.councilRates || 0) + (property.waterRates || 0) + 
                               (property.landTax || 0) + (property.insurance || 0) + 
                               (property.strataFees || 0) + (property.managementFees || 0);
      
      const annualInterest = property.loanAmount * (property.interestRate || 0.065);
      const netCashFlow = annualRent - totalAnnualCosts - annualInterest;

      return {
        ...property,
        metrics: {
          equity,
          lvr: Math.round(lvr * 10) / 10,
          annualRent,
          grossYield: Math.round(grossYield * 100) / 100,
          totalAnnualCosts,
          netCashFlow: Math.round(netCashFlow),
          monthlyCashFlow: Math.round(netCashFlow / 12)
        }
      };
    });

    res.json({ properties: propertiesWithMetrics });
  } catch (error) {
    logger.error('Get properties error:', error);
    res.status(500).json({ error: 'Failed to retrieve properties' });
  }
});

// Get single property
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const property = await prisma.property.findFirst({
      where: {
        id: req.params.id,
        userId: req.user.id
      },
      include: {
        documents: true,
        expenses: {
          orderBy: { date: 'desc' }
        }
      }
    });

    if (!property) {
      return res.status(404).json({ error: 'Property not found' });
    }

    res.json({ property });
  } catch (error) {
    logger.error('Get property error:', error);
    res.status(500).json({ error: 'Failed to retrieve property' });
  }
});

// Update property
router.patch('/:id', authenticateToken, async (req, res) => {
  try {
    const property = await prisma.property.findFirst({
      where: {
        id: req.params.id,
        userId: req.user.id
      }
    });

    if (!property) {
      return res.status(404).json({ error: 'Property not found' });
    }

    const updated = await prisma.property.update({
      where: { id: req.params.id },
      data: req.body
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'UPDATE_PROPERTY',
        resource: 'PROPERTY',
        resourceId: updated.id,
        details: { changes: req.body }
      }
    });

    res.json({
      message: 'Property updated successfully',
      property: updated
    });
  } catch (error) {
    logger.error('Update property error:', error);
    res.status(500).json({ error: 'Failed to update property' });
  }
});

// Delete property
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const property = await prisma.property.findFirst({
      where: {
        id: req.params.id,
        userId: req.user.id
      }
    });

    if (!property) {
      return res.status(404).json({ error: 'Property not found' });
    }

    await prisma.property.delete({
      where: { id: req.params.id }
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'DELETE_PROPERTY',
        resource: 'PROPERTY',
        resourceId: req.params.id,
        details: { address: property.address }
      }
    });

    res.json({ message: 'Property deleted successfully' });
  } catch (error) {
    logger.error('Delete property error:', error);
    res.status(500).json({ error: 'Failed to delete property' });
  }
});

// Add property expense
router.post('/:id/expenses', authenticateToken, async (req, res) => {
  try {
    const { date, category, description, amount, receipt } = req.body;

    const property = await prisma.property.findFirst({
      where: {
        id: req.params.id,
        userId: req.user.id
      }
    });

    if (!property) {
      return res.status(404).json({ error: 'Property not found' });
    }

    const expense = await prisma.propertyExpense.create({
      data: {
        propertyId: req.params.id,
        date: new Date(date),
        category,
        description,
        amount,
        receipt
      }
    });

    res.status(201).json({
      message: 'Expense added successfully',
      expense
    });
  } catch (error) {
    logger.error('Add expense error:', error);
    res.status(500).json({ error: 'Failed to add expense' });
  }
});

// Get portfolio summary
router.get('/portfolio/summary', authenticateToken, async (req, res) => {
  try {
    const properties = await prisma.property.findMany({
      where: {
        userId: req.user.id,
        status: 'active'
      }
    });

    const summary = {
      totalProperties: properties.length,
      totalValue: properties.reduce((sum, p) => sum + p.currentValue, 0),
      totalDebt: properties.reduce((sum, p) => sum + p.loanAmount, 0),
      totalEquity: 0,
      averageLVR: 0,
      totalAnnualRent: properties.reduce((sum, p) => sum + (p.weeklyRent || 0) * 52, 0),
      totalAnnualCosts: 0,
      netCashFlow: 0
    };

    summary.totalEquity = summary.totalValue - summary.totalDebt;
    summary.averageLVR = summary.totalValue > 0 ? (summary.totalDebt / summary.totalValue) * 100 : 0;

    properties.forEach(p => {
      const costs = (p.councilRates || 0) + (p.waterRates || 0) + (p.landTax || 0) + 
                   (p.insurance || 0) + (p.strataFees || 0) + (p.managementFees || 0);
      summary.totalAnnualCosts += costs;
      summary.netCashFlow += ((p.weeklyRent || 0) * 52) - costs - (p.loanAmount * (p.interestRate || 0.065));
    });

    res.json({ summary });
  } catch (error) {
    logger.error('Get portfolio summary error:', error);
    res.status(500).json({ error: 'Failed to get portfolio summary' });
  }
});

module.exports = router;
