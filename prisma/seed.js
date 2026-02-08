const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Create demo user
  const hashedPassword = await bcrypt.hash('Demo123!', 10);
  
  const user = await prisma.user.upsert({
    where: { email: 'demo@propertypath.com' },
    update: {},
    create: {
      email: 'demo@propertypath.com',
      password: hashedPassword,
      firstName: 'Demo',
      lastName: 'User',
      phone: '0412345678',
      householdIncome: 350000,
      monthlyInvestment: 8000,
      riskTolerance: 'medium',
      emailVerified: true
    }
  });

  console.log('Created demo user:', user.email);

  // Create demo properties
  const property1 = await prisma.property.create({
    data: {
      userId: user.id,
      address: '123 Collins Street',
      suburb: 'Melbourne',
      state: 'VIC',
      postcode: '3000',
      propertyType: 'unit',
      purchasePrice: 650000,
      purchaseDate: new Date('2022-06-15'),
      currentValue: 720000,
      loanAmount: 520000,
      interestRate: 0.065,
      weeklyRent: 650,
      councilRates: 2000,
      waterRates: 1000,
      insurance: 1200,
      strataFees: 3500,
      strategy: 'growth'
    }
  });

  const property2 = await prisma.property.create({
    data: {
      userId: user.id,
      address: '456 Brunswick Street',
      suburb: 'Fitzroy',
      state: 'VIC',
      postcode: '3065',
      propertyType: 'house',
      purchasePrice: 950000,
      purchaseDate: new Date('2023-02-20'),
      currentValue: 1050000,
      loanAmount: 760000,
      interestRate: 0.068,
      weeklyRent: 750,
      councilRates: 2500,
      waterRates: 1200,
      insurance: 1800,
      strategy: 'hybrid'
    }
  });

  console.log('Created demo properties');

  // Create demo professionals
  const professionals = [
    {
      email: 'sarah.chen@mortgageplus.com.au',
      password: await bcrypt.hash('Professional123!', 10),
      firstName: 'Sarah',
      lastName: 'Chen',
      businessName: 'Mortgage Plus',
      role: 'mortgage-broker',
      licenseNumber: 'MB12345',
      abn: '12345678901',
      bio: '15+ years experience specializing in property investment loans. Access to 40+ lenders.',
      specialties: ['Property Investment', 'First Home Buyer', 'Refinancing'],
      location: 'Melbourne',
      state: 'VIC',
      averageRating: 4.9,
      totalReviews: 127,
      verified: true,
      verifiedAt: new Date()
    },
    {
      email: 'michael.obrien@taxwise.com.au',
      password: await bcrypt.hash('Professional123!', 10),
      firstName: 'Michael',
      lastName: "O'Brien",
      businessName: 'TaxWise Accounting',
      role: 'accountant',
      licenseNumber: 'CPA45678',
      abn: '23456789012',
      bio: 'CPA specializing in property investment tax strategies and depreciation schedules.',
      specialties: ['Property Tax', 'Depreciation', 'Tax Planning'],
      location: 'Melbourne',
      state: 'VIC',
      averageRating: 4.8,
      totalReviews: 94,
      verified: true,
      verifiedAt: new Date()
    },
    {
      email: 'emma.thompson@buyersagent.com.au',
      password: await bcrypt.hash('Professional123!', 10),
      firstName: 'Emma',
      lastName: 'Thompson',
      businessName: 'Thompson Property Solutions',
      role: 'buyers-agent',
      licenseNumber: 'BA78901',
      abn: '34567890123',
      bio: 'Award-winning buyers agent with deep knowledge of Brisbane and Gold Coast markets.',
      specialties: ['Brisbane Market', 'High Growth', 'Negotiation Expert'],
      location: 'Brisbane',
      state: 'QLD',
      averageRating: 5.0,
      totalReviews: 156,
      verified: true,
      verifiedAt: new Date()
    }
  ];

  for (const prof of professionals) {
    await prisma.professional.upsert({
      where: { email: prof.email },
      update: {},
      create: prof
    });
  }

  console.log('Created demo professionals');

  // Create demo market data
  const marketData = [
    {
      suburb: 'Melbourne',
      state: 'VIC',
      postcode: '3000',
      medianPrice: 720000,
      medianRent: 650,
      rentalYield: 4.5,
      growthRate5yr: 6.2,
      growthRate1yr: 4.5,
      vacancyRate: 2.1,
      daysOnMarket: 28,
      populationGrowth: 2.3,
      dataSource: 'manual'
    },
    {
      suburb: 'Brisbane',
      state: 'QLD',
      postcode: '4000',
      medianPrice: 580000,
      medianRent: 550,
      rentalYield: 4.9,
      growthRate5yr: 7.8,
      growthRate1yr: 12.3,
      vacancyRate: 1.8,
      daysOnMarket: 15,
      populationGrowth: 3.1,
      dataSource: 'manual'
    }
  ];

  for (const data of marketData) {
    await prisma.marketData.upsert({
      where: {
        suburb_state_postcode: {
          suburb: data.suburb,
          state: data.state,
          postcode: data.postcode
        }
      },
      update: {},
      create: data
    });
  }

  console.log('Created demo market data');

  // Create investment goal
  await prisma.investmentGoal.create({
    data: {
      userId: user.id,
      title: '5-Year Financial Freedom',
      description: 'Build portfolio to generate $150K annual passive income',
      targetValue: 6000000,
      targetIncome: 150000,
      targetProperties: 7,
      targetDate: new Date('2029-12-31'),
      currentProgress: 40,
      status: 'active'
    }
  });

  console.log('Created investment goal');

  console.log('Seeding completed successfully!');
  console.log('\nDemo Credentials:');
  console.log('Email: demo@propertypath.com');
  console.log('Password: Demo123!');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
