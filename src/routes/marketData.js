const express = require('express');
const axios = require('axios');
const { PrismaClient } = require('@prisma/client');
const { optionalAuth } = require('../middleware/auth');
const { logger } = require('../utils/logger');

const prisma = new PrismaClient();
const router = express.Router();

// Get market data for a suburb
router.get('/suburb/:suburb/:state', optionalAuth, async (req, res) => {
  try {
    const { suburb, state } = req.params;

    let marketData = await prisma.marketData.findFirst({
      where: { suburb, state }
    });

    if (!marketData || isDataStale(marketData.lastUpdated)) {
      marketData = await fetchMarketData(suburb, state);
      
      await prisma.marketData.upsert({
        where: {
          suburb_state_postcode: {
            suburb,
            state,
            postcode: marketData.postcode || '0000'
          }
        },
        update: marketData,
        create: { suburb, state, ...marketData }
      });
    }

    res.json({ marketData });
  } catch (error) {
    logger.error('Get market data error:', error);
    res.status(500).json({ error: 'Failed to retrieve market data' });
  }
});

// Helper function to check if data is stale (>30 days)
const isDataStale = (lastUpdated) => {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  return new Date(lastUpdated) < thirtyDaysAgo;
};

// Fetch market data from external APIs
const fetchMarketData = async (suburb, state) => {
  // This would integrate with actual property data APIs
  // For now, returning placeholder data
  return {
    suburb,
    state,
    postcode: '3000',
    medianPrice: 750000,
    medianRent: 550,
    rentalYield: 3.8,
    growthRate5yr: 6.2,
    growthRate1yr: 4.5,
    vacancyRate: 2.1,
    daysOnMarket: 28,
    populationGrowth: 2.3,
    dataSource: 'manual',
    lastUpdated: new Date()
  };
};

module.exports = router;
