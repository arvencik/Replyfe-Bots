const { Client, Message, AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ActivityType } = require("discord.js");
const { createCanvas, GlobalFonts, loadImage } = require("@napi-rs/canvas");
const https = require("https");
const http = require("http");
const path = require("path");

// --- Outfit Font kayitlari ---
const FONTS_DIR = path.join(__dirname, "..", "Economy", "_fonts");
try {
    GlobalFonts.registerFromPath(path.join(FONTS_DIR, "Outfit-Thin.ttf"), "Outfit Thin");
    GlobalFonts.registerFromPath(path.join(FONTS_DIR, "Outfit-Regular.ttf"), "Outfit");
    GlobalFonts.registerFromPath(path.join(FONTS_DIR, "Outfit-SemiBold.ttf"), "Outfit SemiBold");
    GlobalFonts.registerFromPath(path.join(FONTS_DIR, "Outfit-ExtraBold.ttf"), "Outfit ExtraBold");
    GlobalFonts.registerFromPath(path.join(FONTS_DIR, "Outfit-Black.ttf"), "Outfit Black");
} catch (e) { }

function fetchImage(url) {
    return new Promise((resolve, reject) => {
        const client = url.startsWith("https") ? https : http;
        client.get(url, { headers: { "User-Agent": "Mozilla/5.0" } }, (res) => {
            if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                return fetchImage(res.headers.location).then(resolve).catch(reject);
            }
            const chunks = [];
            res.on("data", c => chunks.push(c));
            res.on("end", () => loadImage(Buffer.concat(chunks)).then(resolve).catch(reject));
            res.on("error", reject);
        }).on("error", reject);
    });
}

// Album kapagindan dominant renk cikar
function getDominantColor(img) {
    const size = 64;
    const c = createCanvas(size, size);
    const cx = c.getContext("2d");
    cx.drawImage(img, 0, 0, size, size);
    const data = cx.getImageData(0, 0, size, size).data;

    let rT = 0, gT = 0, bT = 0, count = 0;
    for (let i = 0; i < data.length; i += 16) { // sample every 4th pixel
        const r = data[i], g = data[i + 1], b = data[i + 2];
        // Cok koyu veya cok acik pikselleri atla
        const brightness = (r + g + b) / 3;
        if (brightness < 30 || brightness > 230) continue;
        rT += r; gT += g; bT += b; count++;
    }
    if (count === 0) return { r: 120, g: 80, b: 160 }; // fallback mor
    return { r: Math.round(rT / count), g: Math.round(gT / count), b: Math.round(bT / count) };
}

const _spoCooldown = new Map();

module.exports = {
    Isim: "an",
    Komut: ["spotify", "spo"],
    Kullanim: "spo <@arven/ID>",
    Aciklama: "Belirtilen üyenin Spotify aktivitesini özel bir tasarımla gösterir.",
    Kategori: "diğer",
    Extend: true,

    onLoad: function (client) { },

    onRequest: async function (client, message, args) {
        // 30 saniye cooldown (yoneticiler haric)
        const isAdmin = message.member.permissions.has('Administrator') || (global.ayarlar?.staff?.includes(message.author.id));
        if (!isAdmin) {
            const lastUse = _spoCooldown.get(message.author.id) || 0;
            const remaining = 30000 - (Date.now() - lastUse);
            if (remaining > 0) {
                return message.reply(`Bu komutu tekrar kullanmak icin **${Math.ceil(remaining / 1000)}** saniye beklemelisin.`).then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
            }
        }

        let user = message.author;
        if (args.length > 0 || message.mentions.users.size > 0) {
            if (message.mentions.users.first()) {
                user = message.mentions.users.first();
            } else if (args[0] && client.users.cache.has(args[0])) {
                user = client.users.cache.get(args[0]);
            } else if (args[0] && /^\d{17,19}$/.test(args[0])) {
                try {
                    user = await client.users.fetch(args[0]);
                } catch (err) { }
            }
        }

        let member;
        try {
            member = await message.guild.members.fetch({ user: user.id, force: true, withPresences: true });
        } catch (err) {
            return message.reply("Kullanıcı sunucuda bulunamadı.");
        }

        let presence = member.presence;

        let activity = null;
        if (presence?.activities) {
            activity = presence.activities.find(act =>
                (act.type === ActivityType.Listening || act.type === 2) &&
                act.name.toLowerCase() === 'spotify'
            );
            if (!activity) {
                activity = presence.activities.find(act =>
                    act.name.toLowerCase() === 'spotify' && act.details && act.state
                );
            }
        }

        if (!activity) return message.reply("Kullanıcı şu an Spotify dinlemiyor.");

        message.channel.sendTyping().catch(() => {});

        const Kullanici = require('../../../../Global/Databases/Schemas/Client.Users');
        const { details: song, state: artist, timestamps, assets } = activity;
        const album = assets.largeText || "Albüm Bilinmiyor";
        let trackId = activity.syncId || (assets?.largeImage?.includes(":") ? assets.largeImage.split(":")[2] : null);
        let spotifyCodeUrl = trackId ? `https://scannables.scdn.co/uri/plain/png/000000/white/1024/spotify:track:${trackId}` : null;

        // DB ve image fetch'leri paralel yap
        let [userData, albumImage, codeImage] = await Promise.all([
            Kullanici.findById(user.id).lean(),
            fetchImage(assets?.largeImage ? (assets.largeImage.startsWith("spotify:") ? `https://i.scdn.co/image/${assets.largeImage.replace("spotify:", "")}` : assets.largeImageURL()) : 'https://i.scdn.co/image/ab67616d0000b273c5649add07ed3720be9d4666').catch(() => null),
            spotifyCodeUrl ? fetchImage(spotifyCodeUrl).catch(() => null) : Promise.resolve(null)
        ]);

        if (!userData) {
            userData = await new Kullanici({ _id: user.id }).save();
        }

        const currentSongData = { name: song, artist: artist, date: Date.now() };
        const exists = userData.SpotifyHistory?.find(x => x.name === song && x.artist === artist);
        if (!exists) {
            await Kullanici.updateOne({ _id: user.id }, {
                $push: {
                    SpotifyHistory: {
                        $each: [currentSongData],
                        $slice: -4
                    }
                }
            });
            userData = await Kullanici.findById(user.id).lean();
        }

        // albumImage ve codeImage yukarıda paralel olarak yüklendi
        if (!albumImage) {
            try { albumImage = await fetchImage('https://i.scdn.co/image/ab67616d0000b273c5649add07ed3720be9d4666'); } catch(e) {}
        }

        const start = timestamps?.start ? new Date(timestamps.start).getTime() : Date.now();
        const end = timestamps?.end ? new Date(timestamps.end).getTime() : Date.now();
        const total = end - start;
        const current = Date.now() - start;
        const progressPercent = Math.min((current / total) * 100, 100);

        const formatTime = (ms) => {
            const m = Math.floor(ms / 60000);
            const s = Math.floor((ms % 60000) / 1000);
            return `${m}:${s.toString().padStart(2, '0')}`;
        };

        const historyItems = (userData.SpotifyHistory || []).filter(x => x.name !== song).reverse().slice(0, 3);

        try {
            const W = 550, H = 190;
            const SCALE = 4;
            const canvas = createCanvas(W * SCALE, H * SCALE);
            const ctx = canvas.getContext('2d');
            ctx.scale(SCALE, SCALE);

            // Dominant renk cikar
            const dc = getDominantColor(albumImage);
            const accentR = Math.min(255, dc.r + 40);
            const accentG = Math.min(255, dc.g + 40);
            const accentB = Math.min(255, dc.b + 40);
            const accent = `rgb(${accentR}, ${accentG}, ${accentB})`;

            // ===== ARKA PLAN =====
            ctx.save();
            ctx.filter = 'blur(60px) brightness(0.3) saturate(1.6)';
            ctx.drawImage(albumImage, -80, -80, W + 160, H + 160);
            ctx.filter = 'none';
            ctx.restore();

            ctx.fillStyle = `rgba(${dc.r}, ${dc.g}, ${dc.b}, 0.12)`;
            ctx.fillRect(0, 0, W, H);

            const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
            bgGrad.addColorStop(0, `rgba(${Math.floor(dc.r * 0.08)}, ${Math.floor(dc.g * 0.08)}, ${Math.floor(dc.b * 0.08)}, 0.6)`);
            bgGrad.addColorStop(1, 'rgba(8, 8, 14, 0.7)');
            ctx.fillStyle = bgGrad;
            ctx.fillRect(0, 0, W, H);

            // Vignette
            const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, W * 0.7);
            vig.addColorStop(0, 'rgba(0,0,0,0)');
            vig.addColorStop(1, 'rgba(0,0,0,0.4)');
            ctx.fillStyle = vig;
            ctx.fillRect(0, 0, W, H);

            // ===== ANA KART =====
            roundRect(ctx, 12, 12, W - 24, H - 24, 18);
            ctx.fillStyle = 'rgba(12, 12, 18, 0.45)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
            ctx.lineWidth = 1;
            ctx.stroke();

            // ===== ALBUM KAPAGI =====
            const albumSize = 130;
            const albumX = 28;
            const albumY = (H - albumSize) / 2;

            ctx.save();
            ctx.shadowColor = `rgba(${dc.r}, ${dc.g}, ${dc.b}, 0.3)`;
            ctx.shadowBlur = 30;
            ctx.shadowOffsetY = 10;
            ctx.fillStyle = 'rgba(0,0,0,0.01)';
            roundRect(ctx, albumX, albumY, albumSize, albumSize, 14);
            ctx.fill();
            ctx.restore();

            ctx.save();
            roundRect(ctx, albumX, albumY, albumSize, albumSize, 14);
            ctx.clip();
            ctx.drawImage(albumImage, albumX, albumY, albumSize, albumSize);
            ctx.restore();

            ctx.strokeStyle = 'rgba(255,255,255,0.08)';
            ctx.lineWidth = 1;
            roundRect(ctx, albumX, albumY, albumSize, albumSize, 14);
            ctx.stroke();

            // ===== SAG KISIM =====
            const rightX = albumX + albumSize + 22;
            const maxTextW = W - rightX - 24;

            // Sanatci
            ctx.font = "800 10px 'Outfit ExtraBold'";
            ctx.textAlign = 'left';
            let artistText = artist.toUpperCase();
            if (ctx.measureText(artistText).width > maxTextW) {
                while (ctx.measureText(artistText + '...').width > maxTextW && artistText.length > 0) artistText = artistText.slice(0, -1);
                artistText += '...';
            }
            ctx.save();
            ctx.shadowColor = 'rgba(255, 255, 255, 0.4)';
            ctx.shadowBlur = 12;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
            ctx.fillText(artistText, rightX, 48);
            ctx.restore();

            // Sarki adi
            let songFontSize = 26;
            ctx.font = `900 ${songFontSize}px 'Outfit Black'`;
            let songText = song;
            while (ctx.measureText(songText).width > maxTextW && songFontSize > 16) {
                songFontSize -= 2;
                ctx.font = `900 ${songFontSize}px 'Outfit Black'`;
            }
            if (ctx.measureText(songText).width > maxTextW) {
                while (ctx.measureText(songText + '...').width > maxTextW && songText.length > 0) songText = songText.slice(0, -1);
                songText += '...';
            }
            ctx.save();
            ctx.shadowColor = 'rgba(255, 255, 255, 0.6)';
            ctx.shadowBlur = 18;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(songText, rightX, 48 + songFontSize * 0.9);
            ctx.fillText(songText, rightX, 48 + songFontSize * 0.9);
            ctx.restore();

            // Album adi
            const songBottomY = 48 + songFontSize * 0.9 + 4;
            ctx.font = "600 11px 'Outfit SemiBold'";
            let albumText = album;
            if (ctx.measureText(albumText).width > maxTextW) {
                while (ctx.measureText(albumText + '...').width > maxTextW && albumText.length > 0) albumText = albumText.slice(0, -1);
                albumText += '...';
            }
            ctx.save();
            ctx.shadowColor = 'rgba(255, 255, 255, 0.3)';
            ctx.shadowBlur = 10;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
            ctx.fillText(albumText, rightX, songBottomY + 14);
            ctx.restore();

            // ===== PROGRESS BAR =====
            const progY = H - 50;
            const progW = maxTextW;

            roundRect(ctx, rightX, progY, progW, 3, 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.fill();

            const progFill = Math.max(4, (progW * progressPercent) / 100);
            const progGrad = ctx.createLinearGradient(rightX, 0, rightX + progFill, 0);
            progGrad.addColorStop(0, accent);
            progGrad.addColorStop(1, `rgba(${Math.min(255, accentR + 20)}, ${Math.min(255, accentG + 20)}, ${Math.min(255, accentB + 20)}, 1)`);
            roundRect(ctx, rightX, progY, progFill, 3, 2);
            ctx.fillStyle = progGrad;
            ctx.fill();

            ctx.beginPath();
            ctx.arc(rightX + progFill, progY + 1.5, 5, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();

            // Sureler
            ctx.font = "600 9px 'Outfit SemiBold'";
            ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
            ctx.textAlign = 'left';
            ctx.fillText(formatTime(current), rightX, progY + 18);
            ctx.textAlign = 'right';
            ctx.fillText(formatTime(total), rightX + progW, progY + 18);

            const buffer = canvas.toBuffer('image/png');
            const attachment = new AttachmentBuilder(buffer, { name: 'spotify.png' });
            
            const row = trackId ? new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setLabel('Spotify\'da Dinle')
                    .setStyle(ButtonStyle.Link)
                    .setURL(`https://open.spotify.com/track/${trackId}`)
            ) : null;

            const sent = await message.reply({
                files: [attachment],
                components: row ? [row] : []
            });

            // Cooldown'u başarılı gönderimden sonra ayarla
            if (!isAdmin) _spoCooldown.set(message.author.id, Date.now());

        } catch (error) {
            console.error(error);
            await message.reply("Görsel oluşturulurken bir hata meydana geldi.");
        }
    }
};

function roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}
