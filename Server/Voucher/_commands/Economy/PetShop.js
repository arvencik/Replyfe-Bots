const {
    Client, Message,
    ButtonBuilder, ButtonStyle, ActionRowBuilder,
    AttachmentBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
    MessageFlags, ContainerBuilder, SectionBuilder,
    TextDisplayBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize,
} = require("discord.js");
const Canvas = require('canvas');
const { join } = require('path');
const Marriage = require('../../../../Global/Databases/Schemas/Others/Marriage');
const Pet = require('../../../../Global/Databases/Schemas/Others/Pet');
const { genEmbed } = require("../../../../Global/Init/Embed");
const sendLog = require('../../../../Global/Functions/Logger.Helper');
const { PET_CONFIG } = require('../../../../Global/Functions/PetCard');

Canvas.registerFont(join(__dirname, '../../Assets/fonts/theboldfont.ttf'), { family: 'Bold' });
Canvas.registerFont(join(__dirname, '../../Assets/fonts/LuckiestGuy-Regular.ttf'), { family: 'luckiest guy' });

/* ─── Shop catalogue ──────────────────────────────────────── */
const PETS = [
    { id: 'cat', name: 'Kedi', type: 'cat', coin: 50000, desc: 'Bağımsız ve sevimli', emojiName: null },
    { id: 'dog', name: 'Köpek', type: 'dog', coin: 75000, desc: 'Sadık ve enerjik', emojiName: null },
    { id: 'rabbit', name: 'Tavşan', type: 'rabbit', coin: 40000, desc: 'Yumuşak ve meraklı', emojiName: null },
    { id: 'hamster', name: 'Hamster', type: 'hamster', coin: 30000, desc: 'Küçük ve şirin', emojiName: null },
    { id: 'parrot', name: 'Papağan', type: 'parrot', coin: 60000, desc: 'Renkli ve konuşkan', emojiName: null },
    { id: 'turtle', name: 'Kaplumbağa', type: 'turtle', coin: 35000, desc: 'Sakin ve uzun ömürlü', emojiName: null },
];

const FOODS = [
    { id: 'basic', name: 'Temel Mama', key: 'basic', coin: 1000, desc: 'Açlığı +25 doldurur • +5 EXP', emojiName: 'kekcookie' },
    { id: 'premium', name: 'Premium Mama', key: 'premium', coin: 3500, desc: 'Açlığı +50 doldurur • +10 EXP', emojiName: 'sariYildiz' },
    { id: 'candy', name: 'Şeker', key: 'candy', coin: 800, desc: 'Mutluluğu +20 artırır • +8 EXP', emojiName: 'a_coins' },
    { id: 'toy', name: 'Oyuncak', key: 'toy', coin: 2500, desc: 'Mutluluğu +35 artırır • +15 EXP', emojiName: 'icon' },
    { id: 'medicine', name: 'İlaç', key: 'medicine', coin: 5000, desc: 'Sağlığı +50 geri kazandırır • +3 EXP', emojiName: 'tamamlandi' },
];

/* ─── Canvas header ────────────────────────────────────────── */
async function buildHeaderCanvas(guild) {
    const canvas = Canvas.createCanvas(1080, 300);
    const ctx = canvas.getContext('2d');

    // Rounded clip
    ctx.beginPath();
    ctx.moveTo(30, 0); ctx.lineTo(1050, 0);
    ctx.quadraticCurveTo(1080, 0, 1080, 30);
    ctx.lineTo(1080, 270); ctx.quadraticCurveTo(1080, 300, 1050, 300);
    ctx.lineTo(30, 300); ctx.quadraticCurveTo(0, 300, 0, 270);
    ctx.lineTo(0, 30); ctx.quadraticCurveTo(0, 0, 30, 0);
    ctx.closePath(); ctx.clip();

    // Background gradient
    const bg = ctx.createLinearGradient(0, 0, 1080, 300);
    bg.addColorStop(0, '#0a1628'); bg.addColorStop(1, '#1a0a2e');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 1080, 300);

    // Guild banner if available
    try {
        const bannerURL = guild?.bannerURL({ size: 4096, format: 'png', forceStatic: true });
        if (bannerURL) {
            const bImg = await Canvas.loadImage(bannerURL.replace(/\.webp(\?|$)/i, '.png$1'));
            ctx.globalAlpha = 0.35; ctx.drawImage(bImg, 0, 0, 1080, 300); ctx.globalAlpha = 1;
        }
    } catch (_) { }

    // Dark overlay
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(50, 30, 980, 250);

    // Title
    ctx.font = '130px Bold'; ctx.lineWidth = 8;
    ctx.strokeStyle = '#000'; ctx.strokeText('PET SHOP', 110, canvas.height - 95);
    ctx.fillStyle = '#10b981'; ctx.fillText('PET SHOP', 110, canvas.height - 95);

    // Subtitle
    ctx.font = '42px "luckiest guy"'; ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillText('Evcil Hayvanlar & Malzeme', 115, canvas.height - 48);

    return new AttachmentBuilder(canvas.toBuffer(), { name: 'petshop.png' });
}

module.exports = {
    Isim: "petshop",
    Komut: ["petshop", "petmarket", "evcilmarket", "petmağaza"],
    Kullanim: "petshop",
    Aciklama: "Evcil hayvan ve malzeme satın alınan Pet Shop.",
    Kategori: "eco",
    Extend: true,

    onLoad: function (client) { },

    /**
    * @param {Client} client
    * @param {Message} message
    * @param {Array<String>} args
    */
    onRequest: async function (client, message, args) {
        const guild = client.guilds.cache.get(sistem.SERVER.ID) || message.guild;

        // Marriage check
        const marriage = await Marriage.findOne({
            $or: [{ userID: message.author.id }, { partnerID: message.author.id }],
            guildID: message.guild.id
        });
        if (!marriage) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Pet Shop'u kullanmak için **evli olmanız** gerekiyor!` })
                .then(x => setTimeout(() => x.delete(), 6000));
        }

        const partnerId = marriage.userID === message.author.id ? marriage.partnerID : marriage.userID;

        // Helper: guild emoji string (custom emoji mention or plain name fallback)
        const guildEmoji = (name) => {
            if (!name) return '';
            const e = message.guild.emojiGöster(name);
            if (!e) return '';
            return typeof e === 'string' ? e : e.toString();
        };

        const foodDisplayName = (f) => {
            const em = guildEmoji(f.emojiName);
            return em ? `${em} ${f.name}` : f.name;
        };

        // Balance
        let coins = await client.Economy.viewBalance(message.member.id, 1);
        let gold = await client.Economy.viewBalance(message.member.id, 0);

        const attachment = await buildHeaderCanvas(guild);

        /* ─── Component helpers ─────────────────────────────── */
        const buildV2 = (title, desc, rows = []) => {
            const section = new SectionBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${title}\n\n${desc}`))
                .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: guild.iconURL({ size: 512 }) || message.author.displayAvatarURL({ size: 512 }) } }));
            const container = new ContainerBuilder().addSectionComponents(section);
            if (rows.length > 0) {
                container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
                for (const r of rows) container.addActionRowComponents(r);
            }
            return { components: [container], flags: MessageFlags.IsComponentsV2 };
        };

        const catMenu = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('ps_cat')
                .setPlaceholder('Kategori seçin…')
                .addOptions([
                    new StringSelectMenuOptionBuilder().setLabel('🐾 Evcil Hayvanlar').setValue('pets').setDescription('Sevimli dostunuzu buradan sahiplenin'),
                    new StringSelectMenuOptionBuilder().setLabel('🛒 Yiyecek & Oyuncak').setValue('food').setDescription('Hayvanınızın bakımı için malzemeler'),
                ])
        );

        const backRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ps_back').setLabel('Geri').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ps_close').setLabel('Kapat').setStyle(ButtonStyle.Danger),
        );

        const buyRow = (enabled) => new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ps_buy').setLabel('Satın Al').setStyle(ButtonStyle.Success).setDisabled(!enabled),
            new ButtonBuilder().setCustomId('ps_back').setLabel('Kategoriye Dön').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ps_close').setLabel('Kapat').setStyle(ButtonStyle.Danger),
        );

        const adoptRow = (enabled) => new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ps_adopt').setLabel('Sahiplen').setStyle(ButtonStyle.Success).setDisabled(!enabled),
            new ButtonBuilder().setCustomId('ps_back').setLabel('Kategoriye Dön').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ps_close').setLabel('Kapat').setStyle(ButtonStyle.Danger),
        );

        const petMenu = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('ps_pet_select')
                .setPlaceholder('Hayvan seçin…')
                .addOptions(PETS.map(p => new StringSelectMenuOptionBuilder()
                    .setLabel(p.name)
                    .setValue(p.id)
                    .setDescription(`${global.formatNumberComma(p.coin)} ${ayarlar.serverName} Parası • ${p.desc}`)
                ))
        );

        const foodMenu = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('ps_food_select')
                .setPlaceholder('Malzeme seçin…')
                .addOptions(FOODS.map(f => {
                    const opt = new StringSelectMenuOptionBuilder()
                        .setLabel(f.name)
                        .setValue(f.id)
                        .setDescription(`${global.formatNumberComma(f.coin)} ${ayarlar.serverName} Parası • ${f.desc}`);
                    if (f.emojiName) {
                        const emojiObj = message.guild.emojiGöster(f.emojiName);
                        if (emojiObj && typeof emojiObj !== 'string' && emojiObj.id) {
                            opt.setEmoji({ id: emojiObj.id });
                        }
                    }
                    return opt;
                }))
        );

        /* ─── Header text ──────────────────────────────────── */
        const headerText = [
            `🐾 **Pet Shop'a Hoşgeldiniz!**`,
            ``,
            `**Bakiye:** ${global.formatNumberComma(coins)} ${ayarlar.serverName} Parası • ${gold} Altın`,
            `Evcil hayvan sahiplenmek veya bakım malzemesi almak için kategori seçin.`,
        ].join('\n');

        let selectedCat = null;
        let selectedItem = null; // { type: 'pet'|'food', data: {...} }
        let waitingForPartner = false;
        let pendingAdopt = null; // { chosen, petName }
        let partnerTimeout = null;

        const msg = await message.channel.send({
            ...buildV2('Pet Shop', headerText, [catMenu]),
            files: [attachment],
        });

        const filter = (i) => {
            if (waitingForPartner) {
                if (i.user.id === partnerId) return ['ps_partner_yes', 'ps_partner_no'].includes(i.customId);
                return i.user.id === message.author.id;
            }
            return i.user.id === message.author.id;
        };
        const collector = msg.createMessageComponentCollector({ filter, time: 120000 });

        collector.on('end', () => msg.delete().catch(() => { }));

        collector.on('collect', async (i) => {
            try {
                /* ── Category select ── */
                if (i.isStringSelectMenu() && i.customId === 'ps_cat') {
                    await i.deferUpdate();
                    selectedCat = i.values[0];
                    selectedItem = null;
                    if (selectedCat === 'pets') {
                        await msg.edit(buildV2('Pet Shop — Evcil Hayvanlar', '🐾 Sahiplenmek istediğiniz hayvanı seçin.', [petMenu, backRow]));
                    } else {
                        await msg.edit(buildV2('Pet Shop — Yiyecek & Oyuncak', '🛒 Satın almak istediğiniz malzemeyi seçin.', [foodMenu, backRow]));
                    }
                    return;
                }

                /* ── Pet item select ── */
                if (i.isStringSelectMenu() && i.customId === 'ps_pet_select') {
                    await i.deferUpdate();
                    const chosen = PETS.find(p => p.id === i.values[0]);
                    if (!chosen) return;
                    selectedItem = { type: 'pet', data: chosen };

                    // Check if couple already has a pet
                    const existingPet = await Pet.findOne({
                        $or: [{ ownerID: message.author.id }, { partnerID: message.author.id }],
                        guildID: message.guild.id,
                    });

                    const hasMoney = coins >= chosen.coin;
                    let detail = [
                        `**Hayvan:** ${chosen.name}`,
                        `**Açıklama:** ${chosen.desc}`,
                        `**Fiyat:** ${global.formatNumberComma(chosen.coin)} ${ayarlar.serverName} Parası`,
                        ``,
                        existingPet
                            ? `${guildEmoji('wortex_Iptal')} Zaten bir evcil hayvanınız var! Önce \`.evcil bırak\` ile bırakmanız gerekir.`
                            : !hasMoney
                                ? `${guildEmoji('wortex_Iptal')} Yetersiz ${ayarlar.serverName} Parası.`
                                : `${guildEmoji('wortex_Onay')} Sahiplenmek için butona basın. Eşinizin onayı istenecek.`,
                    ].join('\n');

                    await msg.edit(buildV2('Pet Shop — Hayvan Detay', detail, [adoptRow(!existingPet && hasMoney)]));
                    return;
                }

                /* ── Food item select ── */
                if (i.isStringSelectMenu() && i.customId === 'ps_food_select') {
                    await i.deferUpdate();
                    const chosen = FOODS.find(f => f.id === i.values[0]);
                    if (!chosen) return;
                    selectedItem = { type: 'food', data: chosen };
                    coins = await client.Economy.viewBalance(message.member.id, 1);
                    const hasMoney = coins >= chosen.coin;
                    const hasPet = !!(await Pet.findOne({
                        $or: [{ ownerID: message.author.id }, { partnerID: message.author.id }],
                        guildID: message.guild.id,
                    }));

                    const detail = [
                        `**Malzeme:** ${foodDisplayName(chosen)}`,
                        `**Etki:** ${chosen.desc}`,
                        `**Fiyat:** ${global.formatNumberComma(chosen.coin)} ${ayarlar.serverName} Parası`,
                        ``,
                        !hasPet
                            ? `${guildEmoji('wortex_Iptal')} Evcil hayvanınız yok! Önce bir hayvan sahiplenmelisiniz.`
                            : !hasMoney
                                ? `${guildEmoji('wortex_Iptal')} Yetersiz ${ayarlar.serverName} Parası.`
                                : `${guildEmoji('wortex_Onay')} Satın almak için butona basın.`,
                    ].join('\n');

                    await msg.edit(buildV2('Pet Shop — Malzeme Detay', detail, [buyRow(hasPet && hasMoney)]));
                    return;
                }

                /* ── Adopt (pet) ── */
                if (i.isButton() && i.customId === 'ps_adopt') {
                    await i.deferUpdate();
                    if (!selectedItem || selectedItem.type !== 'pet') return;

                    const chosen = selectedItem.data;
                    coins = await client.Economy.viewBalance(message.member.id, 1);
                    if (coins < chosen.coin) {
                        await i.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Yetersiz bakiye!`, flags: MessageFlags.Ephemeral }).catch(() => { });
                        return;
                    }

                    const existingPet = await Pet.findOne({
                        $or: [{ ownerID: message.author.id }, { partnerID: message.author.id }],
                        guildID: message.guild.id,
                    });
                    if (existingPet) {
                        await i.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Zaten bir evcil hayvanınız var!`, flags: MessageFlags.Ephemeral }).catch(() => { });
                        return;
                    }

                    // Default name – owner can rename with .evcil isim <ad>
                    const cfg = PET_CONFIG[chosen.type] || {};
                    const petName = `${message.member.displayName}'ın ${cfg.label || chosen.type}`;

                    // Show partner confirmation – state machine handles response
                    const partnerMember = message.guild.members.cache.get(partnerId);
                    const confirmRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId('ps_partner_yes').setLabel('Onayla ✅').setStyle(ButtonStyle.Success),
                        new ButtonBuilder().setCustomId('ps_partner_no').setLabel('Reddet ❌').setStyle(ButtonStyle.Danger),
                    );

                    pendingAdopt = { chosen, petName };
                    waitingForPartner = true;

                    // Auto-expire after 60s
                    if (partnerTimeout) clearTimeout(partnerTimeout);
                    partnerTimeout = setTimeout(async () => {
                        if (!waitingForPartner) return;
                        waitingForPartner = false;
                        pendingAdopt = null;
                        await msg.edit(buildV2('Pet Shop — İptal', '' + (appEmoji("saat") || "⏰") + ' Süre doldu, işlem iptal edildi.', [backRow])).catch(() => { });
                    }, 60000);

                    await msg.edit(buildV2('Pet Shop — Partner Onayı', [
                        `${partnerMember ? `<@${partnerId}>` : 'Eşiniz'} onayını bekliyoruz!`,
                        ``,
                        `**${message.member.displayName}** bir **${chosen.name}** sahiplenmek istiyor.`,
                        `Hayvan ismi: **${petName}** *(sonradan \`.evcil isim <ad>\` ile değiştirebilirsin)*`,
                        `Fiyat: **${global.formatNumberComma(chosen.coin)} ${ayarlar.serverName} Parası**`,
                        ``,
                        `60 saniye içinde onaylanmazsa iptal edilecek.`,
                    ].join('\n'), [confirmRow]));
                    return;
                }

                /* ── Partner Yes ── */
                if (i.isButton() && i.customId === 'ps_partner_yes') {
                    await i.deferUpdate();
                    if (!waitingForPartner || !pendingAdopt) return;
                    waitingForPartner = false;
                    if (partnerTimeout) { clearTimeout(partnerTimeout); partnerTimeout = null; }
                    const { chosen, petName } = pendingAdopt;
                    pendingAdopt = null;

                    coins = await client.Economy.viewBalance(message.member.id, 1);
                    if (coins < chosen.coin) {
                        await msg.edit(buildV2('Pet Shop — Hata', `${message.guild.emojiGöster(emojiler.Iptal)} İşlem sırasında bakiye yetersiz kaldı.`, [backRow]));
                        return;
                    }

                    const alreadyHas = await Pet.findOne({
                        $or: [{ ownerID: message.author.id }, { partnerID: message.author.id }],
                        guildID: message.guild.id,
                    });
                    if (alreadyHas) {
                        await msg.edit(buildV2('Pet Shop — Hata', `${message.guild.emojiGöster(emojiler.Iptal)} Zaten bir evcil hayvanınız var!`, [backRow]));
                        return;
                    }

                    await client.Economy.updateBalance(message.member.id, chosen.coin, 'remove', 1);
                    await Pet.create({
                        ownerID: message.author.id,
                        partnerID: partnerId,
                        guildID: message.guild.id,
                        name: petName,
                        type: chosen.type,
                    });

                    sendLog({ guildID: message.guild.id, channelName: 'magaza-log', content: `:paw_prints: ${message.member} **${petName}** (${chosen.name}) sahiplendi. (\`${new Date().toLocaleString('tr-TR')}\`)`, type: 'text' }).catch(() => { });

                    await msg.edit(buildV2('Pet Shop — Tebrikler! ' + (appEmoji("KonfetiGif") || "🎉") + '', [
                        `${message.guild.emojiGöster(emojiler.Onay)} **${petName}** artık ailenizin bir parçası!`,
                        ``,
                        `İsmini değiştirmek için \`.evcil isim <yeni isim>\` kullanabilirsin.`,
                        `Malzeme almak için \`.petshop\` komutuna geri dön.`,
                    ].join('\n'), [backRow]));
                    return;
                }

                /* ── Partner No ── */
                if (i.isButton() && i.customId === 'ps_partner_no') {
                    await i.deferUpdate();
                    if (!waitingForPartner) return;
                    waitingForPartner = false;
                    if (partnerTimeout) { clearTimeout(partnerTimeout); partnerTimeout = null; }
                    pendingAdopt = null;
                    await msg.edit(buildV2('Pet Shop — Reddedildi', `${message.guild.emojiGöster(emojiler.Iptal)} Eşiniz teklifi reddetti.`, [backRow]));
                    return;
                }

                /* ── Buy (food/item) ── */
                if (i.isButton() && i.customId === 'ps_buy') {
                    await i.deferUpdate();
                    if (!selectedItem || selectedItem.type !== 'food') return;

                    const chosen = selectedItem.data;
                    coins = await client.Economy.viewBalance(message.member.id, 1);
                    if (coins < chosen.coin) {
                        await i.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Yetersiz bakiye!`, flags: MessageFlags.Ephemeral }).catch(() => { });
                        return;
                    }

                    const pet = await Pet.findOne({
                        $or: [{ ownerID: message.author.id }, { partnerID: message.author.id }],
                        guildID: message.guild.id,
                    });
                    if (!pet) {
                        await i.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Evcil hayvanınız yok!`, flags: MessageFlags.Ephemeral }).catch(() => { });
                        return;
                    }

                    await client.Economy.updateBalance(message.member.id, chosen.coin, 'remove', 1);
                    await Pet.updateOne({ _id: pet._id }, { $inc: { [`food.${chosen.key}`]: 1 } });

                    sendLog({ guildID: message.guild.id, channelName: 'magaza-log', content: `:shopping_cart: ${message.member} **${chosen.name}** satın aldı. (\`${new Date().toLocaleString('tr-TR')}\`)`, type: 'text' }).catch(() => { });

                    await i.followUp({ content: `${message.guild.emojiGöster(emojiler.Onay)} **${chosen.name}** envanterine eklendi!`, flags: MessageFlags.Ephemeral }).catch(() => { });

                    selectedItem = null;
                    await msg.edit(buildV2('Pet Shop — Yiyecek & Oyuncak', '🛒 Satın almak istediğiniz malzemeyi seçin.', [foodMenu, backRow]));
                    return;
                }

                /* ── Back ── */
                if (i.isButton() && i.customId === 'ps_back') {
                    await i.deferUpdate();
                    waitingForPartner = false;
                    if (partnerTimeout) { clearTimeout(partnerTimeout); partnerTimeout = null; }
                    pendingAdopt = null;
                    selectedCat = null; selectedItem = null;
                    await msg.edit(buildV2('Pet Shop', headerText, [catMenu]));
                    return;
                }

                /* ── Close ── */
                if (i.isButton() && i.customId === 'ps_close') {
                    await i.deferUpdate().catch(() => { });
                    collector.stop('closed');
                    msg.delete().catch(() => { });
                    return;
                }

            } catch (err) {
                console.error('[PETSHOP]', err);
                if (!i.replied && !i.deferred) {
                    i.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bir hata oluştu.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                }
            }
        });
    },
};
