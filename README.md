# PropertyPath Backend - Production-Ready API

Complete backend system for the PropertyPath property investment platform with authentication, payments, file storage, real-time messaging, and professional marketplace.

## 🚀 Features

### Core Functionality
- ✅ **User Authentication** - JWT-based auth with bcrypt password hashing
- ✅ **Property Portfolio Management** - Full CRUD for property tracking
- ✅ **Document Management** - S3 file storage with sharing capabilities
- ✅ **Professional Marketplace** - Connect with verified industry professionals
- ✅ **Real-time Messaging** - WebSocket-based chat with typing indicators
- ✅ **Payment Processing** - Stripe integration for subscriptions and one-time payments
- ✅ **Market Data Integration** - Property market analytics and trends
- ✅ **Investment Goals Tracking** - Set and monitor financial objectives

### Technical Stack
- **Runtime:** Node.js 18+
- **Framework:** Express.js
- **Database:** PostgreSQL with Prisma ORM
- **File Storage:** AWS S3
- **Real-time:** Socket.io
- **Payments:** Stripe
- **Email:** Nodemailer
- **Logging:** Winston
- **Security:** Helmet, rate limiting, CORS

## 📋 Prerequisites

- Node.js 18 or higher
- PostgreSQL 15+
- AWS Account (for S3)
- Stripe Account
- SMTP credentials (Gmail, SendGrid, etc.)

## 🛠️ Installation

### 1. Clone and Install Dependencies

```bash
cd propertypath-backend
npm install
```

### 2. Environment Setup

Copy the example environment file:

```bash
cp .env.example .env
```

Edit `.env` with your credentials:

```env
# Critical - change these!
JWT_SECRET=your-super-secret-key-minimum-32-characters
DATABASE_URL=postgresql://user:password@localhost:5432/propertypath

# AWS S3
AWS_ACCESS_KEY_ID=your-aws-key
AWS_SECRET_ACCESS_KEY=your-aws-secret
AWS_S3_BUCKET=your-bucket-name
AWS_REGION=ap-southeast-2

# Stripe
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Email
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
```

### 3. Database Setup

```bash
# Run migrations
npx prisma migrate deploy

# Generate Prisma client
npx prisma generate

# (Optional) Seed demo data
npm run seed
```

### 4. Start Development Server

```bash
npm run dev
```

Server will be running at `http://localhost:5000`

## 🐳 Docker Deployment

### Quick Start with Docker Compose

```bash
# Set environment variables
export DB_PASSWORD=your-secure-password
export JWT_SECRET=your-jwt-secret
export STRIPE_SECRET_KEY=sk_live_...
# ... other env vars

# Start all services
docker-compose up -d

# View logs
docker-compose logs -f backend

# Stop services
docker-compose down
```

### Production Build

```bash
# Build image
docker build -t propertypath-backend .

# Run container
docker run -d \
  --name propertypath-api \
  -p 5000:5000 \
  --env-file .env \
  propertypath-backend
```

## 📡 API Documentation

### Authentication

#### Register User
```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "firstName": "John",
  "lastName": "Doe",
  "phone": "0412345678"
}
```

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "SecurePass123!"
}

Response:
{
  "token": "eyJhbGc...",
  "user": { ... }
}
```

### Properties

#### Create Property
```http
POST /api/properties
Authorization: Bearer {token}

{
  "address": "123 Main St",
  "suburb": "Melbourne",
  "state": "VIC",
  "postcode": "3000",
  "purchasePrice": 750000,
  "purchaseDate": "2024-01-15",
  "currentValue": 750000,
  "loanAmount": 600000,
  "interestRate": 0.065,
  "weeklyRent": 650
}
```

#### Get All Properties
```http
GET /api/properties
Authorization: Bearer {token}

Response:
{
  "properties": [
    {
      "id": "...",
      "address": "123 Main St",
      "metrics": {
        "equity": 150000,
        "lvr": 80,
        "grossYield": 4.5,
        "netCashFlow": -12000
      }
    }
  ]
}
```

### Documents

#### Upload Document
```http
POST /api/documents/upload
Authorization: Bearer {token}
Content-Type: multipart/form-data

file: [binary]
category: "contract"
propertyId: "property-uuid"
```

#### Get Documents
```http
GET /api/documents?category=contract
Authorization: Bearer {token}
```

### Professionals

#### List Professionals
```http
GET /api/professionals?role=mortgage-broker&state=VIC
```

#### Connect with Professional
```http
POST /api/professionals/{id}/connect
Authorization: Bearer {token}

{
  "message": "I'd like to discuss refinancing options"
}
```

### Payments

#### Create Subscription
```http
POST /api/payments/create-subscription
Authorization: Bearer {token}

{
  "plan": "professional",
  "paymentMethodId": "pm_..."
}
```

#### Get Transaction History
```http
GET /api/payments/transactions
Authorization: Bearer {token}
```

### WebSocket Events

Connect to WebSocket server:
```javascript
const socket = io('http://localhost:5000', {
  auth: { token: 'your-jwt-token' }
});

// Send message
socket.emit('send_message', {
  receiverId: 'professional-id',
  receiverType: 'professional',
  content: 'Hello!'
});

// Receive message
socket.on('new_message', (data) => {
  console.log('New message:', data);
});
```

## 🔒 Security Features

- **JWT Authentication** - Secure token-based auth
- **Password Hashing** - bcrypt with salt rounds
- **Rate Limiting** - Prevent abuse (100 req/15min)
- **Helmet.js** - Security headers
- **CORS** - Configurable cross-origin policies
- **Input Validation** - express-validator
- **SQL Injection Protection** - Prisma parameterized queries
- **File Upload Validation** - Type and size limits

## 📊 Database Schema

Key models:
- **User** - User accounts and profiles
- **Property** - Property portfolio items
- **Document** - File storage references
- **Professional** - Service provider profiles
- **ProfessionalConnection** - User-professional relationships
- **Message** - Chat messages
- **Transaction** - Payment records
- **InvestmentGoal** - User financial goals

## 🧪 Testing

```bash
# Run tests
npm test

# Run with coverage
npm run test:coverage
```

## 📈 Monitoring & Logging

Logs are stored in `/logs` directory:
- `error.log` - Error-level logs only
- `combined.log` - All log levels

Production monitoring recommendations:
- **APM:** New Relic or Datadog
- **Error Tracking:** Sentry
- **Uptime:** Pingdom or UptimeRobot
- **Performance:** CloudWatch or Grafana

## 🚀 Production Deployment

### AWS Deployment

1. **RDS PostgreSQL** - Database
2. **ECS/Fargate** - Container hosting
3. **S3** - File storage
4. **CloudFront** - CDN
5. **Route 53** - DNS
6. **ACM** - SSL certificates

### Environment Variables Checklist

- [ ] `JWT_SECRET` - Strong random string
- [ ] `DATABASE_URL` - Production database
- [ ] `AWS_*` - S3 credentials
- [ ] `STRIPE_SECRET_KEY` - Live key
- [ ] `SMTP_*` - Email credentials
- [ ] `NODE_ENV=production`

### Pre-launch Checklist

- [ ] Database migrations applied
- [ ] S3 bucket created and configured
- [ ] Stripe webhooks configured
- [ ] Email templates tested
- [ ] SSL certificates installed
- [ ] Rate limits configured
- [ ] Monitoring set up
- [ ] Backups automated
- [ ] Load testing completed

## 🔄 API Integration Examples

### Connecting to Property Data APIs

```javascript
// Example: CoreLogic integration
const getCoreLogicData = async (suburb, state) => {
  const response = await axios.get(
    `https://api.corelogic.asia/api/v1/properties/search`,
    {
      headers: {
        'Authorization': `Bearer ${process.env.CORELOGIC_API_KEY}`
      },
      params: { suburb, state }
    }
  );
  return response.data;
};
```

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit changes (`git commit -m 'Add AmazingFeature'`)
4. Push to branch (`git push origin feature/AmazingFeature`)
5. Open Pull Request

## 📝 License

Proprietary - PropertyPath Platform

## 🆘 Support

For issues or questions:
- Email: support@propertypath.com
- Documentation: https://docs.propertypath.com
- GitHub Issues: https://github.com/propertypath/backend/issues

## 🎯 Roadmap

- [ ] GraphQL API option
- [ ] Mobile app push notifications
- [ ] Advanced analytics dashboard
- [ ] Machine learning property recommendations
- [ ] Multi-currency support
- [ ] API rate limiting per user tier
- [ ] Automated property valuation updates
- [ ] Integration with accounting software (Xero, MYOB)

---

Built with ❤️ for property investors
