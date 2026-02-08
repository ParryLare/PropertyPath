# PropertyPath - One-Click Deploy to Railway

[![Deploy on Railway](https://railway.app/button.svg)](https://railway.app/template/propertypath)

## Automated Setup

This template will automatically:
- ✅ Deploy the backend API
- ✅ Create PostgreSQL database
- ✅ Set up environment variables
- ✅ Run database migrations
- ✅ Generate secure domain

## After Deployment

1. **Set Email Credentials**
   - Go to Variables tab
   - Update `SMTP_USER` and `SMTP_PASS`
   - See [Email Setup Guide](RAILWAY_DEPLOYMENT.md#step-5-free-email-setup-with-gmail-2-minutes)

2. **Generate JWT Secret**
   ```bash
   openssl rand -base64 32
   ```
   - Add to `JWT_SECRET` variable

3. **Get Your API URL**
   - Settings → Domains
   - Your URL: `https://propertypath-production.up.railway.app`

4. **Test Deployment**
   ```bash
   curl https://your-url.up.railway.app/health
   ```

5. **Load Demo Data** (Optional)
   ```bash
   railway run npm run seed
   ```

## Environment Variables Reference

Required (set automatically):
- `DATABASE_URL` - PostgreSQL connection
- `PORT` - Railway sets this

Required (you set):
- `JWT_SECRET` - Random 32+ character string
- `SMTP_USER` - Your email address
- `SMTP_PASS` - Gmail app password
- `FRONTEND_URL` - Your frontend URL

Optional (for later):
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `AWS_S3_BUCKET`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`

## Cost

**Free Tier:**
- $5 monthly credit
- 500 hours runtime
- 500MB database
- Perfect for development and testing

**After Free Tier:**
- ~$5-10/month for small production app
- Scales automatically with usage

## Support

- [Full Deployment Guide](RAILWAY_DEPLOYMENT.md)
- [Railway Documentation](https://docs.railway.app)
- [Railway Discord](https://discord.gg/railway)
