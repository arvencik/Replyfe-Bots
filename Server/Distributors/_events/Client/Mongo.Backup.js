const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);
const CronJob = require('cron').CronJob;

// Modül seviyesinde değişkenler
let mongoUrl = null;
let owners = [];
let baseDir = null;
let zipAvailable = true;
let dbName = null;
let globalServerName = null;
let clientInstance = null;

// Yapılandırmayı yükle
const loadConfig = async () => {
    const systemPath = path.resolve(__dirname, '../../../../Global/Settings/_system.json');
    try {
        const raw = fs.readFileSync(systemPath, 'utf8');
        const cfg = JSON.parse(raw);
        mongoUrl = cfg?.MongoURL || cfg?.MONGO_URL || cfg?.Database?.MongoURL || null;
        if (Array.isArray(cfg?.OWNERS)) owners = cfg.OWNERS.map(String).filter(Boolean);
        globalServerName = cfg?.SERVER?.Name ;
    } catch (err) {
        console.error('[MongoBackup] _system.json okunamadı:', err.message);
        return false;
    }

    if (!mongoUrl) {
        console.error('[MongoBackup] MongoURL bulunamadı. Yedekleme başlatılmadı.');
        return false;
    }

    // Yedekleme klasörü
    baseDir = path.resolve(__dirname, '../../../../backups/mongo');
    if (!fs.existsSync(baseDir)) {
        fs.mkdirSync(baseDir, { recursive: true });
    }

    // Zip var mı kontrol et; yoksa .tar.gz fallback
    zipAvailable = true;
    try {
        await execAsync('zip -v');
    } catch (_) {
        zipAvailable = false;
        console.log('[MongoBackup] zip bulunamadı, .tar.gz ile arşivlenecek.');
    }

    // DB adını belirle
    try {
        const u = new URL(mongoUrl);
        const name = (u.pathname || '').replace(/^\//, '');
        dbName = name || globalServerName?.toLowerCase() ;
    } catch (_) {
        dbName = globalServerName?.toLowerCase() ;
    }

    return true;
};

// OWNERS'a DM gönder
const sendToOwners = async (archivePath, client) => {
    if (!owners.length || !client) return;
    try {
        const stats = fs.statSync(archivePath);
        const limit = 8 * 1024 * 1024; // ~8MB
        for (const ownerId of owners) {
            try {
                const user = await client.users.fetch(ownerId).catch(() => null);
                if (!user) continue;
                if (stats.size <= limit) {
                    await user.send({ content: `Mongo yedeği hazır: **${path.basename(archivePath)}**`, files: [archivePath] }).catch(() => {});
                    console.log(`[MongoBackup] DM gönderildi (dosya): ${ownerId}`);
                } else {
                    await user.send({ content: `Mongo yedeği hazır (dosya büyük): **${path.basename(archivePath)}**\nYol: \`${archivePath}\`\nBoyut: ${(stats.size / (1024*1024)).toFixed(2)} MB` }).catch(() => {});
                    console.log(`[MongoBackup] DM gönderildi (bilgi): ${ownerId}`);
                }
            } catch (dmErr) {
                console.error('[MongoBackup] DM gönderilemedi:', dmErr.message || dmErr);
            }
        }
    } catch (statErr) {
        console.error('[MongoBackup] Arşiv okuma hatası:', statErr.message || statErr);
    }
};

// Yedekleme fonksiyonu
const runBackup = async (client = null) => {
    // Yapılandırmayı yükle (her seferinde güncel olması için)
    const configLoaded = await loadConfig();
    if (!configLoaded) {
        throw new Error('Yapılandırma yüklenemedi');
    }

    // Önceki yedekleri temizle (backups/mongo içini boşalt)
    try {
        if (fs.existsSync(baseDir)) {
            fs.readdirSync(baseDir).forEach(f => {
                const p = path.join(baseDir, f);
                try { fs.rmSync(p, { recursive: true, force: true }); } catch (_) {}
            });
        } else {
            fs.mkdirSync(baseDir, { recursive: true });
        }
    } catch (cleanErr) {
        console.warn('[MongoBackup] Temizlik sırasında hata:', cleanErr.message || cleanErr);
    }

    // Client'ı belirle (parametre veya global)
    const activeClient = client || clientInstance || global.client;
    if (!activeClient) {
        console.warn('[MongoBackup] Client bulunamadı, DM gönderilemeyecek.');
    }

    const now = new Date();
    const ts = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}_${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}${String(now.getSeconds()).padStart(2,'0')}`;
    const serverNameLower = globalServerName?.toLowerCase() ;
    const dumpDir = path.join(baseDir, `${serverNameLower}_dump_${ts}`);
    const archiveName = zipAvailable ? `${serverNameLower}_backup_${ts}.zip` : `${serverNameLower}_backup_${ts}.tar.gz`;
    const archivePath = path.join(baseDir, archiveName);

    try {
        // Dump
        await execAsync(`mongodump --uri="${mongoUrl}" --db=${dbName} --out="${dumpDir}"`);
        // Arşiv
        if (zipAvailable) {
            await execAsync(`cd "${dumpDir}" && zip -r "${archivePath}" ./*`);
        } else {
            await execAsync(`cd "${dumpDir}" && tar -czf "${archivePath}" ./*`);
        }
        console.log(`[MongoBackup] Yedek oluşturuldu: ${archiveName}`);
        await sendToOwners(archivePath, activeClient);
        
        // DM gönderildikten sonra arşiv dosyasını sil
        try {
            if (fs.existsSync(archivePath)) {
                fs.unlinkSync(archivePath);
                console.log(`[MongoBackup] Arşiv dosyası silindi: ${archiveName}`);
            }
        } catch (delErr) {
            console.warn('[MongoBackup] Arşiv dosyası silinirken hata:', delErr.message || delErr);
        }
    } catch (err) {
        console.error('[MongoBackup] Yedekleme hatası:', err.message || err);
        throw err;
    } finally {
        // Geçici dump klasörünü temizle
        try { fs.rmSync(dumpDir, { recursive: true, force: true }); } catch (_) {}
    }
};

// Event handler - clientReady
module.exports = async (client) => {
    clientInstance = client;
    
    const configLoaded = await loadConfig();
    if (!configLoaded) {
        return;
    }

    // Her gün TR saati 00:00'da çalıştır (saniye dk saat gün ay dow)
    const job = new CronJob('0 0 0 * * *', async () => {
        await runBackup(client);
    }, null, true, 'Europe/Istanbul');

    job.start();
};

module.exports.config = {
    Event: "clientReady"
};

// Harici kullanım için manuel tetikleyici
module.exports.runBackup = runBackup;
