# MinglBee Deployment Guide - Hostinger VPS

This guide provides step-by-step instructions for deploying the MinglBee application to a Hostinger VPS with the domain nextmeet.chat.

## Prerequisites

- A Hostinger VPS with SSH access
- Domain (nextmeet.chat) with access to DNS settings
- Node.js 18+ and npm installed on the VPS
- PM2 process manager (`npm install -g pm2`)
- Nginx web server
- Certbot for SSL certificates

## 1. Server Setup

### 1.1 Initial VPS Setup

Log in to your Hostinger VPS:

```bash
ssh root@your_vps_ip
```

Update the system:

```bash
apt update && apt upgrade -y
```

Install required dependencies:

```bash
apt install -y nginx certbot python3-certbot-nginx git
```

### 1.2 Install Node.js and PM2

```bash
# Install Node.js 18.x
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt install -y nodejs

# Install PM2 globally
npm install -g pm2
```

## 2. Domain Configuration

### 2.1 DNS Configuration

In your Hostinger control panel, set up the following DNS records:

| Type  | Name           | Value           | TTL    |
|-------|----------------|-----------------|--------|
| A     | @              | YOUR_VPS_IP     | 3600   |
| A     | www            | YOUR_VPS_IP     | 3600   |
| A     | socket         | YOUR_VPS_IP     | 3600   |
| A     | payments       | YOUR_VPS_IP     | 3600   |

### 2.2 Create Nginx Server Blocks

Create configuration for the main application:

```bash
cat > /etc/nginx/sites-available/nextmeet.chat << 'EOL'
server {
    listen 80;
    server_name nextmeet.chat www.nextmeet.chat;
    
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
EOL
```

Create configuration for the socket server:

```bash
cat > /etc/nginx/sites-available/socket.nextmeet.chat << 'EOL'
server {
    listen 80;
    server_name socket.nextmeet.chat;
    
    location / {
        proxy_pass http://localhost:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
EOL
```

Create configuration for the payment server:

```bash
cat > /etc/nginx/sites-available/payments.nextmeet.chat << 'EOL'
server {
    listen 80;
    server_name payments.nextmeet.chat;
    
    location / {
        proxy_pass http://localhost:8001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
EOL
```

Enable the configurations:

```bash
ln -s /etc/nginx/sites-available/nextmeet.chat /etc/nginx/sites-enabled/
ln -s /etc/nginx/sites-available/socket.nextmeet.chat /etc/nginx/sites-enabled/
ln -s /etc/nginx/sites-available/payments.nextmeet.chat /etc/nginx/sites-enabled/
nginx -t && systemctl restart nginx
```

## 3. SSL Configuration

Secure all subdomains with SSL certificates:

```bash
certbot --nginx -d nextmeet.chat -d www.nextmeet.chat -d socket.nextmeet.chat -d payments.nextmeet.chat
```

Follow the prompts to complete the SSL setup.

## 4. Application Deployment

### 4.1 Clone the Repository

```bash
mkdir -p /var/www
cd /var/www
git clone YOUR_REPOSITORY_URL MinglBee
cd MinglBee
```

### 4.2 Install Dependencies

```bash
npm install
cd server
npm install
cd ..
```

### 4.3 Create Environment Files

Create `.env.production` for the Next.js app:

```bash
cat > .env.production << EOL
# Next.js Configuration
NEXT_PUBLIC_SOCKET_URL=https://socket.nextmeet.chat
NEXT_PUBLIC_PAYMENT_API_URL=https://payments.nextmeet.chat

# Cashfree Configuration
CASHFREE_CLIENT_ID=96871202b6a6f4d85b9d86d467217869
CASHFREE_CLIENT_SECRET=cfsk_ma_prod_6eec1eba40a79595a7ee3b1891aa0f50_9b9fd250
EOL
```

Create `.env` for the subscription server:

```bash
cat > server/.env << EOL
# Cashfree Configuration
CASHFREE_CLIENT_ID=96871202b6a6f4d85b9d86d467217869
CASHFREE_CLIENT_SECRET=cfsk_ma_prod_6eec1eba40a79595a7ee3b1891aa0f50_9b9fd250

# Server Configuration
PORT=8001
EOL
```

### 4.4 Build the Next.js Application

```bash
npm run build
```

### 4.5 Start the Servers with PM2

```bash
# Start Next.js app
pm2 start npm --name "MinglBee-nextjs" -- start

# Start Socket.IO server
pm2 start server/server.js --name "MinglBee-socket"

# Start Subscription server
pm2 start server/subscription-server.js --name "MinglBee-subscription"

# Save PM2 configuration
pm2 save

# Set up PM2 to start on system boot
pm2 startup
```

## 5. Monitoring and Maintenance

### 5.1 Monitor the Application

```bash
pm2 status
pm2 logs MinglBee-nextjs
pm2 logs MinglBee-socket
pm2 logs MinglBee-subscription
```

### 5.2 Update the Application

```bash
cd /var/www/MinglBee
git pull
npm install
npm run build
pm2 restart all
```

### 5.3 SSL Certificate Renewal

Certbot will automatically renew certificates. You can test the renewal process with:

```bash
certbot renew --dry-run
```

## 6. Security Considerations

1. **Firewall Configuration**:
   ```bash
   ufw allow 22
   ufw allow 80
   ufw allow 443
   ufw enable
   ```

2. **Secure Nginx**:
   - Add security headers
   - Disable server tokens
   - Configure rate limiting

3. **Regular Updates**:
   ```bash
   apt update && apt upgrade -y
   ```

4. **Database Backups**:
   When you implement a database for subscription storage, set up regular backups.

## 7. Production Considerations

1. **Replace In-Memory Storage**:
   Implement MongoDB or PostgreSQL for subscription and order storage.

2. **Implement Proper Logging**:
   Set up centralized logging with tools like Winston or ELK stack.

3. **Set Up Monitoring**:
   Consider implementing monitoring with tools like Prometheus and Grafana.

4. **Configure Webhook Signature Verification**:
   Implement proper signature verification for Cashfree webhooks.

## Troubleshooting

### Common Issues

1. **Application Not Starting**:
   Check PM2 logs: `pm2 logs`

2. **Nginx Configuration Issues**:
   Test configuration: `nginx -t`

3. **SSL Certificate Problems**:
   Check Certbot logs: `/var/log/letsencrypt/`

4. **Payment Processing Errors**:
   Check subscription server logs: `pm2 logs MinglBee-subscription`

For additional help, refer to the documentation or contact support.
