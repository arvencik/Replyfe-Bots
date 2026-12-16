const { ActivityType } = require('discord.js');
const sistem = require('../Settings/_system.json');

// Durum yazıları bu aralıkla döner. Sıra saate göre hesaplandığı için
// farklı süreçlerdeki tüm botlar aynı anda aynı yazıya geçer.
const INTERVAL = 5000;

function statusNames() {
    const { Name, Extra } = sistem.botStatus || {};
    return [Name, ...(Array.isArray(Extra) ? Extra : [])].filter(Boolean);
}

function currentPresence() {
    const names = statusNames();
    const name = names[Math.floor(Date.now() / INTERVAL) % names.length];
    return { activities: [{ name, type: ActivityType.Custom }], status: sistem.botStatus.Status };
}

function apply(client) {
    try {
        if (client.user) client.user.setPresence(currentPresence());
    } catch (_) { }
}

function start(client) {
    apply(client);
    if (client._presenceTimer) return;
    const tick = () => {
        apply(client);
        client._presenceTimer = setTimeout(tick, INTERVAL - (Date.now() % INTERVAL));
    };
    client._presenceTimer = setTimeout(tick, INTERVAL - (Date.now() % INTERVAL));
}

module.exports = { start, apply, currentPresence };
