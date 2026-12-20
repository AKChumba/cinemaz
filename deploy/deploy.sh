#!/usr/bin/env bash
# Runs on the server (as a user with sudo): pull the latest code and refresh the app.
# The built frontend (app/public/build) is uploaded separately by the deploy workflow.
set -euo pipefail
cd /var/www/cinemaz
git fetch -q origin main
git reset -q --hard origin/main
cd app
php8.4 /usr/local/bin/composer install --no-dev --optimize-autoloader --no-interaction --no-progress
sudo -u www-data php8.4 artisan migrate --force
sudo -u www-data php8.4 artisan config:cache
sudo -u www-data php8.4 artisan route:cache
sudo -u www-data php8.4 artisan view:cache
sudo systemctl restart cinemaz-queue
echo "deployed $(git rev-parse --short HEAD)"
