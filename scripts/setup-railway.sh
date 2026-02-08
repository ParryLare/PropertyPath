#!/bin/bash

# PropertyPath - Automated Railway Setup Script
# This script helps you prepare your code for Railway deployment

set -e

echo "🚀 PropertyPath - Railway Deployment Setup"
echo "=========================================="
echo ""

# Check if git is installed
if ! command -v git &> /dev/null; then
    echo "❌ Git is not installed. Please install git first."
    echo "   Visit: https://git-scm.com/downloads"
    exit 1
fi

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    echo "❌ Error: package.json not found!"
    echo "   Please run this script from the propertypath-backend directory"
    exit 1
fi

echo "✅ Git found"
echo "✅ In correct directory"
echo ""

# Initialize git if not already
if [ ! -d ".git" ]; then
    echo "📦 Initializing git repository..."
    git init
    echo "✅ Git initialized"
else
    echo "✅ Git already initialized"
fi

# Create .gitignore if it doesn't exist
if [ ! -f ".gitignore" ]; then
    echo "📝 Creating .gitignore..."
    cat > .gitignore << 'EOF'
node_modules/
.env
.env.local
logs/
*.log
.DS_Store
EOF
    echo "✅ .gitignore created"
fi

# Generate JWT Secret
echo ""
echo "🔐 Generating JWT Secret..."
if command -v openssl &> /dev/null; then
    JWT_SECRET=$(openssl rand -base64 32)
    echo "✅ JWT Secret generated: $JWT_SECRET"
    echo ""
    echo "   ⚠️  SAVE THIS - You'll need it for Railway!"
    echo "   Add to Railway Variables: JWT_SECRET=$JWT_SECRET"
else
    echo "⚠️  OpenSSL not found. Generate manually at:"
    echo "   https://www.random.org/strings/"
fi

# Prompt for GitHub username
echo ""
read -p "Enter your GitHub username (or press Enter to skip): " GITHUB_USER

if [ -n "$GITHUB_USER" ]; then
    echo ""
    echo "📝 Next steps:"
    echo ""
    echo "1. Create GitHub repository:"
    echo "   Visit: https://github.com/new"
    echo "   Name: propertypath-backend"
    echo "   Privacy: Private"
    echo ""
    echo "2. Run these commands:"
    echo "   git add ."
    echo "   git commit -m \"Initial commit\""
    echo "   git remote add origin https://github.com/$GITHUB_USER/propertypath-backend.git"
    echo "   git branch -M main"
    echo "   git push -u origin main"
    echo ""
    
    read -p "Do you want to add and commit files now? (y/n): " COMMIT_NOW
    
    if [ "$COMMIT_NOW" = "y" ] || [ "$COMMIT_NOW" = "Y" ]; then
        echo ""
        echo "📦 Adding files..."
        git add .
        echo "✅ Files added"
        
        echo "💾 Creating commit..."
        git commit -m "Initial commit - PropertyPath Backend"
        echo "✅ Commit created"
        
        echo ""
        echo "🔗 To push to GitHub, run:"
        echo "   git remote add origin https://github.com/$GITHUB_USER/propertypath-backend.git"
        echo "   git branch -M main"
        echo "   git push -u origin main"
    fi
fi

# Railway CLI check
echo ""
echo "📦 Checking for Railway CLI..."
if command -v railway &> /dev/null; then
    echo "✅ Railway CLI found"
    echo ""
    read -p "Do you want to login to Railway now? (y/n): " RAILWAY_LOGIN
    
    if [ "$RAILWAY_LOGIN" = "y" ] || [ "$RAILWAY_LOGIN" = "Y" ]; then
        railway login
    fi
else
    echo "⚠️  Railway CLI not found"
    echo "   Install with: npm install -g @railway/cli"
    echo "   Then run: railway login"
fi

echo ""
echo "=========================================="
echo "✅ Setup Complete!"
echo "=========================================="
echo ""
echo "📋 Checklist:"
echo "   [ ] GitHub repository created"
echo "   [ ] Code pushed to GitHub"
echo "   [ ] Railway account created (https://railway.app)"
echo "   [ ] Deploy from GitHub on Railway"
echo "   [ ] Add PostgreSQL database"
echo "   [ ] Set environment variables (JWT_SECRET, SMTP, etc.)"
echo ""
echo "📚 Full instructions: See RAILWAY_DEPLOYMENT.md"
echo ""
echo "🎯 Ready to deploy!"
echo ""
