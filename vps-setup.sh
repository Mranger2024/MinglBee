#!/bin/bash

# VideoMeet VPS Setup Script for Hostinger
# Domain: nextmeet.chat

# Exit on error
set -e

echo "=== VideoMeet Deployment Setup ==="
echo "This script will set up your Hostinger VPS for the VideoMeet application."
echo "Domain: nextmeet.chat"
echo

# Update system
echo "Updating system packages..."
apt update && apt upgrade -y

# Install Docker and Docker Compose
echo "Installing Docker and Docker Compose..."
apt install -y apt-transport-https ca-certificates curl software-properties-common
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | apt-key add -
add-apt-repository "deb [arch=amd64] https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable"
apt update
apt install -y docker-ce docker-ce-cli containerd.io
curl -L "https://github.com/docker/compose/releases/download/v2.18.1/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
chmod +x /usr/local/bin/docker-compose

# Install Nginx and Certbot
echo "Installing Nginx and Certbot..."
apt install -y nginx certbot python3-certbot-nginx

# Create directories
echo "Creating application directories..."
mkdir -p /var/www/videomeet
mkdir -p /var/www/videomeet/nginx
mkdir -p /var/www/videomeet/certbot/conf
mkdir -p /var/www/videomeet/certbot/www

# Create .env file for Docker Compose
echo "Creating .env file for Docker Compose..."
cat > /var/www/videomeet/.env << EOL
# Cashfree Production Credentials
CASHFREE_CLIENT_ID=your_production_client_id
CASHFREE_CLIENT_SECRET=your_production_client_secret
EOL

# Set up initial SSL certificates
echo "Setting up initial SSL certificates..."
certbot certonly --standalone -d nextmeet.chat -d www.nextmeet.chat -d socket.nextmeet.chat -d payments.nextmeet.chat --agree-tos --email your-email@example.com --non-interactive

# Set up firewall
echo "Configuring firewall..."
apt install -y ufw
ufw allow 22
ufw allow 80
ufw allow 443
ufw --force enable

echo
echo "=== Initial setup complete! ==="
echo
echo "Next steps:"
echo "1. Upload your application files to /var/www/videomeet"
echo "2. Update the .env file with your actual Cashfree credentials"
echo "3. Run 'cd /var/www/videomeet && docker-compose up -d' to start the application"
echo
echo "Your VideoMeet application will be available at https://nextmeet.chat"
