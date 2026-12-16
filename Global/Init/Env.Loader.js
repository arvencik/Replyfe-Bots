'use strict';

/**
 * .env bagimliligi kaldirildi.
 * Panel / pm2 / yedek ayarlari artik Global/Settings/_system.json icinden okunur.
 *
 * Not: yalnizca process.env'de tanimli OLMAYAN degerler yazilir; boylece
 * pm2 veya kabuk uzerinden verilen bir deger her zaman kazanir.
 */

const sistem = require('../Settings/_system.json');

const web = sistem.WEB || {};
const sys = sistem.SYSTEM || {};
const backup = sistem.BACKUP || {};

const MAPPING = {
  API_SECRET_KEY: web.ApiKey,
  WEB_AUTH_USER: web.User,
  WEB_AUTH_PASS: web.Pass,
  ADMIN_IP_WHITELIST: web.IpWhitelist,
  SECURITY_LOCKDOWN: web.Lockdown,
  PROTECTED_ROLES: web.ProtectedRoles,
  ENABLE_PM2_LOGS: sys.Pm2Logs,
  ENABLE_PM2_COMMANDS: sys.Pm2Commands,
  SYSTEM_BACKUP_WEBHOOK: backup.Webhook,
  SYSTEM_BACKUP_SECRET: backup.Secret,
  SYSTEM_BACKUP_INTERVAL_MS: backup.IntervalMs,
};

for (const [key, value] of Object.entries(MAPPING)) {
  if (value === undefined || value === null || value === '') continue;
  if (process.env[key] === undefined) process.env[key] = String(value);
}

module.exports = { sistem };
