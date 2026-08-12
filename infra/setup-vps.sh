#!/bin/bash
# ─────────────────────────────────────────────────
# VPS Provisioning Script (Hetzner/DigitalOcean)
# Run once on a fresh Ubuntu 24.04 server
#
# Usage: ssh root@your-vps 'bash -s' < infra/setup-vps.sh
# ─────────────────────────────────────────────────
set -euo pipefail

echo "═══ mktViewAI VPS Setup ═══"

# 1. System updates
apt-get update && apt-get upgrade -y
apt-get install -y ufw fail2ban curl git

# 2. Create app user (non-root)
if ! id mktviewai &>/dev/null; then
  useradd -m -s /bin/bash mktviewai
fi

# 3. Install Docker
if ! command -v docker &>/dev/null; then
  curl -fsSL https://get.docker.com | sh
  systemctl enable --now docker
  usermod -aG docker mktviewai
fi

# 4. Firewall — allow only 22, 80, 443
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# 5. SSH hardening
sed -i 's/^#\?PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config
sed -i 's/^#\?PermitRootLogin.*/PermitRootLogin prohibit-password/' /etc/ssh/sshd_config
systemctl restart sshd

# 6. Swap (2GB — OOM protection)
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile swap swap defaults 0 0' >> /etc/fstab
fi

# 7. Data directories
mkdir -p /data/tenants /data/db /data/logs
chown -R mktviewai:mktviewai /data

# 8. Automatic security updates
apt-get install -y unattended-upgrades
dpkg-reconfigure -plow unattended-upgrades

# 9. Download PicoClaw binary
ARCH=$(uname -m)
case $ARCH in
  x86_64)  PC_ARCH="amd64" ;;
  aarch64) PC_ARCH="arm64" ;;
  *)       echo "Unsupported arch: $ARCH"; exit 1 ;;
esac
curl -L -o /usr/local/bin/picoclaw \
  "https://github.com/sipeed/picoclaw/releases/latest/download/picoclaw-linux-${PC_ARCH}"
chmod +x /usr/local/bin/picoclaw

echo ""
echo "✅ VPS setup complete."
echo "Next steps:"
echo "  1. Clone repo:  su - mktviewai -c 'git clone <repo> ~/app'"
echo "  2. Configure:   cp ~/app/.env.example ~/app/.env && nano ~/app/.env"
echo "  3. Deploy:      cd ~/app && bash infra/deploy.sh"
