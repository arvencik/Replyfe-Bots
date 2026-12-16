const { createCanvas, loadImage, registerFont } = require('canvas');
const {
    AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
    ModalBuilder, TextInputBuilder, TextInputStyle, EmbedBuilder,
    MessageFlags, ChannelType, ContainerBuilder,
    TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, PermissionFlagsBits
} = require("discord.js");
const path = require('path');
const fs = require('fs');
const Confession = require('../../../../Global/Databases/Schemas/Others/Confessions');

const FONTS_DIR = path.resolve(__dirname, '../../../Voucher/_commands/Economy/_fonts');
registerFont(path.join(FONTS_DIR, 'Outfit-Regular.ttf'), { family: 'Outfit' });
registerFont(path.join(FONTS_DIR, 'Outfit-SemiBold.ttf'), { family: 'Outfit SemiBold' });
registerFont(path.join(FONTS_DIR, 'Outfit-ExtraBold.ttf'), { family: 'Outfit ExtraBold' });
registerFont(path.join(FONTS_DIR, 'Outfit-Black.ttf'), { family: 'Outfit Black' });



async function getConfessionLogChannel(guild) {
    if (!guild) return null;
    return guild.channels.cache.find(channel =>
        channel.name.toLowerCase() === 'itiraf-log' &&
        (channel.type === ChannelType.GuildText || channel.type === 0)
    );
}

async function logConfessionEntry(guild, author, content, imageBuffer, isAnonymous) {
    try {
        const logChannel = await getConfessionLogChannel(guild);
        if (!logChannel) return;

        const logEmbed = new EmbedBuilder()
            .setColor('#2f3136')
            .setAuthor({ name: 'Sistem: Yeni İtiraf', iconURL: author?.displayAvatarURL() })
            .setDescription(`\`\`\`${content}\`\`\``)
            .addFields(
                { name: 'Gönderen', value: author ? `${author.tag} (\`${author.id}\`)` : '`Bilinmiyor`', inline: true },
                { name: 'Tür', value: isAnonymous ? '🔒 Gizli' : '🔓 Açık', inline: true },
                { name: 'Zaman', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true }
            )
            .setTimestamp();

        const imageAttachment = new AttachmentBuilder(imageBuffer, { name: 'itiraf.png' });
        logEmbed.setImage('attachment://itiraf.png');

        await logChannel.send({ embeds: [logEmbed], files: [imageAttachment], allowedMentions: { parse: [] } });
    } catch (error) {
        console.error("İtiraf log mesajı gönderilemedi:", error);
    }
}

async function createConfessionImage(text, guildName, senderLabel, isAnonymous, avatarURL) {
    const W = 820, H = 340;
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext("2d");

    ctx.clearRect(0, 0, W, H);

    // ── Ana kart ──
    const cardX = 12, cardY = 12, cardW = W - 24, cardH = H - 24;
    const cardR = 16;

    // Kart arka plan — derin siyah
    const bg = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
    bg.addColorStop(0, '#0c0c0c');
    bg.addColorStop(1, '#090909');
    ctx.fillStyle = bg;
    roundRect(ctx, cardX, cardY, cardW, cardH, cardR);
    ctx.fill();

    // İnce border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 0.8;
    roundRect(ctx, cardX, cardY, cardW, cardH, cardR);
    ctx.stroke();

    // Klip
    ctx.save();
    roundRect(ctx, cardX, cardY, cardW, cardH, cardR);
    ctx.clip();

    // ── Üst profil bölgesi (koyu arka plan) ──
    const headerH = 78;
    const headerBg = ctx.createLinearGradient(cardX, cardY, cardX, cardY + headerH);
    headerBg.addColorStop(0, 'rgba(255, 255, 255, 0.02)');
    headerBg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = headerBg;
    ctx.fillRect(cardX, cardY, cardW, headerH);

    // Header alt çizgi
    const hLine = ctx.createLinearGradient(cardX + 24, 0, cardX + cardW - 24, 0);
    hLine.addColorStop(0, 'rgba(255, 255, 255, 0)');
    hLine.addColorStop(0.2, 'rgba(255, 255, 255, 0.05)');
    hLine.addColorStop(0.8, 'rgba(255, 255, 255, 0.05)');
    hLine.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = hLine;
    ctx.fillRect(cardX, cardY + headerH, cardW, 0.5);

    // ── Avatar — WP tarzı yuvarlak köşeli kare ──
    const avatarSize = 48;
    const avatarX = cardX + 24;
    const avatarY = cardY + Math.floor((headerH - avatarSize) / 2);
    const avatarR = 14;

    // Avatar border (ince, koyu)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    roundRect(ctx, avatarX - 1.5, avatarY - 1.5, avatarSize + 3, avatarSize + 3, avatarR + 1);
    ctx.fill();

    // Avatar resmi
    if (avatarURL) {
        try {
            const avatar = await loadImage(avatarURL);
            ctx.save();
            roundRect(ctx, avatarX, avatarY, avatarSize, avatarSize, avatarR);
            ctx.clip();
            ctx.drawImage(avatar, avatarX, avatarY, avatarSize, avatarSize);
            ctx.restore();
        } catch {
            drawDefaultAvatar(ctx, avatarX, avatarY, avatarSize, avatarR);
        }
    } else {
        drawDefaultAvatar(ctx, avatarX, avatarY, avatarSize, avatarR);
    }

    // ── Kullanıcı adı ──
    const nameX = avatarX + avatarSize + 14;
    const nameBaseY = avatarY + 8;
    const displayName = isAnonymous ? 'Anonim Kullanıcı' : senderLabel;

    ctx.font = '18px "Outfit ExtraBold"';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#e8e8e8';
    ctx.fillText(displayName, nameX, nameBaseY);

    // İtiraf türü — küçük metin
    const typeText = isAnonymous ? 'Gizli İtiraf' : 'Açık İtiraf';
    ctx.font = '12px "Outfit SemiBold"';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.fillText(typeText, nameX, nameBaseY + 24);

    // ── Sunucu adı (sağ üst) — daire pill badge ──
    const serverText = guildName.length > 22 ? guildName.slice(0, 22) + '..' : guildName;
    ctx.font = '11px "Outfit SemiBold"';
    const serverTW = ctx.measureText(serverText).width;
    const badgePad = 14;
    const badgeW = serverTW + badgePad * 2 + 10;
    const badgeH = 26;
    const badgeX = cardX + cardW - badgeW - 18;
    const badgeY = cardY + Math.floor((headerH - badgeH) / 2);
    const badgeR = badgeH / 2;

    // Badge arka plan
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    roundRect(ctx, badgeX, badgeY, badgeW, badgeH, badgeR);
    ctx.fill();

    // Badge border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 0.6;
    roundRect(ctx, badgeX, badgeY, badgeW, badgeH, badgeR);
    ctx.stroke();

    // Badge dot (accent)
    ctx.beginPath();
    ctx.arc(badgeX + 12, badgeY + badgeH / 2, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#fda900';
    ctx.fill();

    // Badge text
    ctx.font = '11px "Outfit SemiBold"';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(serverText, badgeX + 20, badgeY + badgeH / 2);

    // ── Sol accent bar (ince) ──
    const barTop = cardY + headerH + 16;
    const barBot = cardY + cardH - 48;
    const barGrad = ctx.createLinearGradient(0, barTop, 0, barBot);
    barGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    barGrad.addColorStop(0.15, 'rgba(255, 255, 255, 0.5)');
    barGrad.addColorStop(0.85, 'rgba(255, 255, 255, 0.35)');
    barGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = barGrad;
    roundRect(ctx, cardX + 24, barTop, 2.5, barBot - barTop, 1.5);
    ctx.fill();

    // ── İtiraf metni ──
    const textX = cardX + 40;
    const textY = cardY + headerH + 20;
    const maxTextWidth = cardW - 64;

    ctx.font = '22px "Outfit"';
    ctx.fillStyle = '#d4d4d4';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    const lineHeight = 27;
    const maxLines = 5;

    const words = text.split(' ');
    const lines = [];
    let currentLine = '';
    for (const word of words) {
        // Kelime tek başına satırdan geniş ise karakter karakter kır
        if (ctx.measureText(word).width > maxTextWidth) {
            if (currentLine) { lines.push(currentLine); currentLine = ''; }
            let chunk = '';
            for (const ch of word) {
                if (ctx.measureText(chunk + ch).width > maxTextWidth) {
                    lines.push(chunk);
                    chunk = ch;
                } else {
                    chunk += ch;
                }
            }
            currentLine = chunk;
            continue;
        }
        const testLine = currentLine ? currentLine + ' ' + word : word;
        if (ctx.measureText(testLine).width > maxTextWidth) {
            if (currentLine) lines.push(currentLine);
            currentLine = word;
        } else {
            currentLine = testLine;
        }
    }
    if (currentLine) lines.push(currentLine);

    const displayLines = lines.slice(0, maxLines);
    if (lines.length > maxLines) {
        const last = displayLines[maxLines - 1];
        displayLines[maxLines - 1] = last.length > 3 ? last.slice(0, -3) + '...' : last + '...';
    }

    for (let i = 0; i < displayLines.length; i++) {
        ctx.fillText(displayLines[i], textX, textY + i * lineHeight);
    }

    // ── Footer ──
    const footerY = cardY + cardH - 32;

    // Footer çizgi
    const fLine = ctx.createLinearGradient(cardX + 24, 0, cardX + cardW - 24, 0);
    fLine.addColorStop(0, 'rgba(255, 255, 255, 0)');
    fLine.addColorStop(0.15, 'rgba(255, 255, 255, 0.04)');
    fLine.addColorStop(0.85, 'rgba(255, 255, 255, 0.04)');
    fLine.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = fLine;
    ctx.fillRect(cardX + 24, footerY, cardW - 48, 0.5);

    // Footer sağ — tarih
    const now = new Date();
    const timeStr = now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    ctx.font = '11px "Outfit"';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.textAlign = 'right';
    ctx.fillText(timeStr, cardX + cardW - 24, footerY + 8);

    ctx.restore();

    return canvas.toBuffer('image/png');
}

function drawDefaultAvatar(ctx, x, y, size, r) {
    // Koyu arka plan
    ctx.fillStyle = '#161616';
    roundRect(ctx, x, y, size, size, r);
    ctx.fill();

    const cx = x + size / 2;
    const cy = y + size / 2;

    // Silhouette — kafa
    ctx.fillStyle = '#fda900';
    ctx.beginPath();
    ctx.arc(cx, cy - 6, 10, 0, Math.PI * 2);
    ctx.fill();

    // Silhouette — gövde
    ctx.fillStyle = '#fda900';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 14, 14, 9, 0, Math.PI, 0, true);
    ctx.fill();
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

module.exports = {
    Isim: "itiraf",
    Komut: ["itiraf"],
    Kullanim: "itiraf <#hedef-kanal>",
    Aciklama: "İtiraf paneli oluşturur. Kullanıcılar butonla itiraf gönderir.",
    Kategori: "fun",
    Extend: true,

    onLoad: function (client) {
        client.on('interactionCreate', async (interaction) => {
            try {
                const emojiler = global.emojiler || {};

                // ── "İtiraf Et" butonu → Ephemeral seçim mesajı ──
                if (interaction.isButton() && interaction.customId.startsWith('itiraf_et_')) {
                    const targetChannelId = interaction.customId.split('_')[2];
                    const g = interaction.guild;

                    const row = new ActionRowBuilder().addComponents(
                        new ButtonBuilder()
                            .setCustomId(`itiraf_gizli_${targetChannelId}`)
                            .setLabel('Gizli İtiraf')
                            .setEmoji(g.emojiGöster(emojiler.Iptal)?.id || '🔒')
                            .setStyle(ButtonStyle.Danger),
                        new ButtonBuilder()
                            .setCustomId(`itiraf_acik_${targetChannelId}`)
                            .setLabel('Açık İtiraf')
                            .setEmoji(g.emojiGöster(emojiler.Onay)?.id || '🔓')
                            .setStyle(ButtonStyle.Success)
                    );

                    await interaction.reply({
                        content: `${g.emojiGöster(emojiler.Arrow)} **İtiraf Türü Seçimi**\n\n` +
                            `${g.emojiGöster(emojiler.reply)} Merhaba **${interaction.user.username}**, itirafını göndermeden önce türünü seçmelisin.\n\n` +
                            `${g.emojiGöster(emojiler.AsagiList)} ${g.emojiGöster(emojiler.Iptal)} **Gizli İtiraf**\n` +
                            `${g.emojiGöster(emojiler.reply)} Kimliğin tamamen gizli kalır, kimse senin kim olduğunu göremez.\n\n` +
                            `${g.emojiGöster(emojiler.AsagiList)} ${g.emojiGöster(emojiler.Onay)} **Açık İtiraf**\n` +
                            `${g.emojiGöster(emojiler.reply)} İtirafın isminle birlikte paylaşılır, herkes göndereni görebilir.\n\n` +
                            `-# ${g.emojiGöster(emojiler.info)} Seçim yaptıktan sonra itirafınızı yazabileceğiniz bir pencere açılacaktır.`,
                        components: [row],
                        flags: MessageFlags.Ephemeral,
                        allowedMentions: { parse: [] }
                    });
                }

                // ── Gizli / Açık buton tıklaması → Modal aç ──
                if (interaction.isButton() && (interaction.customId.startsWith('itiraf_gizli_') || interaction.customId.startsWith('itiraf_acik_'))) {
                    const [, type, targetChannelId] = interaction.customId.split('_');
                    const isAnonymous = type === 'gizli';

                    const modal = new ModalBuilder()
                        .setCustomId(`itiraf_modal_${targetChannelId}_${isAnonymous ? 'gizli' : 'acik'}`)
                        .setTitle(isAnonymous ? 'Gizli İtiraf' : 'Açık İtiraf');

                    const input = new TextInputBuilder()
                        .setCustomId('itiraf_text')
                        .setLabel('İtirafınızı yazın:')
                        .setStyle(TextInputStyle.Paragraph)
                        .setPlaceholder('Buraya itirafınızı yazabilirsiniz...')
                        .setRequired(true)
                        .setMaxLength(500);

                    modal.addComponents(new ActionRowBuilder().addComponents(input));
                    await interaction.showModal(modal);
                }

                // ── Like / Dislike butonları ──
                if (interaction.isButton() && (interaction.customId === 'itiraf_like' || interaction.customId === 'itiraf_dislike')) {
                    const msgId = interaction.message.id;
                    const userId = interaction.user.id;
                    const isLike = interaction.customId === 'itiraf_like';

                    let doc = await Confession.findById(msgId);
                    if (!doc) {
                        doc = await Confession.create({ _id: msgId, guildId: interaction.guild.id });
                    }

                    const alreadyLiked = doc.likedBy.includes(userId);
                    const alreadyDisliked = doc.dislikedBy.includes(userId);

                    const update = {};

                    if (isLike) {
                        if (alreadyLiked) {
                            update.$inc = { likes: -1 };
                            update.$pull = { likedBy: userId };
                        } else {
                            update.$inc = { likes: 1 };
                            update.$addToSet = { likedBy: userId };
                            if (alreadyDisliked) {
                                update.$inc.dislikes = -1;
                                update.$pull = { dislikedBy: userId };
                            }
                        }
                    } else {
                        if (alreadyDisliked) {
                            update.$inc = { dislikes: -1 };
                            update.$pull = { dislikedBy: userId };
                        } else {
                            update.$inc = { dislikes: 1 };
                            update.$addToSet = { dislikedBy: userId };
                            if (alreadyLiked) {
                                update.$inc.likes = -1;
                                update.$pull = { likedBy: userId };
                            }
                        }
                    }

                    const updated = await Confession.findByIdAndUpdate(msgId, update, { new: true });

                    const newRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder()
                            .setCustomId('itiraf_like')
                            .setLabel(`${updated.likes}`)
                            .setEmoji(interaction.guild.emojiGöster(emojiler.Onay)?.id || '👍')
                            .setStyle(ButtonStyle.Success),
                        new ButtonBuilder()
                            .setCustomId('itiraf_dislike')
                            .setLabel(`${updated.dislikes}`)
                            .setEmoji(interaction.guild.emojiGöster(emojiler.Iptal)?.id || '👎')
                            .setStyle(ButtonStyle.Danger)
                    );

                    await interaction.update({ components: [newRow] });
                }

                // ── Modal gönderimi → Canvas oluştur ve hedef kanala gönder ──
                if (interaction.isModalSubmit() && interaction.customId.startsWith('itiraf_modal_')) {
                    const parts = interaction.customId.split('_');
                    const targetChannelId = parts[2];
                    const isAnonymous = parts[3] === 'gizli';
                    const confessionText = interaction.fields.getTextInputValue('itiraf_text');

                    const targetChannel = interaction.guild.channels.cache.get(targetChannelId);
                    if (!targetChannel) {
                        return interaction.reply({ content: "Hedef itiraf kanalı bulunamadı.", flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
                    }

                    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

                    const memberName = interaction.member?.displayName || interaction.user.username;
                    const senderLabel = isAnonymous ? 'Anonim Kullanıcı' : memberName;
                    const avatarURL = isAnonymous ? null : interaction.user.displayAvatarURL({ extension: 'png', size: 128 });

                    const confessionImage = await createConfessionImage(confessionText, interaction.guild.name, senderLabel, isAnonymous, avatarURL);
                    await logConfessionEntry(interaction.guild, interaction.user, confessionText, confessionImage, isAnonymous);

                    const voteRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder()
                            .setCustomId('itiraf_like')
                            .setLabel('0')
                            .setEmoji(interaction.guild.emojiGöster(emojiler.Onay)?.id || '👍')
                            .setStyle(ButtonStyle.Success),
                        new ButtonBuilder()
                            .setCustomId('itiraf_dislike')
                            .setLabel('0')
                            .setEmoji(interaction.guild.emojiGöster(emojiler.Iptal)?.id || '👎')
                            .setStyle(ButtonStyle.Danger)
                    );

                    const sentMsg = await targetChannel.send({
                        files: [new AttachmentBuilder(confessionImage, { name: 'itiraf.png' })],
                        components: [voteRow],
                        allowedMentions: { parse: [] }
                    });

                    await Confession.create({ _id: sentMsg.id, guildId: interaction.guild.id });

                    await interaction.editReply({ content: `${interaction.guild.emojiGöster(emojiler.Onay)} İtirafınız başarıyla gönderildi!`, allowedMentions: { parse: [] } });
                }
            } catch (error) {
                console.error('İtiraf işlenirken hata oluştu:', error);
                const errPayload = { content: "İşlem sırasında bir hata oluştu.", flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } };
                if (interaction.deferred || interaction.replied) {
                    await interaction.editReply(errPayload).catch(() => null);
                } else {
                    await interaction.reply(errPayload).catch(() => null);
                }
            }
        });
    },

    onRequest: async function (client, message, args) {
        const emojiler = global.emojiler || global._emojis || {};
        const prefix = message.guild.emojiGöster(emojiler.Iptal) || "";
        
        // Komutları sadece sunucu yöneticileri kullanabilsin.
        if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply(`Bu komutu kullanabilmek için yönetici yetkisine sahip olmanız gerekiyor. ${prefix}`);
        }

        const targetChannel = message.mentions.channels.first();
        if (!targetChannel) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal) || "❌"} Kullanım: \`itiraf #hedef-kanal\``, allowedMentions: { parse: [] } });
        }

        try {
            const g = message.guild;

            const panelContainer = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `## ${g.emojiGöster(emojiler.Arrow)} İtiraf Paneli`
                    )
                )
                .addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                )
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${g.emojiGöster(emojiler.AsagiList)} Burada kimliğini gizleyerek ya da açık şekilde itiraflarını paylaşabilirsin.\n` +
                        `${g.emojiGöster(emojiler.reply)} Aşağıdaki butona tıklayarak itiraf penceresini açabilirsin.\n\n` +
                        `${g.emojiGöster(emojiler.AsagiList)} **Nasıl Çalışır?**\n` +
                        `${g.emojiGöster(emojiler.reply)} ${g.emojiGöster(emojiler.SagArrow)} Butona tıkla ve itiraf türünü seç\n` +
                        `${g.emojiGöster(emojiler.reply)} ${g.emojiGöster(emojiler.mesaj)} Açılan pencereye itirafını yaz\n` +
                        `${g.emojiGöster(emojiler.reply)} ${g.emojiGöster(emojiler.mesaj)} İtirafın otomatik olarak gönderilecektir\n\n` +
                        `${g.emojiGöster(emojiler.AsagiList)} **İtiraf Türleri**\n` +
                        `${g.emojiGöster(emojiler.reply)} ${g.emojiGöster(emojiler.Iptal)} **Gizli** — Kimliğin tamamen anonim kalır\n` +
                        `${g.emojiGöster(emojiler.reply)} ${g.emojiGöster(emojiler.Onay)} **Açık** — İsminle birlikte paylaşılır`
                    )
                )
                .addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                )
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `-# ${g.emojiGöster(emojiler.info)} İtiraflar <#${targetChannel.id}> kanalına gönderilecektir.`
                    )
                )
                .addActionRowComponents(
                    new ActionRowBuilder().addComponents(
                        new ButtonBuilder()
                            .setCustomId(`itiraf_et_${targetChannel.id}`)
                            .setLabel('İtiraf Et')
                            .setEmoji(g.emojiGöster(emojiler.SagArrow)?.id || '📝')
                            .setStyle(ButtonStyle.Danger)
                    )
                );

            await message.channel.send({
                components: [panelContainer],
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
                allowedMentions: { parse: [] }
            });

            await message.delete().catch(() => null);
        } catch (error) {
            console.error(`İtiraf panel hatası: ${error}`);
            message.reply({ content: "İtiraf paneli oluşturulurken bir hata oluştu.", allowedMentions: { parse: [] } });
        }
    }
};
