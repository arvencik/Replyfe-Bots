const { Client, Message, ActionRowBuilder, StringSelectMenuBuilder, PermissionFlagsBits, MessageFlags, ContainerBuilder, SectionBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, ThumbnailBuilder } = require("discord.js");
const Stats = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const tm = require('../../../../Global/Plugins/Stats/Time.Manager');
const Guild = require('../../../../Global/Databases/Schemas/Client.Guilds.Times');

const PERIODS = {
    '7':   { label: '7 Günlük',    days: 7,   emoji: '📅' },
    '14':  { label: '14 Günlük',   days: 14,  emoji: '📅' },
    '30':  { label: '1 Aylık',     days: 30,  emoji: '📆' },
    'all': { label: 'Tüm Zamanlar', days: null, emoji: '🗓️' },
};

async function getCurrentDay(guildId) {
    const doc = await Guild.findOne({ guildId }).lean().catch(() => null);
    return doc?.Day || 1;
}

async function calcStats(stats, user, periodKey, currentDay) {
    const period = PERIODS[periodKey];

    if (!period || period.days === null) {
        // Tüm zamanlar
        const voiceMs = stats.lifeTotalVoiceStats || stats.totalVoiceStats || 0;
        const msgCount = stats.lifeTotalChatStats || stats.totalChatStats || 0;
        const records = user?.Records;
        const regCount = Array.isArray(records) ? records.length : (records ? Object.keys(records).length : 0);
        const staffs = user?.Staffs;
        const alimCount = Array.isArray(staffs) ? staffs.length : (staffs ? Object.keys(staffs).length : 0);
        return { voiceHours: Math.floor(voiceMs / 3600000), msgCount, regCount, alimCount };
    }

    const days = period.days;
    const startDay = currentDay - days + 1;
    const sinceTs = Date.now() - days * 24 * 60 * 60 * 1000;

    // Ses: allVoice[dayNum][channelId] = ms
    let totalVoiceMs = 0;
    const allVoice = stats.allVoice || {};
    for (let d = Math.max(1, startDay); d <= currentDay; d++) {
        const dayData = allVoice[String(d)] || allVoice[d] || {};
        totalVoiceMs += Object.values(dayData).reduce((a, b) => a + (Number(b) || 0), 0);
    }

    // Mesaj: allMessage[dayNum][channelId] = count
    let totalMsg = 0;
    const allMessage = stats.allMessage || {};
    for (let d = Math.max(1, startDay); d <= currentDay; d++) {
        const dayData = allMessage[String(d)] || allMessage[d] || {};
        totalMsg += Object.values(dayData).reduce((a, b) => a + (Number(b) || 0), 0);
    }

    // Kayıt: Records[].Date timestamp
    const records = user?.Records;
    const allRecords = Array.isArray(records) ? records : (records ? Object.values(records) : []);
    const regCount = allRecords.filter(r => r?.Date && r.Date >= sinceTs).length;

    // Alım: tarih bilgisi yok → toplam
    const staffs = user?.Staffs;
    const alimCount = Array.isArray(staffs) ? staffs.length : (staffs ? Object.keys(staffs).length : 0);

    return {
        voiceHours: Math.floor(totalVoiceMs / 3600000),
        msgCount: totalMsg,
        regCount,
        alimCount
    };
}

module.exports = {
    Isim: "roller",
    Komut: ["rolbilgileri", "staff-roles", "roller", "rolbilgi"],
    Kullanim: "roller",
    Aciklama: "Sunucudaki liderlik, denetleyici ve sorumlu rollerinin detaylı bilgilerini listeler.",
    Kategori: "kurucu",
    Extend: true,

    onRequest: async function (client, message, args) {
        if (!roller.kurucuRolleri.some(r => message.member.roles.cache.has(r)) &&
            !message.member.permissions.has(PermissionFlagsBits.Administrator) &&
            !roller.üstYönetimRolleri.some(r => message.member.roles.cache.has(r))) {
            return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } })
                .then(s => setTimeout(() => s.delete().catch(() => {}), 5000));
        }

        const guild = message.guild;
        await guild.members.fetch();

        const roles = guild.roles.cache;

        const sorumluRolleri   = roles.filter(r => r.name.toLowerCase().includes('sorumlu')).sort((a, b) => b.position - a.position);
        const liderRolleri     = roles.filter(r => r.name.toLowerCase().includes('lider') && !r.name.toLowerCase().includes('sorumlu')).sort((a, b) => b.position - a.position);
        const denetleyiciRolleri = roles.filter(r =>
            (r.name.toLowerCase().includes('denetleyici') || r.name.toLowerCase().includes('denetim')) &&
            !r.name.toLowerCase().includes('sorumlu') &&
            !r.name.toLowerCase().includes('lider')
        ).sort((a, b) => b.position - a.position);

        const getMemberCount = (list) => list.reduce((acc, r) => acc + r.members.size, 0);
        const liderCount      = getMemberCount(liderRolleri);
        const denetleyiciCount = getMemberCount(denetleyiciRolleri);
        const sorumluCount    = getMemberCount(sorumluRolleri);

        const uyex2 = guild.emojiGöster(emojiler.uye) || '👥';
        const sagok = guild.emojiGöster(emojiler.SagArrow) || '➡';
        const nokta = guild.emojiGöster(emojiler.miniicon) || '•';
        const revu  = guild.emojiGöster(emojiler.info) || '📋';

        // Seçilen dönem (message bazlı)
        let secilenPeriod = 'all';

        function buildContainer() {
            const p = PERIODS[secilenPeriod];
            const container = new ContainerBuilder();

            // Header
            const headerSection = new SectionBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                    `## ${uyex2} Rol Bilgileri\n` +
                    `Sunucunun **Liderlik**, **Denetleyici** ve **Sorumlu** rollerinin detaylı bilgileri.\n` +
                    `-# ${p.emoji} Gösterilen dönem: **${p.label}**`
                ));
            headerSection.setThumbnailAccessory(new ThumbnailBuilder().setURL(guild.iconURL({ size: 256 }) || client.user.displayAvatarURL()));
            container.addSectionComponents(headerSection);
            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

            // Dönem seçici
            container.addActionRowComponents(
                new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder()
                        .setCustomId('roller_period')
                        .setPlaceholder(`${p.emoji} ${p.label}`)
                        .addOptions(Object.entries(PERIODS).map(([val, cfg]) => ({
                            label: cfg.label,
                            value: val,
                            emoji: cfg.emoji,
                            default: val === secilenPeriod,
                            description: val === 'all' ? 'Tüm kayıtlı veriler' : `Son ${cfg.days} günün verisi`
                        })))
                )
            );
            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

            // Lider Rolleri
            if (liderRolleri.size > 0) {
                container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
                    `### ${sagok} Lider Rolleri [${liderCount} kişi]\n` +
                    liderRolleri.map(r => `${nokta} **${r.members.size} kişi** — <@&${r.id}>`).join('\n')
                ));
                container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
                container.addActionRowComponents(
                    new ActionRowBuilder().addComponents(
                        new StringSelectMenuBuilder()
                            .setCustomId('roller_detay_lider')
                            .setPlaceholder(`${liderRolleri.size} lider rolünden birini seç...`)
                            .addOptions(liderRolleri.map(r => ({
                                label: r.name,
                                description: `${r.members.size} üye`,
                                value: r.id,
                                emoji: { id: guild.emojiGöster(emojiler.info)?.id }
                            })).slice(0, 25))
                    )
                );
                container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
            }

            // Denetleyici Rolleri
            if (denetleyiciRolleri.size > 0) {
                container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
                    `### ${sagok} Denetleyici Rolleri [${denetleyiciCount} kişi]\n` +
                    denetleyiciRolleri.map(r => `${nokta} **${r.members.size} kişi** — <@&${r.id}>`).join('\n')
                ));
                container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
                container.addActionRowComponents(
                    new ActionRowBuilder().addComponents(
                        new StringSelectMenuBuilder()
                            .setCustomId('roller_detay_denetleme')
                            .setPlaceholder(`${denetleyiciRolleri.size} denetleyici rolünden birini seç...`)
                            .addOptions(denetleyiciRolleri.map(r => ({
                                label: r.name,
                                description: `${r.members.size} üye`,
                                value: r.id,
                                emoji: { id: guild.emojiGöster(emojiler.info)?.id }
                            })).slice(0, 25))
                    )
                );
                container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
            }

            // Sorumlu Rolleri
            if (sorumluRolleri.size > 0) {
                container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
                    `### ${sagok} Sorumlu Rolleri [${sorumluCount} kişi]\n` +
                    sorumluRolleri.map(r => `${nokta} **${r.members.size} kişi** — <@&${r.id}>`).join('\n')
                ));
                container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
                container.addActionRowComponents(
                    new ActionRowBuilder().addComponents(
                        new StringSelectMenuBuilder()
                            .setCustomId('roller_detay_sorumlu')
                            .setPlaceholder(`${sorumluRolleri.size} sorumlu rolünden birini seç...`)
                            .addOptions(sorumluRolleri.map(r => ({
                                label: r.name,
                                description: `${r.members.size} üye`,
                                value: r.id,
                                emoji: { id: guild.emojiGöster(emojiler.info)?.id }
                            })).slice(0, 25))
                    )
                );
                container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
            }

            // Footer
            container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
                `-# ${revu} Toplam ${liderCount + denetleyiciCount + sorumluCount} yetkili • Detay için menüden bir rol seçin`
            ));

            return container;
        }

        const msg = await message.channel.send({
            components: [buildContainer()],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        });

        const collector = msg.createMessageComponentCollector({
            filter: i => i.user.id === message.author.id && (
                i.customId === 'roller_period' ||
                i.customId.startsWith('roller_detay_')
            ),
            time: 120000
        });

        collector.on('collect', async i => {
            // Dönem değişikliği
            if (i.customId === 'roller_period') {
                secilenPeriod = i.values[0];
                await i.update({ components: [buildContainer()], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => {});
                return;
            }

            // Rol detayı
            const roleId = i.values[0];
            const role = i.guild.roles.cache.get(roleId);
            if (!role) return i.reply({ content: `${guild.emojiGöster(emojiler.Iptal) || '❌'} Rol bulunamadı!`, flags: MessageFlags.Ephemeral });

            await i.deferReply({ flags: MessageFlags.Ephemeral });

            const currentDay = await getCurrentDay(guild.id);
            const members = [...role.members.values()].slice(0, 30);
            const p = PERIODS[secilenPeriod];

            const memberLines = await Promise.all(members.map(async m => {
                const [stats, user] = await Promise.all([
                    Stats.findOne({ guildID: i.guild.id, userID: m.id }).lean().catch(() => ({})),
                    Users.findOne({ _id: m.id }).lean().catch(() => ({}))
                ]);

                const { voiceHours, msgCount, regCount, alimCount } = await calcStats(stats || {}, user || {}, secilenPeriod, currentDay);

                const sesEmoji   = guild.emojiGöster(emojiler.ses)    || '🎙️';
                const mesajEmoji = guild.emojiGöster(emojiler.mesaj)  || '💬';
                const kayitEmoji = guild.emojiGöster(emojiler.staff)  || '📝';
                const alimEmoji  = guild.emojiGöster(emojiler.uye)    || '👤';

                return `${nokta} <@${m.id}>\n> ${sesEmoji} \`${voiceHours}s\` • ${mesajEmoji} \`${msgCount}\` • ${kayitEmoji} \`${regCount}\` • ${alimEmoji} \`${alimCount}\``;
            }));

            const description = memberLines.join('\n') || 'Bu rolde kimse bulunmuyor.';
            const truncated = description.length > 3900 ? description.slice(0, 3900) + '\n...' : description;

            const detailContainer = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                    `## ${revu} ${role.name} — ${p.emoji} ${p.label}`
                ))
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(truncated))
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                    `-# Toplam ${role.members.size} kişi • ${p.label} verisi gösteriliyor` +
                    (secilenPeriod !== 'all' ? ` • Alım sayısı tüm zamanlara aittir` : '')
                ));

            await i.editReply({ components: [detailContainer], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
        });

        collector.on('end', () => { msg.edit({ components: [] }).catch(() => {}); });
    }
};
