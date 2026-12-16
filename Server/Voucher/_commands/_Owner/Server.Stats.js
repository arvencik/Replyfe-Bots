const { MessageFlags } = require("discord.js");
const { Client, Message, ActionRowBuilder, StringSelectMenuBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { createCanvas, loadImage, registerFont } = require("canvas");
const { genEmbed } = require("../../../../Global/Init/Embed");

// Helper function to get emojis
function getEmojis(guild) {
    const resolveEmoji = (key) => {
        try {
            const value = emojiler?.[key] ?? key;
            const found = guild.emojiGöster(value);
            const str = `${found}`;
            return (!str || str.includes('#EmojiBulunamadı')) ? '' : str;
        } catch {
            return '';
        }
    };

    return {
        stats: resolveEmoji('miniicon'),
        voice: resolveEmoji('voiceDeaf'),
        time: resolveEmoji('sarıYıldız'),
        tag: resolveEmoji('Tag'),
        chart: resolveEmoji('rubyBit'),
        server: resolveEmoji('wortexdev'),
        onay: resolveEmoji('Onay'),
        iptal: resolveEmoji('Iptal')
    };
}

module.exports = {
    Isim: "serverstats",
    Komut: ["sunucustat", "sstat", "serverstatistics"],
    Kullanim: ".serverstats",
    Aciklama: "Detaylı sunucu istatistiklerini görüntüler (Owner Only)",
    Kategori: "owner",
    Extend: false,

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<string>} args
     */
    onRequest: async function (client, message, args) {
        // Owner kontrolü
        const botOwners = [
            message.guild?.ownerId,
            ...(global.sistem?.OWNERS || []),
            "485837416670953484"
        ].filter(Boolean);

        const guild = message.guild;
        const E = getEmojis(guild);

        if (!botOwners.includes(message.member.id)) {
            return message.reply({ content: `${E.iptal} Bu komutu sadece sunucu sahipleri kullanabilir!` }).catch(() => { });
        }

        const GUILD_SETTINGS = require("../../../../Global/Databases/Schemas/Global.Guild.Settings");
        const Users = require("../../../../Global/Databases/Schemas/Client.Users");

        // Veri toplama
        let senk = await GUILD_SETTINGS.findOne({ guildID: guild.id });
        if (!senk || !senk.Ayarlar) {
            return message.reply({ content: `${E.iptal} Sunucu ayarları bulunamadı!` }).catch(() => { });
        }

        const ayarlar = senk.Ayarlar;
        const roller = global.roller || {};

        // Menü oluştur
        const menuRow = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId("server_stats_menu")
                .setPlaceholder(`${E.stats} İstatistik türünü seçin...`)
                .addOptions([
                    {
                        label: "Genel İstatistikler",
                        description: "Sunucu genel üye istatistikleri",
                        value: "general_stats",
                        emoji: "📊"
                    },
                    {
                        label: "Ses İstatistikleri",
                        description: "Sesli kanal kullanım istatistikleri",
                        value: "voice_stats",
                        emoji: "🎤"
                    },
                    {
                        label: "Zaman Bazlı İstatistikler",
                        description: "Saatlik, günlük, haftalık katılımlar",
                        value: "time_stats",
                        emoji: "📅"
                    },
                    {
                        label: "Tag & Kayıt İstatistikleri",
                        description: "Tag ve kayıt bilgileri",
                        value: "tag_stats",
                        emoji: "🏷️"
                    },
                    {
                        label: "Sunucu Grafikleri",
                        description: "Günlük üye ve aktivite grafikleri",
                        value: "charts",
                        emoji: "📈"
                    },
                    {
                        label: "Sunucu Bilgileri",
                        description: "Detaylı sunucu özellikleri",
                        value: "server_info",
                        emoji: "🌐"
                    }
                ])
        );

        const embed = new genEmbed()
            .setTitle(`${E.stats} Sunucu İstatistik Paneli`)
            .setDescription(
                `Merhaba ${message.author},\n\n` +
                `Aşağıdaki menüden görüntülemek istediğiniz istatistik türünü seçin.\n` +
                `Her seçim için detaylı ve görsel bir rapor oluşturulacaktır.\n\n` +
                `**Mevcut Seçenekler:**\n` +
                `${appEmoji("Chart") || "📈"} **Genel İstatistikler** - Toplam üye, online/offline, bot sayıları\n` +
                `${appEmoji("Mic") || "🎤"} **Ses İstatistikleri** - Sesli kanal kullanımları, mute/deaf durumları\n` +
                `${appEmoji("takvim") || "📅"} **Zaman Bazlı** - Son saat, gün, hafta, ay katılımları\n` +
                `🏷️ **Tag & Kayıt** - Taglı üyeler, kayıt istatistikleri\n` +
                `${appEmoji("Chart") || "📊"} **Grafikler** - Günlük aktivite grafikleri\n` +
                `🌐 **Sunucu Bilgileri** - Roller, kanallar, emojiler, boost durumu`
            )
            .setThumbnail(guild.iconURL({ dynamic: true, size: 256 }))
            .setColor("#2F3136")
            .setFooter({ text: `${message.author.tag} tarafından istendi`, iconURL: message.author.displayAvatarURL() });

        const msg = await message.reply({
            embeds: [embed],
            components: [menuRow]
        });

        // Collector
        const collector = msg.createMessageComponentCollector({
            filter: (i) => i.user.id === message.author.id,
            time: 300000 // 5 dakika
        });

        collector.on("collect", async (interaction) => {
            if (!interaction.isStringSelectMenu()) return;

            await interaction.deferUpdate();

            const selectedValue = interaction.values[0];
            let attachment;
            let statsEmbed = new genEmbed();

            try {
                switch (selectedValue) {
                    case "general_stats":
                        attachment = await generateGeneralStats(guild, senk, ayarlar, roller);
                        statsEmbed.setTitle(`${E.stats} Genel İstatistikler`)
                            .setDescription(`**${guild.name}** sunucusunun genel üye istatistikleri`)
                            .setImage('attachment://general-stats.png')
                            .setColor("#1a1a2e");
                        break;
                    case "voice_stats":
                        attachment = await generateVoiceStats(guild);
                        statsEmbed.setTitle(`${E.voice} Ses İstatistikleri`)
                            .setDescription(`**${guild.name}** sunucusunun sesli kanal kullanım istatistikleri`)
                            .setImage('attachment://voice-stats.png')
                            .setColor("#2d1b69");
                        break;
                    case "time_stats":
                        attachment = await generateTimeStats(guild);
                        statsEmbed.setTitle(`${E.time} Zaman Bazlı İstatistikler`)
                            .setDescription(`**${guild.name}** sunucusunun zaman bazlı giriş ve kayıt istatistikleri`)
                            .setImage('attachment://time-stats.png')
                            .setColor("#134e5e");
                        break;
                    case "tag_stats":
                        attachment = await generateTagStats(guild, senk, ayarlar, roller, Users);
                        statsEmbed.setTitle(`${E.tag} Tag & Kayıt İstatistikleri`)
                            .setDescription(`**${guild.name}** sunucusunun tag ve kayıt bilgileri`)
                            .setImage('attachment://tag-stats.png')
                            .setColor("#4a148c");
                        break;
                    case "charts":
                        attachment = await generateCharts(guild, senk);
                        statsEmbed.setTitle(`${E.chart} Sunucu Grafikleri`)
                            .setDescription(`**${guild.name}** sunucusunun günlük aktivite grafikleri`)
                            .setImage('attachment://charts.png')
                            .setColor("#1e1e2e");
                        break;
                    case "server_info":
                        attachment = await generateServerInfo(guild);
                        statsEmbed.setTitle(`${E.server} Sunucu Bilgileri`)
                            .setDescription(`**${guild.name}** sunucusunun detaylı özellikleri`)
                            .setImage('attachment://server-info.png')
                            .setColor("#0f2027");
                        break;
                }

                if (attachment) {
                    statsEmbed.setFooter({
                        text: `${message.author.tag} tarafından istendi • ${new Date().toLocaleString("tr-TR")}`,
                        iconURL: message.author.displayAvatarURL()
                    });

                    await interaction.editReply({
                        embeds: [statsEmbed],
                        files: [attachment],
                        components: [menuRow]
                    });
                }
            } catch (error) {
                console.error("Canvas oluşturma hatası:", error);
                await interaction.followUp({
                    content: `${E.iptal} İstatistik oluşturulurken bir hata oluştu!`,
                    flags: MessageFlags.Ephemeral
                });
            }
        });

        collector.on("end", () => {
            msg.edit({ components: [] }).catch(() => { });
        });
    }
};

// Canvas oluşturma fonksiyonları

async function generateGeneralStats(guild, senk, ayarlar, roller) {
    const canvas = createCanvas(1600, 900);
    const ctx = canvas.getContext("2d");

    // Arka plan - Daha zengin gradient
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, "#0f0c29");
    gradient.addColorStop(0.5, "#302b63");
    gradient.addColorStop(1, "#24243e");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Dekoratif çemberler (arka planda)
    ctx.globalAlpha = 0.05;
    for (let i = 0; i < 3; i++) {
        const circleGradient = ctx.createRadialGradient(
            canvas.width * (0.2 + i * 0.3),
            canvas.height * 0.5,
            0,
            canvas.width * (0.2 + i * 0.3),
            canvas.height * 0.5,
            300
        );
        circleGradient.addColorStop(0, "#ffffff");
        circleGradient.addColorStop(1, "transparent");
        ctx.fillStyle = circleGradient;
        ctx.beginPath();
        ctx.arc(canvas.width * (0.2 + i * 0.3), canvas.height * 0.5, 300, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Başlık - Glow efekti ile
    ctx.shadowColor = "#4ecdc4";
    ctx.shadowBlur = 20;
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 56px Arial";
    ctx.textAlign = "center";
    ctx.fillText("📈 GENEL İSTATİSTİKLER", canvas.width / 2, 90);
    ctx.shadowBlur = 0;

    // Alt başlık
    ctx.font = "28px Arial";
    ctx.fillStyle = "#a8dadc";
    ctx.fillText(guild.name, canvas.width / 2, 135);

    // Üst çizgi
    ctx.strokeStyle = "#4ecdc4";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2 - 200, 150);
    ctx.lineTo(canvas.width / 2 + 200, 150);
    ctx.stroke();

    const _members = guild.members.cache;
    const toplamAktif = _members.filter(m => m.presence && m.presence.status !== "offline").size;
    const botMembers = _members.filter(x => x.user.bot).size;
    const humanMembers = _members.filter(x => !x.user.bot).size;

    const stats = [
        { label: "Toplam Üye", value: guild.memberCount.toLocaleString(), icon: "👥", color: "#4ecdc4", gradient: ["#4ecdc4", "#44a08d"] },
        { label: "İnsan Üye", value: humanMembers.toLocaleString(), icon: "👤", color: "#44af69", gradient: ["#44af69", "#3d9960"] },
        { label: "Bot Üye", value: botMembers.toLocaleString(), icon: "🤖", color: "#f77f00", gradient: ["#f77f00", "#d66d00"] },
        { label: "Çevrimiçi", value: toplamAktif.toLocaleString(), icon: "🟢", color: "#06ffa5", gradient: ["#06ffa5", "#00d98a"] },
        { label: "Çevrimdışı", value: (guild.memberCount - toplamAktif).toLocaleString(), icon: "⚫", color: "#95a5a6", gradient: ["#95a5a6", "#7f8c8d"] },
        { label: "Roller", value: guild.roles.cache.size.toLocaleString(), icon: "🎭", color: "#9b59b6", gradient: ["#9b59b6", "#8e44ad"] },
        { label: "Kanallar", value: guild.channels.cache.size.toLocaleString(), icon: "📺", color: "#3498db", gradient: ["#3498db", "#2980b9"] },
        { label: "Emojiler", value: guild.emojis.cache.size.toLocaleString(), icon: "😀", color: "#f1c40f", gradient: ["#f1c40f", "#f39c12"] }
    ];

    // İstatistik kartları - Modern tasarım
    const cardWidth = 340;
    const cardHeight = 160;
    const padding = 40;
    const startX = 100;
    const startY = 220;

    stats.forEach((stat, index) => {
        const row = Math.floor(index / 4);
        const col = index % 4;
        const x = startX + col * (cardWidth + padding);
        const y = startY + row * (cardHeight + padding);

        // Kart shadow
        ctx.shadowColor = "rgba(0, 0, 0, 0.3)";
        ctx.shadowBlur = 15;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 5;

        // Kart arka planı - Gradient
        const cardGradient = ctx.createLinearGradient(x, y, x, y + cardHeight);
        cardGradient.addColorStop(0, "rgba(255, 255, 255, 0.08)");
        cardGradient.addColorStop(1, "rgba(255, 255, 255, 0.03)");
        ctx.fillStyle = cardGradient;
        roundRect(ctx, x, y, cardWidth, cardHeight, 20);
        ctx.fill();

        // Kart border - Gradient
        const borderGradient = ctx.createLinearGradient(x, y, x + cardWidth, y + cardHeight);
        borderGradient.addColorStop(0, stat.gradient[0]);
        borderGradient.addColorStop(1, stat.gradient[1]);
        ctx.strokeStyle = borderGradient;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.shadowBlur = 0;

        // İkon arka planı - Circular glow
        const iconX = x + 50;
        const iconY = y + 55;
        const iconRadius = 35;

        const iconGradient = ctx.createRadialGradient(iconX, iconY, 0, iconX, iconY, iconRadius);
        iconGradient.addColorStop(0, stat.color + "40");
        iconGradient.addColorStop(1, "transparent");
        ctx.fillStyle = iconGradient;
        ctx.beginPath();
        ctx.arc(iconX, iconY, iconRadius, 0, Math.PI * 2);
        ctx.fill();

        // İkon
        ctx.font = "48px Arial";
        ctx.textAlign = "center";
        ctx.fillText(stat.icon, iconX, iconY + 15);

        // Değer - Glow efekti
        ctx.shadowColor = stat.color;
        ctx.shadowBlur = 10;
        ctx.font = "bold 42px Arial";
        const valueGradient = ctx.createLinearGradient(x + 110, y + 30, x + 110, y + 70);
        valueGradient.addColorStop(0, stat.gradient[0]);
        valueGradient.addColorStop(1, stat.gradient[1]);
        ctx.fillStyle = valueGradient;
        ctx.textAlign = "left";
        ctx.fillText(stat.value, x + 110, y + 60);
        ctx.shadowBlur = 0;

        // Label
        ctx.font = "20px Arial";
        ctx.fillStyle = "#ecf0f1";
        ctx.fillText(stat.label, x + 30, y + 120);

        // Alt çizgi
        ctx.strokeStyle = stat.color + "30";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 30, y + 135);
        ctx.lineTo(x + cardWidth - 30, y + 135);
        ctx.stroke();
    });

    // Alt bilgi - Modern footer
    const footerY = canvas.height - 40;
    ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
    roundRect(ctx, 50, footerY - 30, canvas.width - 100, 50, 10);
    ctx.fill();

    ctx.font = "18px Arial";
    ctx.fillStyle = "#95a5a6";
    ctx.textAlign = "center";
    ctx.fillText(`Oluşturulma: ${new Date().toLocaleString("tr-TR")} • Toplam ${guild.memberCount} Üye`, canvas.width / 2, footerY);

    return new AttachmentBuilder(canvas.toBuffer(), { name: "general-stats.png" });
}

async function generateVoiceStats(guild) {
    const canvas = createCanvas(1600, 900);
    const ctx = canvas.getContext("2d");

    // Arka plan - Deep Purple Gradient
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, "#1a0f3d");
    gradient.addColorStop(0.5, "#2d1b69");
    gradient.addColorStop(1, "#1a0f3d");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Dekoratif Glowlar
    drawGlow(ctx, 200, 200, 300, "#a855f720");
    drawGlow(ctx, 1400, 700, 400, "#3b82f620");

    // Başlık
    ctx.shadowColor = "#a855f7";
    ctx.shadowBlur = 20;
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 56px Arial";
    ctx.textAlign = "center";
    ctx.fillText("🎤 SES İSTATİSTİKLERİ", canvas.width / 2, 90);
    ctx.shadowBlur = 0;

    const _members = guild.members.cache;
    const voiceMembers = _members.filter(x => x.voice.channel && !x.user.bot).size;
    const deafMembers = _members.filter(x => x.voice.channel && x.voice.selfDeaf && !x.user.bot).size;
    const muteMembers = _members.filter(x => x.voice.channel && x.voice.selfMute && !x.user.bot).size;
    const streamMembers = _members.filter(x => x.voice.channel && x.voice.streaming).size;
    const camMembers = _members.filter(x => x.voice.channel && x.voice.selfVideo).size;

    const voiceStats = [
        { label: "Seste Olan Üyeler", value: voiceMembers, icon: "🎤", color: "#60a5fa", max: guild.memberCount, desc: "Toplam seste bulunan aktif kullanıcılar" },
        { label: "Kulaklığı Kapalı", value: deafMembers, icon: "🔇", color: "#f43f5e", max: voiceMembers, desc: "Sesi duymayan kullanıcılar" },
        { label: "Mikrofonu Kapalı", value: muteMembers, icon: "🔴", color: "#fb923c", max: voiceMembers, desc: "Konuşmayan kullanıcılar" },
        { label: "Yayında Olanlar", value: streamMembers, icon: "📡", color: "#a855f7", max: voiceMembers, desc: "Ekran paylaşımı yapanlar" },
        { label: "Kamerası Açık", value: camMembers, icon: "📹", color: "#22c55e", max: voiceMembers, desc: "Görüntülü konuşanlar" }
    ];

    const contentWidth = 1200;
    const startX = (canvas.width - contentWidth) / 2;
    const startY = 200;
    const barSpacing = 130;
    const barHeight = 60;

    voiceStats.forEach((stat, index) => {
        const y = startY + index * barSpacing;
        const progress = stat.max > 0 ? stat.value / stat.max : 0;

        // Sol: İkon ve Metinler
        ctx.textAlign = "left";
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 28px Arial";
        ctx.fillText(`${stat.icon} ${stat.label}`, startX, y - 15);

        ctx.font = "18px Arial";
        ctx.fillStyle = "#94a3b8";
        ctx.fillText(stat.desc, startX, y + barHeight + 30);

        // Sağ: Sayısal Veri
        ctx.textAlign = "right";
        ctx.font = "bold 32px Arial";
        ctx.fillStyle = stat.color;
        ctx.fillText(`${stat.value} / ${stat.max}`, startX + contentWidth, y - 15);

        // Progress Bar Arkaplan (Glassmorphism)
        ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
        roundRect(ctx, startX, y, contentWidth, barHeight, 30);
        ctx.fill();

        // Progress Bar Dolgu
        if (progress > 0) {
            const fillWidth = contentWidth * progress;
            const barGradient = ctx.createLinearGradient(startX, 0, startX + fillWidth, 0);
            barGradient.addColorStop(0, stat.color);
            barGradient.addColorStop(1, adjustColor(stat.color, 40));

            ctx.shadowColor = stat.color;
            ctx.shadowBlur = 10;
            ctx.fillStyle = barGradient;
            roundRect(ctx, startX, y, fillWidth, barHeight, 30);
            ctx.fill();
            ctx.shadowBlur = 0;
        }

        // Yüzde Balonu (Barın üstünde)
        const percentage = (progress * 100).toFixed(1) + "%";
        ctx.font = "bold 16px Arial";
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.fillText(percentage, startX + (contentWidth * progress) + (progress > 0.95 ? -40 : 40), y + barHeight / 2 + 6);
    });

    // Footer
    const footerY = canvas.height - 40;
    ctx.font = "18px Arial";
    ctx.fillStyle = "#64748b";
    ctx.textAlign = "center";
    ctx.fillText(`Sunucu Aktiflik Raporu • ${new Date().toLocaleString("tr-TR")}`, canvas.width / 2, footerY);

    return new AttachmentBuilder(canvas.toBuffer(), { name: "voice-stats.png" });
}

async function generateTimeStats(guild) {
    const canvas = createCanvas(1600, 1000);
    const ctx = canvas.getContext("2d");

    // Arka plan - Emerald Gradient
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, "#064e3b");
    gradient.addColorStop(0.5, "#065f46");
    gradient.addColorStop(1, "#064e3b");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawGlow(ctx, 800, 500, 500, "#10b98115");

    // Başlık
    ctx.shadowColor = "#10b981";
    ctx.shadowBlur = 20;
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 56px Arial";
    ctx.textAlign = "center";
    ctx.fillText("📅 ZAMAN BAZLI İSTATİSTİKLER", canvas.width / 2, 90);
    ctx.shadowBlur = 0;

    const _members = guild.members.cache;
    const now = new Date().getTime();

    const lastHours = _members.filter(a => (now - a.joinedTimestamp) < 3600000).size;
    const lastDays = _members.filter(a => (now - a.joinedTimestamp) < 86400000).size;
    const lastWeeks = _members.filter(a => (now - a.joinedTimestamp) < 604800000).size;
    const lastMonthly = _members.filter(a => (now - a.joinedTimestamp) < 2629800000).size;

    const Users = require("../../../../Global/Databases/Schemas/Client.Users");
    let allUsers = await Users.find({});

    const regDay = allUsers.filter(u => u.Registrant && u.Date && (now - u.Date) < 86400000).length;
    const regWeek = allUsers.filter(u => u.Registrant && u.Date && (now - u.Date) < 604800000).length;
    const regMonth = allUsers.filter(u => u.Registrant && u.Date && (now - u.Date) < 2629800000).length;

    // ÜST: Dairesel Göstergeler (Giriş)
    const joinData = [
        { label: "1 Saat", value: lastHours, color: "#f87171", icon: "⏰" },
        { label: "24 Saat", value: lastDays, color: "#34d399", icon: "📆" },
        { label: "7 Gün", value: lastWeeks, color: "#60a5fa", icon: "📅" },
        { label: "30 Gün", value: lastMonthly, color: "#fbbf24", icon: "🗓️" }
    ];

    const startX = 200;
    const circleY = 320;
    const spacing = 400;

    joinData.forEach((data, index) => {
        const x = startX + index * spacing;
        const radius = 100;
        const progress = Math.min(data.value / Math.max(lastMonthly, 1), 1);

        // Arkaplan Halkası
        ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
        ctx.lineWidth = 15;
        ctx.beginPath();
        ctx.arc(x, circleY, radius, 0, Math.PI * 2);
        ctx.stroke();

        // Değer Halkası
        ctx.strokeStyle = data.color;
        ctx.lineCap = "round";
        ctx.shadowColor = data.color;
        ctx.shadowBlur = 10;
        ctx.lineWidth = 15;
        ctx.beginPath();
        ctx.arc(x, circleY, radius, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * (progress || 0.01)));
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Metinler
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 36px Arial";
        ctx.textAlign = "center";
        ctx.fillText(data.value, x, circleY + 15);

        ctx.font = "bold 24px Arial";
        ctx.fillStyle = data.color;
        ctx.fillText(data.icon, x, circleY - 35);

        ctx.font = "bold 22px Arial";
        ctx.fillStyle = "#ffffff";
        ctx.fillText(data.label, x, circleY + 160);
    });

    // ALT: Kayıt Kartları
    const regData = [
        { label: "Son 24 Saat Kayıt", value: regDay, total: lastDays, color: "#10b981" },
        { label: "Haftalık Kayıt", value: regWeek, total: lastWeeks, color: "#3b82f6" },
        { label: "Aylık Kayıt", value: regMonth, total: lastMonthly, color: "#f59e0b" }
    ];

    const cardWidth = 450;
    const cardHeight = 250;
    const cardY = 600;
    const cardStartX = 125;
    const cardSpacing = 475;

    regData.forEach((data, index) => {
        const x = cardStartX + index * cardSpacing;
        const ratio = data.total > 0 ? (data.value / data.total) : 0;

        // Kart Arkaplan
        ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
        roundRect(ctx, x, cardY, cardWidth, cardHeight, 25);
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Kart Başlık
        ctx.textAlign = "left";
        ctx.font = "bold 26px Arial";
        ctx.fillStyle = "#ffffff";
        ctx.fillText(data.label, x + 30, cardY + 50);

        // Büyük Sayı
        ctx.font = "bold 60px Arial";
        ctx.fillStyle = data.color;
        ctx.fillText(data.value, x + 30, cardY + 130);

        // Alt Bilgi
        ctx.font = "18px Arial";
        ctx.fillStyle = "#94a3b8";
        ctx.fillText(`Toplam Giriş: ${data.total}`, x + 30, cardY + 170);

        // Küçük Bar
        ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
        roundRect(ctx, x + 30, cardY + 200, cardWidth - 60, 15, 10);
        ctx.fill();

        if (ratio > 0) {
            ctx.fillStyle = data.color;
            roundRect(ctx, x + 30, cardY + 200, (cardWidth - 60) * ratio, 15, 10);
            ctx.fill();
        }

        ctx.textAlign = "right";
        ctx.font = "bold 24px Arial";
        ctx.fillText(`%${(ratio * 100).toFixed(1)}`, x + cardWidth - 30, cardY + 130);
    });

    return new AttachmentBuilder(canvas.toBuffer(), { name: "time-stats.png" });
}

async function generateTagStats(guild, senk, ayarlar, roller, Users) {
    const canvas = createCanvas(1600, 1000);
    const ctx = canvas.getContext("2d");

    // Arka plan - Purple/Navy Gradient
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, "#2e1065");
    gradient.addColorStop(0.5, "#4c1d95");
    gradient.addColorStop(1, "#2e1065");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawGlow(ctx, 400, 300, 400, "#8b5cf615");
    drawGlow(ctx, 1200, 700, 500, "#d946ef10");

    // Başlık
    ctx.shadowColor = "#a78bfa";
    ctx.shadowBlur = 20;
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 56px Arial";
    ctx.textAlign = "center";
    ctx.fillText("🏷️ TAG & KAYIT İSTATİSTİKLERİ", canvas.width / 2, 90);
    ctx.shadowBlur = 0;

    const _members = guild.members.cache;
    const tagMembers = ayarlar.type ? _members.filter(x => x.roles.cache.has(roller.tagRolü) || x.user.username.includes(ayarlar.tag)).size : 0;

    let recordscuklar = [];
    let _users = await Users.find({});
    _users.filter(x => guild.members.cache.get(x._id) && x.Registrant).map(x => {
        recordscuklar.push(x._id);
    });

    const Last = {
        tagged: senk.Caches.lastTagged || "485837416670953484",
        leaving: senk.Caches.latest,
        record: senk.Caches.lastRecord || "485837416670953484",
    };

    let sonTaglı = guild.client.users.cache.get(Last.tagged);
    let sonKayıt = guild.client.users.cache.get(Last.record);
    let kayıtbilgisi = await Users.findOne({ _id: sonKayıt?.id });
    let lastname = kayıtbilgisi?.Name || sonTaglı?.username || "Bilinmiyor";

    // ANA KARTLAR
    const mainStats = [
        { label: "Taglı Üyeler", value: tagMembers, icon: "🏷️", color: "#f87171", desc: "Tagımızı taşıyan üyeler" },
        { label: "Kayıtlı Üyeler", value: recordscuklar.length, icon: "📝", color: "#60a5fa", desc: "Kaydı yapılmış üyeler" },
        { label: "Kayıtsız Üyeler", value: guild.memberCount - recordscuklar.length, icon: "❓", color: "#94a3b8", desc: "Kayıt bekleyen üyeler" }
    ];

    const cardWidth = 450;
    const cardHeight = 220;
    const startX = 125;
    const cardY = 200;
    const spacing = 40;

    mainStats.forEach((stat, index) => {
        const x = startX + index * (cardWidth + spacing);

        // Kart
        ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
        roundRect(ctx, x, cardY, cardWidth, cardHeight, 25);
        ctx.fill();
        ctx.strokeStyle = stat.color + "40";
        ctx.lineWidth = 3;
        ctx.stroke();

        // İkon Glow
        drawGlow(ctx, x + 70, cardY + 70, 60, stat.color + "20");

        // Veriler
        ctx.textAlign = "left";
        ctx.font = "bold 50px Arial";
        ctx.fillStyle = "#ffffff";
        ctx.fillText(stat.icon, x + 40, cardY + 80);

        ctx.font = "bold 64px Arial";
        ctx.fillStyle = stat.color;
        ctx.fillText(stat.value, x + 130, cardY + 90);

        ctx.font = "bold 28px Arial";
        ctx.fillStyle = "#ffffff";
        ctx.fillText(stat.label, x + 40, cardY + 160);

        ctx.font = "18px Arial";
        ctx.fillStyle = "#94a3b8";
        ctx.fillText(stat.desc, x + 40, cardY + 195);
    });

    // ALT BÖLÜM: Son Aktiviteler
    ctx.textAlign = "left";
    ctx.font = "bold 32px Arial";
    ctx.fillStyle = "#ffffff";
    ctx.fillText("🌟 Son Aktiviteler", 125, 520);

    const activities = [
        { label: "Yeni Taglı Üye", value: sonTaglı?.username || "Bilinmiyor", icon: "🏷️", color: "#f87171", time: "Tagımızı alan son üye" },
        { label: "Yeni Kayıt Edilen", value: lastname, icon: "📝", color: "#60a5fa", time: "Sunucuya son kayıt olan üye" }
    ];

    activities.forEach((activity, index) => {
        const y = 560 + index * 160;
        const x = 125;
        const w = 1350;
        const h = 130;

        ctx.fillStyle = "rgba(255, 255, 255, 0.03)";
        roundRect(ctx, x, y, w, h, 20);
        ctx.fill();

        // Sol Şerit
        ctx.fillStyle = activity.color;
        roundRect(ctx, x, y, 10, h, 20);
        ctx.fill();

        ctx.font = "bold 44px Arial";
        ctx.fillText(activity.icon, x + 50, y + 80);

        ctx.font = "bold 30px Arial";
        ctx.fillStyle = "#ffffff";
        ctx.fillText(activity.label, x + 120, y + 60);

        ctx.font = "22px Arial";
        ctx.fillStyle = activity.color;
        ctx.fillText(activity.value, x + 120, y + 100);

        ctx.textAlign = "right";
        ctx.font = "italic 18px Arial";
        ctx.fillStyle = "#64748b";
        ctx.fillText(activity.time, x + w - 40, y + 75);
        ctx.textAlign = "left";
    });

    // Footer Bilgisi
    const footerY = canvas.height - 40;
    ctx.textAlign = "center";
    ctx.font = "bold 20px Arial";
    ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
    ctx.fillText(`Sunucu Tagı: ${ayarlar.tag || "N/A"} • Aktif Üye Sayısı: ${guild.memberCount}`, canvas.width / 2, footerY);

    return new AttachmentBuilder(canvas.toBuffer(), { name: "tag-stats.png" });
}

async function generateCharts(guild, senk) {
    const canvas = createCanvas(1600, 1000);
    const ctx = canvas.getContext("2d");

    // Arka plan
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawGlow(ctx, 800, 400, 600, "#1e293b");

    // Başlık
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 56px Arial";
    ctx.textAlign = "center";
    ctx.fillText("📊 SUNUCU AKTİVİTE ANALİZİ", canvas.width / 2, 90);

    const charts = senk.Caches.Charts || [];

    if (charts.length === 0) {
        ctx.font = "32px Arial";
        ctx.fillStyle = "#64748b";
        ctx.fillText("Henüz grafik verisi toplanmamış.", canvas.width / 2, canvas.height / 2);
        return new AttachmentBuilder(canvas.toBuffer(), { name: "charts.png" });
    }

    const recentCharts = charts.slice(-15); // Son 15 gün daha temiz durur

    const chartX = 120;
    const chartY = 180;
    const chartWidth = 1360;
    const chartHeight = 600;

    // Grid ve Eksenler
    ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 10; i++) {
        const y = chartY + (chartHeight / 10) * i;
        ctx.beginPath();
        ctx.moveTo(chartX, y);
        ctx.lineTo(chartX + chartWidth, y);
        ctx.stroke();
    }

    const datasetConfig = [
        { key: "üyeler", color: "#3b82f6", label: "Toplam Üye", glow: "#3b82f630" },
        { key: "aktifler", color: "#10b981", label: "Aktifler", glow: "#10b98130" },
        { key: "sesler", color: "#f59e0b", label: "Seste", glow: "#f59e0b30" }
    ];

    const maxValue = Math.max(...recentCharts.map(c => Math.max(c.üyeler || 10, c.aktifler || 5, c.sesler || 2))) * 1.2;
    const pointSpacing = chartWidth / (recentCharts.length - 1);

    datasetConfig.forEach(ds => {
        // 1. Gölge/Alan (Area Effect)
        ctx.beginPath();
        ctx.moveTo(chartX, chartY + chartHeight);

        recentCharts.forEach((c, i) => {
            const x = chartX + i * pointSpacing;
            const val = c[ds.key] || 0;
            const y = chartY + chartHeight - (val / maxValue) * chartHeight;
            ctx.lineTo(x, y);
        });

        ctx.lineTo(chartX + chartWidth, chartY + chartHeight);
        ctx.closePath();
        ctx.fillStyle = ds.glow;
        ctx.fill();

        // 2. Çizgi
        ctx.beginPath();
        recentCharts.forEach((c, i) => {
            const x = chartX + i * pointSpacing;
            const val = c[ds.key] || 0;
            const y = chartY + chartHeight - (val / maxValue) * chartHeight;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = ds.color;
        ctx.lineWidth = 4;
        ctx.shadowColor = ds.color;
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.shadowBlur = 0;

        // 3. Noktalar
        recentCharts.forEach((c, i) => {
            const x = chartX + i * pointSpacing;
            const val = c[ds.key] || 0;
            const y = chartY + chartHeight - (val / maxValue) * chartHeight;
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.arc(x, y, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = ds.color;
            ctx.stroke();
        });
    });

    // Lejant ve Tarih Bilgisi
    const legendY = chartY + chartHeight + 80;
    datasetConfig.forEach((ds, i) => {
        const x = chartX + i * 350;
        ctx.fillStyle = ds.color;
        roundRect(ctx, x, legendY, 30, 30, 8);
        ctx.fill();
        ctx.textAlign = "left";
        ctx.font = "bold 24px Arial";
        ctx.fillStyle = "#ffffff";
        ctx.fillText(ds.label, x + 45, legendY + 24);
    });

    ctx.textAlign = "right";
    ctx.font = "18px Arial";
    ctx.fillStyle = "#64748b";
    ctx.fillText(`${recentCharts.length} Günlük Veri Akışı`, chartX + chartWidth, legendY + 24);

    return new AttachmentBuilder(canvas.toBuffer(), { name: "charts.png" });
}

async function generateServerInfo(guild) {
    const canvas = createCanvas(1600, 1100);
    const ctx = canvas.getContext("2d");

    // Arka plan - Slate Gradient
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, "#0f172a");
    gradient.addColorStop(0.5, "#1e293b");
    gradient.addColorStop(1, "#0f172a");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawGlow(ctx, 1300, 200, 400, "#3b82f610");

    // Başlık Bölümü (Header)
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 56px Arial";
    ctx.textAlign = "center";
    ctx.fillText("🌐 SUNUCU BİLGİ PANELİ", canvas.width / 2, 90);

    ctx.font = "bold 28px Arial";
    ctx.fillStyle = "#3b82f6";
    ctx.fillText(guild.name.toUpperCase(), canvas.width / 2, 135);

    const owner = await guild.fetchOwner();
    const infoData = [
        { label: "Sunucu Kimliği", value: guild.id, icon: "🆔", color: "#60a5fa" },
        { label: "Sunucu Sahibi", value: owner.user.username, icon: "👑", color: "#fbbf24" },
        { label: "Kuruluş Tarihi", value: new Date(guild.createdTimestamp).toLocaleDateString("tr-TR"), icon: "📅", color: "#34d399" },
        { label: "Boost Seviyesi", value: `Seviye ${guild.premiumTier}`, icon: "⚡", color: "#f472b6" },
        { label: "Toplam Boost", value: `${guild.premiumSubscriptionCount || 0} Takviye`, icon: "💎", color: "#f472b6" },
        { label: "Güvenlik Seviyesi", value: guild.verificationLevel, icon: "�", color: "#f87171" },
        { label: "Rol Sayısı", value: guild.roles.cache.size, icon: "🎭", color: "#a78bfa" },
        { label: "Kanal Sayısı", value: guild.channels.cache.size, icon: "📺", color: "#38bdf8" },
        { label: "Emoji Sayısı", value: guild.emojis.cache.size, icon: "😀", color: "#fbbf24" },
        { label: "Sticker Sayısı", value: guild.stickers.cache.size, icon: "🎨", color: "#fb923c" },
        { label: "Özel URL", value: guild.vanityURLCode || "Bulunmuyor", icon: "🔗", color: "#2dd4bf" },
        { label: "Üye Sayısı", value: guild.memberCount, icon: "👥", color: "#60a5fa" }
    ];

    const cardWidth = 340;
    const cardHeight = 160;
    const startX = 110;
    const startY = 220;
    const hSpacing = 40;
    const vSpacing = 40;

    infoData.forEach((item, index) => {
        const row = Math.floor(index / 4);
        const col = index % 4;
        const x = startX + col * (cardWidth + hSpacing);
        const y = startY + row * (cardHeight + vSpacing);

        // Kart Glassmorphism
        ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
        roundRect(ctx, x, y, cardWidth, cardHeight, 20);
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
        ctx.lineWidth = 1;
        ctx.stroke();

        // İkon Arkaplan
        ctx.fillStyle = item.color + "15";
        ctx.beginPath();
        ctx.arc(x + 50, y + 50, 35, 0, Math.PI * 2);
        ctx.fill();

        // İkon
        ctx.textAlign = "center";
        ctx.font = "36px Arial";
        ctx.fillText(item.icon, x + 50, y + 62);

        // Başlık
        ctx.textAlign = "left";
        ctx.font = "bold 18px Arial";
        ctx.fillStyle = "#94a3b8";
        ctx.fillText(item.label, x + 105, y + 45);

        // Değer
        ctx.font = "bold 24px Arial";
        ctx.fillStyle = "#ffffff";
        const val = String(item.value);
        ctx.fillText(val.length > 15 ? val.substring(0, 15) + "..." : val, x + 105, y + 80);

        // Alt Dekorasyon
        ctx.fillStyle = item.color;
        roundRect(ctx, x + 30, y + 130, cardWidth - 60, 4, 10);
        ctx.fill();
    });

    // Alt Bilgi
    const footerY = canvas.height - 50;
    ctx.textAlign = "center";
    ctx.font = "16px Arial";
    ctx.fillStyle = "#475569";
    ctx.fillText(`${guild.name} • Sunucu Kimlik Kartı • ${new Date().toLocaleString("tr-TR")}`, canvas.width / 2, footerY);

    return new AttachmentBuilder(canvas.toBuffer(), { name: "server-info.png" });
}

// Yardımcı fonksiyonlar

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

function adjustColor(color, amount) {
    const clamp = (num) => Math.min(255, Math.max(0, num));
    const num = parseInt(color.replace("#", ""), 16);
    const r = clamp((num >> 16) + amount);
    const g = clamp(((num >> 8) & 0x00FF) + amount);
    const b = clamp((num & 0x0000FF) + amount);
    return "#" + ((r << 16) | (g << 8) | b).toString(16).padStart(6, "0");
}

function drawGlow(ctx, x, y, radius, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
}
