const { ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
const path = require('path');

const FONTS_DIR = path.join(__dirname, '..', 'Economy', '_fonts');
try {
    GlobalFonts.registerFromPath(path.join(FONTS_DIR, 'Outfit-Regular.ttf'), 'Outfit');
    GlobalFonts.registerFromPath(path.join(FONTS_DIR, 'Outfit-SemiBold.ttf'), 'Outfit SemiBold');
    GlobalFonts.registerFromPath(path.join(FONTS_DIR, 'Outfit-ExtraBold.ttf'), 'Outfit ExtraBold');
    GlobalFonts.registerFromPath(path.join(FONTS_DIR, 'Outfit-Black.ttf'), 'Outfit Black');
    GlobalFonts.registerFromPath('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 'DejaVu Sans');
    GlobalFonts.registerFromPath('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 'DejaVu Sans Bold');
} catch (e) { }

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

function drawCard(ctx, x, y, w, h, label, value, valueColor) {
    roundRect(ctx, x, y, w, h, 8);
    ctx.fillStyle = '#1e1f22';
    ctx.fill();

    // Border
    roundRect(ctx, x, y, w, h, 8);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Label
    ctx.font = '14px "Outfit SemiBold"';
    ctx.fillStyle = '#b5bac1';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + 30);

    // Value
    ctx.font = '36px "Outfit Black"';
    ctx.fillStyle = valueColor;
    ctx.textAlign = 'center';
    ctx.fillText(String(value), x + w / 2, y + 72);
}

module.exports = {
    Isim: "ysay",
    Komut: ["yetkili-say", "yetkili-bilgi"],
    Kullanim: "ysay",
    Aciklama: "Yetkili bilgilerini görsel olarak gösterir.",
    Kategori: "yönetim",
    Extend: true,
    onLoad: function (client) { },
    onRequest: async function (client, message, args) {
        const isAdmin = message.member.permissions.has(PermissionFlagsBits.Administrator);
        const hasKurucu = roller.kurucuRolleri?.some(id => message.member.roles.cache.has(id));
        if (!isAdmin && !hasKurucu) {
            return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        }

        const YETKILI_ROLE = roller.altilkyetki;

        const kategoriler = {
            public:   kanallar.publicKategorisi,
            streamer: kanallar.streamerKategorisi,
            register: kanallar.registerKategorisi,
            sorun:    kanallar.sorunCozmeKategorisi,
        };

        const members = message.guild.members.cache;
        const yetkililer = members.filter(m => !m.user.bot && m.roles.cache.has(YETKILI_ROLE));

        const inCategory = (m, catId) => m.voice?.channel && m.voice.channel.parentId === catId;
        const mazeretliRolü = roller.mazeretliRolü;

        const s = {
            yetkiliSayisi:   yetkililer.size,
            yetkiliSes:      yetkililer.filter(m => m.voice?.channel).size,
            yetkiliAfk:      yetkililer.filter(m => m.voice?.channel && m.voice.selfDeaf && m.voice.selfMute).size,
            yetkiliOffline:  yetkililer.filter(m => { const p = m.presence?.status; return !p || p === 'offline'; }).size,
            yetkiliPublic:   yetkililer.filter(m => inCategory(m, kategoriler.public)).size,
            yetkiliRegister: yetkililer.filter(m => inCategory(m, kategoriler.register)).size,
            yetkiliSorun:    yetkililer.filter(m => inCategory(m, kategoriler.sorun)).size,
            yetkiliStreamer:  yetkililer.filter(m => inCategory(m, kategoriler.streamer)).size,
            yetkiliMazeret:  mazeretliRolü ? yetkililer.filter(m => m.roles.cache.has(mazeretliRolü)).size : 0,
        };

        // --- Canvas Rendering ---
        const PADDING = 24;
        const CARD_GAP = 16;
        const CARD_W = 280;
        const CARD_H = 90;
        const COLS = 3;

        const cards = [
            ['Yetkili Sayısı',      s.yetkiliSayisi,   '#ffffff'],
            ['Yetkili Ses',         s.yetkiliSes,      '#ffffff'],
            ['Yetkili AFK',         s.yetkiliAfk,      '#ffffff'],
            ['Yetkili Public',      s.yetkiliPublic,   '#ffffff'],
            ['Yetkili Register',    s.yetkiliRegister, '#ffffff'],
            ['Yetkili Sorun Çözme', s.yetkiliSorun,    '#ffffff'],
            ['Yetkili Streamer',    s.yetkiliStreamer,  '#ffffff'],
            ['Yetkili Offline',     s.yetkiliOffline,  '#ffffff'],
            ['Yetkili Mazeret',     s.yetkiliMazeret,  '#ffffff'],
        ];

        const ROWS = Math.ceil(cards.length / COLS);
        const panelW = PADDING * 2 + COLS * CARD_W + (COLS - 1) * CARD_GAP;
        const headerH = 90;
        const gridH = ROWS * CARD_H + (ROWS - 1) * CARD_GAP;
        const panelH = PADDING + headerH + gridH + PADDING;

        const canvas = createCanvas(panelW, panelH);
        const ctx = canvas.getContext('2d');

        // Background
        roundRect(ctx, 0, 0, panelW, panelH, 12);
        ctx.fillStyle = '#36393f';
        ctx.fill();

        // Title
        ctx.font = '40px "Outfit Black"';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText('Yetkili Bilgileri', panelW / 2, PADDING + 42);

        // Subtitle
        ctx.font = '16px "Outfit SemiBold", "DejaVu Sans Bold"';
        ctx.fillStyle = '#7289da';
        ctx.textAlign = 'center';
        ctx.fillText(message.guild.name.toUpperCase(), panelW / 2, PADDING + 68);

        // Cards
        const gridStartY = PADDING + headerH;
        cards.forEach((card, i) => {
            const col = i % COLS;
            const row = Math.floor(i / COLS);
            const x = PADDING + col * (CARD_W + CARD_GAP);
            const y = gridStartY + row * (CARD_H + CARD_GAP);
            drawCard(ctx, x, y, CARD_W, CARD_H, card[0], card[1], card[2]);
        });

        const buffer = canvas.toBuffer('image/png');
        const attachment = new AttachmentBuilder(buffer, { name: 'yetkili-panel.png' });

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ysay_cagir').setLabel('Bütün Yetkilileri Çağır').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ysay_dm').setLabel('Yetkili DM').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ysay_listele').setLabel('Toplam Yetkilileri Göster').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ysay_etiketle').setLabel('Seste Olmayanları Etiketle').setStyle(ButtonStyle.Secondary),
        );

        await message.delete().catch(() => {});
        await message.channel.send({ files: [attachment], components: [row] });
    }
};