#!/bin/bash

# VideoMeet Deployment Script for Hostinger VPS
# Domain: nextmeet.chat

# Build the Next.js application
echo "Building Next.js application..."
npm run build

# Create production .env file
echo "Creating production .env file..."
cat > .env.production << EOL
# Next.js Configuration
NEXT_PUBLIC_SOCKET_URL=https://socket.nextmeet.chat
NEXT_PUBLIC_PAYMENT_API_URL=https://payments.nextmeet.chat

# Cashfree Configuration (replace with your production credentials)
CASHFREE_CLIENT_ID=your_production_client_id
CASHFREE_CLIENT_SECRET=your_production_client_secret
EOL

# Create server .env file
echo "Creating server .env file..."
cat > server/.env << EOL
# Cashfree Configuration (replace with your production credentials)
CASHFREE_CLIENT_ID=your_production_client_id
CASHFREE_CLIENT_SECRET=your_production_client_secret

# Server Configuration
PORT=8001
EOL

echo "Deployment preparation complete!"
