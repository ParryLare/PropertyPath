#!/bin/bash

# PropertyPath Deployment Script

set -e

echo "🚀 PropertyPath Deployment Script"
echo "=================================="

# Check required environment variables
required_vars=("DATABASE_URL" "JWT_SECRET")

for var in "${required_vars[@]}"; do
    if [ -z "${!var}" ]; then
        echo "❌ Error: $var is not set"
        exit 1
    fi
done

echo "✅ Environment variables verified"

# Install dependencies
echo "📦 Installing dependencies..."
npm ci --only=production

# Generate Prisma client
echo "🔧 Generating Prisma client..."
npx prisma generate

# Run database migrations
echo "🗄️  Running database migrations..."
npx prisma migrate deploy

echo "✅ Deployment complete!"
echo "=================================="
echo "Run 'npm start' to start the server"
