# VideoMeet Subscription System

This document explains how to implement and use the subscription system for the VideoMeet video conferencing application.

## Overview

The subscription system provides:
- **Free Tier**: Random video chat with ads every 3 matches
- **Premium Tier**: All features + ad-free experience (₹99/month, ₹999/year)
- **Pro Tier**: Premium + extended features (₹199/month)

## Architecture

### Frontend Components
- `SubscriptionProvider`: Context for managing subscription state
- `SubscriptionPlans`: Payment interface component
- `SubscriptionGuard`: Component to protect premium features
- `AdModal`: Advertisement modal for free users
- `cashfreeService`: Payment integration service

### Backend Server
- `subscription-server.js`: Express server handling payments and subscriptions
- Port: 8001 (separate from main app server on 8000)

## Setup Instructions

### 1. Install Dependencies

**Frontend (add to main package.json):**
```bash
npm install @cashfreepayments/cashfree-js
```

**Backend (subscription server):**
```bash
cd server
npm install
```

### 2. Environment Configuration

Create `.env` file in `/server` directory:
```env
# Cashfree Payment Gateway
CASHFREE_CLIENT_ID=your_client_id_here
CASHFREE_CLIENT_SECRET=your_client_secret_here

# Server Configuration
PORT=8001
```

### 3. Start Servers

**Main App Server:**
```bash
npm run server  # Starts on port 8000
```

**Subscription Server:**
```bash
cd server
npm run dev     # Starts on port 8001
```

**Frontend:**
```bash
npm run dev     # Starts on port 3000
```

## Implementation Guide

### 1. Update Layout

The layout has been updated to include:
- `SubscriptionProvider` wrapping the app
- `SubscriptionModal` for upgrade prompts

### 2. Protect Features

Use `SubscriptionGuard` to protect premium features:

```tsx
import { SubscriptionGuard } from '@/components/ui/subscription-guard';

<SubscriptionGuard feature="group_chat">
  <GroupChatComponent />
</SubscriptionGuard>
```

### 3. Add Advertisements

For free users, implement ads using:

```tsx
import { AdModal } from '@/components/ui/ad-modal';
import { useSubscription } from '@/context/SubscriptionProvider';

const { shouldShowAd, incrementAdCounter } = useSubscription();

// Show ad every 3 matches
if (shouldShowAd()) {
  setShowAdModal(true);
}
```

### 4. Check Feature Access

```tsx
import { useSubscription } from '@/context/SubscriptionProvider';

const { hasFeatureAccess } = useSubscription();

if (hasFeatureAccess('group_chat')) {
  // Allow access to group chat
}
```

## Subscription Plans

### Free Plan
- Random video chat
- Anonymous voice chat
- Ads every 3 matches
- No group chat
- No private rooms

### Premium Monthly (₹99)
- All free features
- Ad-free experience
- Group video chat (12 people)
- Private one-on-one rooms
- Priority support

### Premium Yearly (₹999)
- All Premium Monthly features
- 2 months free (16% savings)

### Pro Monthly (₹199)
- All Premium features
- Extended group rooms (20 people)
- Priority matching
- Custom room themes
- Analytics dashboard

## API Endpoints

### Subscription Server (Port 8001)

- `GET /` - Health check
- `POST /create-subscription` - Create payment session
- `POST /verify-subscription` - Verify payment
- `GET /subscription-status/:userId` - Get user subscription
- `POST /cancel-subscription` - Cancel subscription
- `GET /admin/subscriptions` - Admin: View all subscriptions
- `POST /webhook/cashfree` - Payment webhooks

## Database Schema (Recommended)

For production, replace in-memory storage with a database:

```sql
-- Users table
CREATE TABLE users (
  id VARCHAR(255) PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255),
  phone VARCHAR(20),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Subscriptions table
CREATE TABLE subscriptions (
  id VARCHAR(255) PRIMARY KEY,
  user_id VARCHAR(255) REFERENCES users(id),
  plan_id VARCHAR(50) NOT NULL,
  status ENUM('active', 'expired', 'cancelled') DEFAULT 'active',
  start_date TIMESTAMP NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  order_id VARCHAR(255),
  payment_id VARCHAR(255),
  amount DECIMAL(10,2),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Payment orders table
CREATE TABLE payment_orders (
  order_id VARCHAR(255) PRIMARY KEY,
  user_id VARCHAR(255) REFERENCES users(id),
  plan_id VARCHAR(50) NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  status ENUM('pending', 'completed', 'failed') DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL
);
```

## Security Considerations

1. **Environment Variables**: Never commit `.env` files
2. **Webhook Verification**: Implement Cashfree signature verification
3. **User Authentication**: Integrate with proper user authentication
4. **Rate Limiting**: Add rate limiting to payment endpoints
5. **Input Validation**: Validate all user inputs
6. **HTTPS**: Use HTTPS in production

## Testing

### Sandbox Testing
- Use Cashfree sandbox environment
- Test payment flows with test cards
- Verify subscription creation and expiry

### Test Cards (Cashfree Sandbox)
- Success: 4111 1111 1111 1111
- Failure: 4000 0000 0000 0002

## Production Deployment

1. **Environment**: Change to `Cashfree.Environment.PRODUCTION`
2. **Credentials**: Use production Cashfree credentials
3. **Database**: Implement proper database storage
4. **Monitoring**: Add logging and monitoring
5. **Backup**: Implement subscription data backup
6. **Webhooks**: Configure production webhook URLs

## Troubleshooting

### Common Issues

1. **Payment Session Creation Fails**
   - Check Cashfree credentials
   - Verify API version (2023-08-01)
   - Check network connectivity

2. **Subscription Not Updating**
   - Verify payment verification endpoint
   - Check order ID mapping
   - Ensure proper error handling

3. **Feature Access Issues**
   - Check subscription expiry logic
   - Verify feature permission mapping
   - Test subscription context provider

## Support

For issues related to:
- **Cashfree Integration**: Check Cashfree documentation
- **Payment Flows**: Review server logs and payment status
- **Feature Access**: Debug subscription context and guards

## Future Enhancements

1. **Automatic Renewals**: Implement recurring payment reminders
2. **Usage Analytics**: Track feature usage per plan
3. **Promotional Codes**: Add discount code system
4. **Referral System**: Implement user referral rewards
5. **Mobile App**: Extend to React Native app
