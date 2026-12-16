const { Client, Message, AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType, MessageFlags } = require("discord.js");
const { createCanvas, GlobalFonts, loadImage } = require("@napi-rs/canvas");
const https = require("https");
const http = require("http");
const path = require("path");

// --- Font kayıtları (bir kez) ---
const FONTS_DIR = path.join(__dirname, "_fonts");
try {
    GlobalFonts.registerFromPath(path.join(FONTS_DIR, "Outfit-Thin.ttf"), "Outfit Thin");
    GlobalFonts.registerFromPath(path.join(FONTS_DIR, "Outfit-Regular.ttf"), "Outfit");
    GlobalFonts.registerFromPath(path.join(FONTS_DIR, "Outfit-SemiBold.ttf"), "Outfit SemiBold");
    GlobalFonts.registerFromPath(path.join(FONTS_DIR, "Outfit-ExtraBold.ttf"), "Outfit ExtraBold");
    GlobalFonts.registerFromPath(path.join(FONTS_DIR, "Outfit-Black.ttf"), "Outfit Black");
} catch (e) {
    console.error("Font yükleme hatası:", e.message);
}
module.exports = {
    Isim: "etkinlikler",
    Komut: ["events"],
    Kullanim: "etkinlikler",
    Aciklama: "Chat etkinliklerini yönetir (Sadece geliştiriciler).",
    Kategori: "eco",
    Extend: true,

    onLoad: function (client) {
        if (global._chatEventsLoaded) return;
        global._chatEventsLoaded = true;

        const startChatEvents = () => {
            if (global._chatEventsInterval) {
                clearInterval(global._chatEventsInterval);
            }

            let oyunSirasi = 0;
            global._chatEventsInterval = setInterval(() => {
                if (oyunSirasi === 0) ilkYazan(client);
                if (oyunSirasi === 1) doğruKasaBul(client);
                if (oyunSirasi === 2) matematikOyunu(client);

                oyunSirasi++;
                if (oyunSirasi > 2) oyunSirasi = 0;
            }, 1000 * 60 * 5);
        };

        if (client.isReady()) {
            startChatEvents();
        } else {
            client.once("clientReady", startChatEvents);
        }
    },

    onRequest: async function (client, message, args) {
        if (!global.ayarlar || !global.ayarlar.staff || !global.ayarlar.staff.includes(message.member.id)) return;

        try {
            const type = args[0];
            const isHard = args[1] === "zor";
            if (type === "ilk") await ilkYazan(client, isHard);
            else if (type === "kasa") await doğruKasaBul(client, isHard);
            else if (type === "mat") await matematikOyunu(client, isHard);
            else return message.reply("Kullanım: .etkinlikler <ilk/kasa/mat> [zor]");

            await message.react(message.guild.emojiGöster(global.emojiler?.Onay)).catch(() => { });
        } catch (err) {
            console.error("ETKINLIKLER CMD ERROR:", err);
            message.reply(`Etkinlik başlatılırken bir hata oluştu: ${err.message || "Bilinmeyen Hata"}`);
        }
    }
};

const parseEmoji = (emoji) => {
    if (!emoji) return null;
    if (typeof emoji === 'string') {
        const match = emoji.match(/:(\d+)>/);
        if (match) return { id: match[1] };
        if (/^\d+$/.test(emoji)) return { id: emoji };
        return emoji;
    }
    if (typeof emoji === 'object' && emoji.id) return { id: emoji.id };
    return emoji;
};


function fetchImageBuffer(url) {
    return new Promise((resolve, reject) => {
        const client = url.startsWith("https") ? https : http;
        client.get(url, { headers: { "User-Agent": "Mozilla/5.0" } }, (res) => {
            if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                return fetchImageBuffer(res.headers.location).then(resolve).catch(reject);
            }
            const chunks = [];
            res.on("data", c => chunks.push(c));
            res.on("end", () => resolve(Buffer.concat(chunks)));
            res.on("error", reject);
        }).on("error", reject);
    });
}

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

function stripMarkdown(text) {
    return text.replace(/\*\*/g, "").replace(/\*/g, "").replace(/_/g, "").replace(/~/g, "");
}

async function generateEventImage(client, title, subtitle, mainText, sideLabel = "ETKİNLİK", isHard = false) {
    const themeColor = isHard ? "#1DB954" : "#ffffff";
    const W = 700, H = 340;
    const CARD_W = 660, CARD_H = 300;
    const CARD_X = (W - CARD_W) / 2, CARD_Y = (H - CARD_H) / 2;
    const PAD_L = CARD_X + 40, PAD_R = CARD_X + CARD_W - 40;
    const MAX_TEXT_W = CARD_W - 80;

    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext("2d");

    // Şeffaf arka plan
    ctx.clearRect(0, 0, W, H);

    // --- Arka plan banner (blurlu) ---
    let bgDrawn = false;
    try {
        let guild = client.guilds.cache.get(global.sistem?.SERVER?.ID);
        let bannerUrl = null;
        if (guild && guild.banner) {
            const b = guild.bannerURL({ format: "png", forceStatic: true, size: 512 });
            if (b) bannerUrl = b.replace(/\.webp(\?|$)/i, '.png$1').replace(/format=webp/i, 'format=png');
        }
        if (!bannerUrl) bannerUrl = "https://cdn.discordapp.com/attachments/946751524028162118/947678638315298866/open-the-door-android-iphone-desktop-hd-backgrounds-wallpapers-1080p-4khd-wallpapers-desktop-background-android-iphone-1080p-4k-pqrfj.png";

        const buf = await fetchImageBuffer(bannerUrl);
        const img = await loadImage(buf);
        ctx.save();
        roundRect(ctx, CARD_X, CARD_Y, CARD_W, CARD_H, 24);
        ctx.clip();
        const scale = Math.max(CARD_W / img.width, CARD_H / img.height) * 1.4;
        const dw = img.width * scale, dh = img.height * scale;
        ctx.filter = "blur(50px) brightness(0.25)";
        ctx.drawImage(img, CARD_X + (CARD_W - dw) / 2, CARD_Y + (CARD_H - dh) / 2, dw, dh);
        ctx.filter = "none";
        ctx.restore();
        bgDrawn = true;
    } catch (e) { }

    // Ana kart clip alanı
    ctx.save();
    roundRect(ctx, CARD_X, CARD_Y, CARD_W, CARD_H, 24);
    ctx.clip();

    // Koyu zemin (fallback)
    if (!bgDrawn) {
        ctx.fillStyle = "#121212";
        ctx.fillRect(CARD_X, CARD_Y, CARD_W, CARD_H);
    }

    // Gradient overlay
    const grad = ctx.createLinearGradient(0, CARD_Y, 0, CARD_Y + CARD_H);
    grad.addColorStop(0, "rgba(18,18,18,0.1)");
    grad.addColorStop(1, "rgba(18,18,18,0.92)");
    ctx.fillStyle = grad;
    ctx.fillRect(CARD_X, CARD_Y, CARD_W, CARD_H);

    // ========== ÜST KISIM ==========
    const headerY = CARD_Y + 30;

    // --- Status pill ---
    const pillText = isHard ? "GÜNÜN MEYDAN OKUMASI" : "AKTİF ETKİNLİK";
    ctx.font = "800 9px 'Outfit ExtraBold'";
    const pillTW = ctx.measureText(pillText).width;
    const pillW = pillTW + 28, pillH = 20;

    roundRect(ctx, PAD_L, headerY, pillW, pillH, 50);
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Dot (glow efektli)
    ctx.save();
    ctx.beginPath();
    ctx.arc(PAD_L + 10, headerY + pillH / 2, 3, 0, Math.PI * 2);
    ctx.fillStyle = themeColor;
    ctx.shadowColor = themeColor;
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.restore();

    // Pill yazı
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 9px 'Outfit ExtraBold'";
    ctx.fillText(pillText, PAD_L + 20, headerY + 14);

    // --- Başlık (font-weight:950, font-size:42px, letter-spacing:-1.5px) ---
    const titleY = headerY + pillH + 12;
    ctx.fillStyle = "#ffffff";
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 8;

    // Başlık genişliğe sığdır
    let titleFontSize = 42;
    ctx.font = `900 ${titleFontSize}px 'Outfit Black'`;
    let titleMeasure = ctx.measureText(title).width;
    while (titleMeasure > MAX_TEXT_W && titleFontSize > 24) {
        titleFontSize -= 2;
        ctx.font = `900 ${titleFontSize}px 'Outfit Black'`;
        titleMeasure = ctx.measureText(title).width;
    }
    ctx.fillText(title, PAD_L, titleY + titleFontSize * 0.82);
    ctx.restore();

    // --- Alt başlık (font-weight:400, font-size:14px) ---
    const cleanSubtitle = stripMarkdown(subtitle);
    const subtitleY = titleY + titleFontSize * 0.82 + 8;
    ctx.fillStyle = "rgba(255,255,255,0.45)";

    let subFontSize = 14;
    ctx.font = `400 ${subFontSize}px 'Outfit'`;
    let subMeasure = ctx.measureText(cleanSubtitle).width;
    while (subMeasure > MAX_TEXT_W && subFontSize > 9) {
        subFontSize -= 0.5;
        ctx.font = `400 ${subFontSize}px 'Outfit'`;
        subMeasure = ctx.measureText(cleanSubtitle).width;
    }
    ctx.fillText(cleanSubtitle, PAD_L, subtitleY + subFontSize * 0.82);

    // --- Brand badge (sağ üst, font-weight:800) ---
    const brandText = (global.ayarlar?.serverName || "").toUpperCase();
    if (brandText) {
        ctx.font = "800 9px 'Outfit ExtraBold'";
        const btw = ctx.measureText(brandText).width + 30;
        const bx = PAD_R - btw, by = headerY, bh = 32;
        roundRect(ctx, bx, by, btw, bh, 12);
        ctx.fillStyle = "rgba(0,0,0,0.3)";
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.05)";
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.globalAlpha = 0.5;
        ctx.fillStyle = "#ffffff";
        ctx.font = "800 9px 'Outfit ExtraBold'";
        ctx.fillText(brandText, bx + 15, by + 20);
        ctx.globalAlpha = 1;
    }

    // ========== MERKEZ KART ==========
    // Dinamik font boyutu: mainText kısa ise 56px, uzunsa küçült
    let mainFontSize = mainText.length > 8 ? 42 : 56;
    ctx.font = `900 ${mainFontSize}px 'Outfit Black'`;
    let mainMeasure = ctx.measureText(mainText).width;
    const cardMaxInnerW = CARD_W - 120; // kart iç genişliği
    while (mainMeasure > cardMaxInnerW && mainFontSize > 20) {
        mainFontSize -= 2;
        ctx.font = `900 ${mainFontSize}px 'Outfit Black'`;
        mainMeasure = ctx.measureText(mainText).width;
    }

    // Side label ölçümü
    ctx.font = "800 9px 'Outfit ExtraBold'";
    const labelMeasure = ctx.measureText(sideLabel).width;

    // Kart ölçüleri
    const cardPadX = 40, cardPadY = 15;
    const cardContentW = Math.max(mainMeasure, labelMeasure);
    const cardW = cardContentW + cardPadX * 2;
    const cardH = mainFontSize + 35 + cardPadY * 2;
    const cardCX = CARD_X + (CARD_W - cardW) / 2;
    const cardCY = CARD_Y + CARD_H - cardH - 25;

    // Kart arka plan
    roundRect(ctx, cardCX, cardCY, cardW, cardH, 20);
    ctx.fillStyle = "rgba(255,255,255,0.02)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Side label (font-weight:800, 9px, uppercase, letter-spacing:3px)
    ctx.fillStyle = themeColor;
    ctx.globalAlpha = 0.8;
    ctx.font = "800 9px 'Outfit ExtraBold'";
    const slW = ctx.measureText(sideLabel).width;
    ctx.fillText(sideLabel, cardCX + (cardW - slW) / 2, cardCY + cardPadY + 12);
    ctx.globalAlpha = 1;

    // Main value (font-weight:950, büyük, glow efektli)
    ctx.save();
    ctx.font = `900 ${mainFontSize}px 'Outfit Black'`;
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "rgba(255,255,255,0.1)";
    ctx.shadowBlur = 30;
    const mvW = ctx.measureText(mainText).width;
    ctx.fillText(mainText, cardCX + (cardW - mvW) / 2, cardCY + cardPadY + 20 + mainFontSize);
    ctx.restore();

    // Dış çerçeve border
    roundRect(ctx, CARD_X, CARD_Y, CARD_W, CARD_H, 24);
    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();

    try {
        return canvas.toBuffer("image/png");
    } catch (err) {
        console.error("Canvas Error:", err);
        return null;
    }
}

async function ilkYazan(client, forceHard = false) {
    const kanal = client.channels.cache.get(global.kanallar.chatKanalı);
    if (!kanal) return;

    const isHard = forceHard || Math.random() < 0.25;
    const odül = isHard ? Math.floor(Math.random() * 15000) + 10000 : Math.floor(Math.random() * 4000) + 1000;

    let kod = "";
    if (isHard) {
        const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        for (let i = 0; i < 10; i++) kod += chars.charAt(Math.floor(Math.random() * chars.length));
    } else {
        kod = Math.random().toString(36).substring(2, 8).toUpperCase();
    }

    const buffer = await generateEventImage(
        client,
        isHard ? "ZOR MOD" : "KLAVYE HIZI",
        isHard ? `Kod oldukça karışık görünüyor, ilk yazan **${odül}** coin kazanır.` : `Aşağıdaki kodu sohbete ilk sen yaz ve **${odül}** coin kazan.`,
        kod,
        "ETKİNLİK KODU",
        isHard
    );

    if (!buffer) return;

    const attachment = new AttachmentBuilder(buffer, { name: 'event.png' });
    const msg = await kanal.send({
        content: isHard ? `Yeni bir etkinlik başladı! Ödül: **${odül}** Coin` : `Hızlı olan kazanır! Ödül: **${odül}** Coin`,
        files: [attachment]
    });

    const filter = m => m.content === kod || (!isHard && m.content.toUpperCase() === kod);
    const collector = kanal.createMessageCollector({ filter, max: 1, time: 25000 });

    collector.on('collect', async m => {
        m.react(m.guild.emojiGöster(global.emojiler?.Onay)).catch(() => { });
        await client.Economy.updateBalance(m.author.id, odül, "add", 1);
        kanal.send({ content: `${m.author} kodu ilk yazan kişi oldu ve **${odül}** coin kazandı.` }).then(x => setTimeout(() => x.delete().catch(() => { }), 5000));
        if (msg.deletable) msg.delete().catch(() => { });
    });

    collector.on('end', (_, reason) => {
        if (reason === 'time' && msg.deletable) msg.delete().catch(() => { });
    });
}

async function doğruKasaBul(client, forceHard = false) {
    const kanal = client.channels.cache.get(global.kanallar.chatKanalı);
    if (!kanal) return;

    const isHard = forceHard || Math.random() < 0.15;
    const boxCount = isHard ? 10 : 5;
    const cevap = Math.floor(Math.random() * boxCount) + 1;
    const odül = isHard ? Math.floor(Math.random() * 40000) + 20000 : Math.floor(Math.random() * 8000) + 3000;

    const buffer = await generateEventImage(
        client,
        isHard ? "BÜYÜK KASA" : "ŞANSLI KASA",
        isHard ? `Tam **${boxCount}** kasa arasından doğru olanı bul ve **${odül}** coin kazan.` : `Doğru kasayı bul ve **${odül}** coin ödülünü kap.`,
        isHard ? "X10 GÜÇ" : "X5 ŞANS",
        "KASA DURUMU",
        isHard
    );

    if (!buffer) return;

    const attachment = new AttachmentBuilder(buffer, { name: 'event.png' });
    const sandikEmoji = parseEmoji(kanal.guild.emojiGöster(global.emojiler?.Görev?.Sandık));

    const rows = [];
    if (isHard) {
        const row1 = new ActionRowBuilder().addComponents(
            [1, 2, 3, 4, 5].map(i => new ButtonBuilder().setCustomId(`kasa_${i}`).setEmoji(sandikEmoji).setStyle(ButtonStyle.Secondary))
        );
        const row2 = new ActionRowBuilder().addComponents(
            [6, 7, 8, 9, 10].map(i => new ButtonBuilder().setCustomId(`kasa_${i}`).setEmoji(sandikEmoji).setStyle(ButtonStyle.Secondary))
        );
        rows.push(row1, row2);
    } else {
        const row = new ActionRowBuilder().addComponents(
            [1, 2, 3, 4, 5].map(i => new ButtonBuilder().setCustomId(`kasa_${i}`).setEmoji(sandikEmoji).setStyle(ButtonStyle.Secondary))
        );
        rows.push(row);
    }

    const msg = await kanal.send({
        content: isHard ? `Büyük kasa etkinliği başladı! Ödül: **${odül}** Coin` : `Şanslı kasayı bulabilecek misin? Ödül: **${odül}** Coin`,
        files: [attachment],
        components: rows
    });

    const basanlar = new Set();
    const collector = msg.createMessageComponentCollector({ componentType: ComponentType.Button, time: 35000 });

    collector.on('collect', async i => {
        if (basanlar.has(i.user.id)) return i.reply({ content: `Sadece tek tahmin hakkınız bulunuyor.`, flags: MessageFlags.Ephemeral }).catch(() => { });

        basanlar.add(i.user.id);
        const secim = parseInt(i.customId.split('_')[1]);

        if (secim === cevap) {
            await client.Economy.updateBalance(i.user.id, odül, "add", 1);
            if (!i.replied) await i.reply({ content: `Tebrikler! Doğru tahmin sonucu **${odül}** coin kazandınız.`, flags: MessageFlags.Ephemeral }).catch(() => { });
            kanal.send({ content: `${i.user} doğru kasayı tercih ederek **${odül}** coin kazandı.` }).then(x => setTimeout(() => x.delete().catch(() => { }), 5000));
            collector.stop();
        } else {
            if (!i.replied) await i.reply({ content: `Maalesef seçtiğiniz kasa boş çıktı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
        }
    });

    collector.on('end', () => {
        if (msg.deletable) msg.delete().catch(() => { });
    });
}

async function matematikOyunu(client, forceHard = false) {
    const kanal = client.channels.cache.get(global.kanallar.chatKanalı);
    if (!kanal) return;

    const isHard = forceHard || Math.random() < 0.25;
    let a, b, c, soru, cevap;

    if (isHard) {
        a = Math.floor(Math.random() * 50) + 10;
        b = Math.floor(Math.random() * 10) + 2;
        c = Math.floor(Math.random() * 100) + 20;
        soru = `(${a} x ${b}) + ${c}`;
        cevap = (a * b) + c;
    } else {
        a = Math.floor(Math.random() * 100) + 1;
        b = Math.floor(Math.random() * 100) + 1;
        const ops = ['+', '-'];
        const op = ops[Math.floor(Math.random() * ops.length)];
        soru = `${a} ${op} ${b}`;
        cevap = op === '+' ? a + b : a - b;
    }

    const odül = isHard ? Math.floor(Math.random() * 12000) + 8000 : Math.floor(Math.random() * 4000) + 1500;

    const buffer = await generateEventImage(
        client,
        isHard ? "ZOR MATEMATİK" : "HIZLI HESAP",
        isHard ? `Bu karmaşık işlemi en hızlı sen çözerek **${odül}** coin kazanabilirsin.` : `İşlemi doğru çözen ilk kişi ol ve **${odül}** coin ödülünü kap.`,
        soru,
        "İŞLEM SORUSU",
        isHard
    );

    if (!buffer) return;

    const choices = [cevap];
    let attempts = 0;
    while (choices.length < 5 && attempts < 200) {
        attempts++;
        const diff = Math.floor(Math.random() * 30) - 15;
        const wrong = cevap + diff;
        if (diff !== 0 && !choices.includes(wrong)) choices.push(wrong);
    }
    // Fallback: hâlâ 5 şık yoksa sıralı ekle
    let fallback = 1;
    while (choices.length < 5) {
        const wrong = cevap + fallback;
        if (!choices.includes(wrong)) choices.push(wrong);
        fallback++;
    }
    choices.sort(() => Math.random() - 0.5);

    const attachment = new AttachmentBuilder(buffer, { name: 'event.png' });
    const row = new ActionRowBuilder().addComponents(
        choices.map(c => new ButtonBuilder()
            .setCustomId(`math_${c}`)
            .setLabel(`${c}`)
            .setStyle(isHard ? ButtonStyle.Danger : ButtonStyle.Primary)
        )
    );

    const msg = await kanal.send({
        content: isHard ? `Matematik etkinliği başladı! Ödül: **${odül}** Coin` : `Hesaplama yeteneğini konuştur! Ödül: **${odül}** Coin`,
        files: [attachment],
        components: [row]
    });

    const basanlar = new Set();
    const collector = msg.createMessageComponentCollector({ componentType: ComponentType.Button, time: 30000 });

    collector.on('collect', async i => {
        if (basanlar.has(i.user.id)) return i.reply({ content: `Sadece tek cevap hakkınız bulunuyor.`, flags: MessageFlags.Ephemeral }).catch(() => { });

        basanlar.add(i.user.id);
        const secim = parseInt(i.customId.split('_')[1]);

        if (secim === cevap) {
            await client.Economy.updateBalance(i.user.id, odül, "add", 1);
            if (!i.replied) await i.reply({ content: `Harika! Doğru sonuçla **${odül}** coin kazandınız.`, flags: MessageFlags.Ephemeral }).catch(() => { });
            kanal.send({ content: `${i.user} matematik sorusunu doğru yanıtlayarak **${odül}** coin kazandı.` }).then(x => setTimeout(() => x.delete().catch(() => { }), 5000));
            collector.stop();
        } else {
            if (!i.replied) await i.reply({ content: `Hatalı bir sonuç girdiniz.`, flags: MessageFlags.Ephemeral }).catch(() => { });
        }
    });

    collector.on('end', () => {
        if (msg.deletable) msg.delete().catch(() => { });
    });
}
