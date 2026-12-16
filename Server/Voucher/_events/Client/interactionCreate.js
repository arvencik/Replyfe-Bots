const { Message, EmbedBuilder, ApplicationCommandOptionType, ActionRowBuilder, ButtonBuilder, ButtonStyle, UserSelectMenuBuilder, MessageFlags, PermissionFlagsBits } = require("discord.js");
const StreamerSession = require('../../../../Global/Databases/Schemas/Plugins/Streamer.Session');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const Upstaff = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs');
const WeeklyBadge  = require('../../../../Global/Databases/Schemas/Plugins/Weekly.Badge');
const UsersModelIC = require('../../../../Global/Databases/Schemas/Client.Users');
const StatsModelIC = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats');
const InvitesIC    = require('../../../../Global/Databases/Schemas/Global.Guild.Invites');
const sendLogIC    = require('../../../../Global/Functions/Logger.Helper');
const { genEmbed: genEmbedIC } = require('../../../../Global/Init/Embed');
const emojilerIC   = require('../../../../Global/Settings/_emojis.json');
const { sifirlaRozetIlerleme, performRozetYukseltme, rozetRolHaritasi } = require('../../_commands/Staffs/Rozet');
const requestCooldowns = new Map();

// Selam Ver: messageId → Set<userId> (kimler bastı)
const selamVerenler = new Map();

module.exports = async (interaction) => {
    if (interaction.isModalSubmit()) {
        client.emit('modalSubmit', interaction);
    }

    // ─── Rozet Tamamlanma Butonları ──────────────────────────────────────────
    if (interaction.isButton() && interaction.customId.startsWith('rozet_yukselim_')) {
        try {
            const parts    = interaction.customId.split('_');
            const action   = parts[2]; // yukselt | beklet | reddet
            const userId   = parts[3];
            const guild    = interaction.guild;
            const executor = interaction.member;

            const ePrint = (key) => guild.emojiGöster(key) || '';

            // Yetki kontrolü
            const hasKurucu     = (global.roller?.kurucuRolleri    || []).some(r => executor.roles.cache.has(r));
            const hasAdmin      = executor.permissions.has(PermissionFlagsBits.Administrator);
            const hasYukseltici = (global.roller?.yükselticiRoller || []).some(r => executor.roles.cache.has(r));
            if (!hasKurucu && !hasAdmin && !hasYukseltici) {
                return interaction.reply({ content: `${ePrint(emojilerIC.Iptal)} Bu işlemi yapmak için yetkiniz yok.`, flags: MessageFlags.Ephemeral });
            }

            // Butonları devre dışı bırakma yardımcısı
            const disableRow = (activeLabel, style) => new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`rozet_yukselim_yukselt_${userId}`).setLabel(action === 'yukselt' ? activeLabel : 'Yükselt').setStyle(action === 'yukselt' ? style : ButtonStyle.Success).setDisabled(true),
                new ButtonBuilder().setCustomId(`rozet_yukselim_beklet_${userId}`).setLabel(action === 'beklet'  ? activeLabel : 'Beklet (2 Gün)').setStyle(action === 'beklet'  ? style : ButtonStyle.Primary).setDisabled(true),
                new ButtonBuilder().setCustomId(`rozet_yukselim_reddet_${userId}`).setLabel(action === 'reddet'  ? activeLabel : 'Reddet').setStyle(action === 'reddet'  ? style : ButtonStyle.Danger).setDisabled(true)
            );

            if (action === 'beklet') {
                await interaction.deferUpdate();
                await WeeklyBadge.updateOne(
                    { _id: userId },
                    { $set: { bekletSonra: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), bildirimAtildi: false } },
                    { upsert: true }
                );
                await interaction.editReply({ components: [disableRow('Beklet ✓', ButtonStyle.Primary)] }).catch(() => {});
                const uye = guild.members.cache.get(userId);
                await interaction.followUp({ content: `${ePrint(emojilerIC.Onay)} ${uye || `<@${userId}>`} için 2 gün sonra hatırlatıcı ayarlandı.`, flags: MessageFlags.Ephemeral }).catch(() => {});
                return;
            }

            if (action === 'reddet') {
                await interaction.deferUpdate();
                await sifirlaRozetIlerleme(userId);
                await interaction.editReply({ components: [disableRow('Reddedildi ✗', ButtonStyle.Danger)] }).catch(() => {});
                const uye = guild.members.cache.get(userId);
                await interaction.followUp({ content: `${ePrint(emojilerIC.Iptal)} ${uye || `<@${userId}>`} reddedildi. Rozet görevleri sıfırlandı.`, flags: MessageFlags.Ephemeral }).catch(() => {});
                return;
            }

            if (action === 'yukselt') {
                // ÖNEMLİ: Discord etkileşimleri 3 saniye içinde onaylanmalı.
                // Aşağıdaki üye fetch + DB sorgusu bu süreyi aşabildiği için
                // önce defer ediyoruz, gecikme olsa da "etkileşim başarısız" hatası oluşmaz.
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });

                const uye = guild.members.cache.get(userId) || await guild.members.fetch(userId).catch(() => null);
                if (!uye) return interaction.editReply({ content: `${ePrint(emojilerIC.Iptal)} Üye sunucuda bulunamadı.` });

                const doc         = await GUILD_SETTINGS.findOne({ guildID: guild.id }).select('Ayarlar._staffs').lean().catch(() => null);
                const staffsHavuz = doc?.Ayarlar?._staffs || global.ayarlar?._staffs || [];

                const yetkiBilgisi = staffsHavuz.find(s => uye.roles.cache.has(s.rol));
                if (!yetkiBilgisi) {
                    return interaction.editReply({ content: `${ePrint(emojilerIC.Iptal)} ${uye} için mevcut yetki bulunamadı.` });
                }
                const idx    = staffsHavuz.indexOf(yetkiBilgisi);
                const rolBul = staffsHavuz[idx + 1];
                if (!rolBul) {
                    return interaction.editReply({ content: `${ePrint(emojilerIC.Iptal)} ${uye} son yetkide, yükseltme yapılamaz.` });
                }

                // Rozet rolü / terfi havuzu eşleşmiyorsa onay ekranında uyar
                const eslesmeVarMi = !!(await rozetRolHaritasi())[yetkiBilgisi.rol];
                const uyumsuzlukUyarisi = !eslesmeVarMi
                    ? `\n\n${ePrint(emojilerIC.Iptal)} **Uyarı:** Üyenin terfi havuzundaki mevcut rolü (\`${guild.roles.cache.get(yetkiBilgisi.rol)?.name || yetkiBilgisi.rol}\`) rozet sisteminde tanımlı bir Sorumlu/Denetleyici rolü değil. Devam edersen bu rozet tamamlamasıyla ilgisiz bir terfi yapılabilir.`
                    : '';

                const confirmRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId(`rozet_yukselt_onayla_${userId}_${interaction.message.id}`).setLabel('Evet, Yükselt').setStyle(ButtonStyle.Success),
                    new ButtonBuilder().setCustomId('rozet_yukselt_vazgec').setLabel('Vazgeç').setStyle(ButtonStyle.Secondary)
                );

                return interaction.editReply({
                    content: `${uye} kullanıcısını **${guild.roles.cache.get(rolBul.rol)?.name || rolBul.rol}** rolüne yükseltmek istediğine emin misin?${uyumsuzlukUyarisi}`,
                    components: [confirmRow]
                });
            }
        } catch (err) {
            console.error('[RozetButon] Hata:', err?.message || err);
            if (!interaction.replied && !interaction.deferred) {
                interaction.reply({ content: `İşlem sırasında bir hata oluştu.`, flags: MessageFlags.Ephemeral }).catch(() => {});
            } else if (interaction.deferred) {
                interaction.editReply({ content: `İşlem sırasında bir hata oluştu.`, components: [] }).catch(() => {});
            }
        }
        return;
    }
    // ─────────────────────────────────────────────────────────────────────────

    // ─── Rozet Yükseltme Onay/Vazgeç ────────────────────────────────────────────
    if (interaction.isButton() && interaction.customId.startsWith('rozet_yukselt_onayla_')) {
        try {
            const rest = interaction.customId.replace('rozet_yukselt_onayla_', '');
            const [userId, originalMsgId] = rest.split('_');
            const guild    = interaction.guild;
            const executor = interaction.member;
            const ePrint   = (key) => guild.emojiGöster(key) || '';

            const hasKurucu     = (global.roller?.kurucuRolleri    || []).some(r => executor.roles.cache.has(r));
            const hasAdmin      = executor.permissions.has(PermissionFlagsBits.Administrator);
            const hasYukseltici = (global.roller?.yükselticiRoller || []).some(r => executor.roles.cache.has(r));
            if (!hasKurucu && !hasAdmin && !hasYukseltici) {
                return interaction.reply({ content: `${ePrint(emojilerIC.Iptal)} Bu işlemi yapmak için yetkiniz yok.`, flags: MessageFlags.Ephemeral });
            }

            await interaction.deferUpdate();

            const uye = guild.members.cache.get(userId) || await guild.members.fetch(userId).catch(() => null);
            if (!uye) return interaction.editReply({ content: `${ePrint(emojilerIC.Iptal)} Üye sunucuda bulunamadı.`, components: [] });

            const doc         = await GUILD_SETTINGS.findOne({ guildID: guild.id }).select('Ayarlar._staffs').lean().catch(() => null);
            const staffsHavuz = doc?.Ayarlar?._staffs || global.ayarlar?._staffs || [];

            const sonuc = await performRozetYukseltme(uye, guild, executor.id, staffsHavuz);
            if (!sonuc.ok) {
                return interaction.editReply({ content: `${ePrint(emojilerIC.Iptal)} ${sonuc.hata}`, components: [] });
            }

            await interaction.editReply({ content: `${ePrint(emojilerIC.Onay)} ${uye} başarıyla **${sonuc.rolAdi}** rolüne yükseltildi.`, components: [] });

            // Orijinal "Rozet Tamamlandı" bildirimindeki butonları devre dışı bırak
            try {
                const originalMsg = await interaction.channel.messages.fetch(originalMsgId).catch(() => null);
                if (originalMsg) {
                    const disabledRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId(`rozet_yukselim_yukselt_${userId}`).setLabel('Yükseltildi ✓').setStyle(ButtonStyle.Success).setDisabled(true),
                        new ButtonBuilder().setCustomId(`rozet_yukselim_beklet_${userId}`).setLabel('Beklet (2 Gün)').setStyle(ButtonStyle.Primary).setDisabled(true),
                        new ButtonBuilder().setCustomId(`rozet_yukselim_reddet_${userId}`).setLabel('Reddet').setStyle(ButtonStyle.Danger).setDisabled(true)
                    );
                    await originalMsg.edit({ components: [disabledRow] }).catch(() => {});
                }
            } catch {}
        } catch (err) {
            console.error('[RozetYukseltOnay] Hata:', err?.message || err);
            if (!interaction.replied && !interaction.deferred) {
                interaction.reply({ content: `İşlem sırasında bir hata oluştu.`, flags: MessageFlags.Ephemeral }).catch(() => {});
            } else if (interaction.deferred) {
                interaction.editReply({ content: `İşlem sırasında bir hata oluştu.`, components: [] }).catch(() => {});
            }
        }
        return;
    }

    if (interaction.isButton() && interaction.customId === 'rozet_yukselt_vazgec') {
        return interaction.update({ content: 'İşlem iptal edildi.', components: [] }).catch(() => {});
    }
    // ─────────────────────────────────────────────────────────────────────────

    // Selam Ver butonu
    if (interaction.isButton() && interaction.customId.startsWith('selam_ver_')) {
        const targetUserId = interaction.customId.replace('selam_ver_', '');

        if (interaction.user.id === targetUserId) {
            return interaction.reply({ content: `Kendine selam veremezsin! 😄`, flags: MessageFlags.Ephemeral });
        }

        // Her kullanıcı sadece 1 kez basabilir
        const msgId = interaction.message.id;
        if (!selamVerenler.has(msgId)) selamVerenler.set(msgId, new Set());
        const basenler = selamVerenler.get(msgId);

        if (basenler.has(interaction.user.id)) {
            return interaction.reply({ content: `Zaten selam verdin! 👋`, flags: MessageFlags.Ephemeral });
        }
        basenler.add(interaction.user.id);

        // Mesaj silinince map'i temizle (memory leak önlemi)
        interaction.message.fetch().then(m => {
            m.awaitMessageComponent({ time: 1 }).catch(() => {});
        }).catch(() => {});
        setTimeout(() => selamVerenler.delete(msgId), 20000);

        const targetMember = await interaction.guild.members.fetch(targetUserId).catch(() => null);
        const clicker = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
        if (!targetMember || !clicker) return interaction.reply({ content: 'Üye bulunamadı.', flags: MessageFlags.Ephemeral });

        return interaction.reply({
            content: `👋 ${clicker} yeni üyemiz ${targetMember}'e selam verdi! Hoş geldin ${targetMember}! ${appEmoji("KonfetiGif") || "🎉"}`,
            allowedMentions: { users: [targetUserId, interaction.user.id] }
        }).then(msg => {
            setTimeout(() => { interaction.deleteReply().catch(() => {}); }, 5000);
        });
    }

    if (interaction.isButton() && interaction.customId.startsWith('ysay_')) {
        const YETKILI_ROLE = roller.altilkyetki;
        const members = interaction.guild.members.cache;
        const yetkililer = members.filter(m => !m.user.bot && m.roles.cache.has(YETKILI_ROLE));

        const isAdmin = interaction.member.permissions.has(PermissionFlagsBits.Administrator);
        const hasKurucu = roller.kurucuRolleri?.some(id => interaction.member.roles.cache.has(id));

        if (interaction.customId === 'ysay_cagir') {
            if (!isAdmin && !hasKurucu) return interaction.reply({ content: 'Yetkiniz yok!', flags: MessageFlags.Ephemeral });
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            if (!yetkililer.size) return interaction.editReply({ content: 'Yetkili bulunamadı!' });
            const etiketler = yetkililer.map(m => m.toString()).join(' ');
            const chunks = etiketler.match(/.{1,1900}/g) || [];
            for (const chunk of chunks) {
                await interaction.channel.send({ content: chunk });
            }
            await interaction.channel.send({ content: 'Lütfen sunucumuzun sesli sohbet kanallarına katılın!' });
            await interaction.editReply({ content: `${yetkililer.size} yetkili etiketlendi!` });
            return;
        }

        if (interaction.customId === 'ysay_dm') {
            if (!isAdmin && !hasKurucu) return interaction.reply({ content: 'Yetkiniz yok!', flags: MessageFlags.Ephemeral });
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const sesteOlmayanlar = yetkililer.filter(m => !m.voice?.channel);
            let gonderilen = 0;
            for (const [, member] of sesteOlmayanlar) {
                await member.send('Merhabalar Görünüşe Göre Sunucumuzda Yetkili Olduğunuz Halde Ses Kanallarında Bulunmuyorsunuz. Senden Ricam Herhangi Bir Ses Kanalına Katıl!!').catch(() => {});
                gonderilen++;
            }
            await interaction.editReply({ content: `${gonderilen} seste olmayan yetkiliye DM gönderildi!` });
            return;
        }

        if (interaction.customId === 'ysay_listele') {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const liste = yetkililer.map(m => `• ${m.user.username} — ${m.presence?.status || 'offline'}`).join('\n') || 'Yetkili bulunamadı.';
            await interaction.editReply({ content: `**Yetkili Listesi (${yetkililer.size} kişi)**\n\`\`\`\n${liste.slice(0, 1900)}\n\`\`\`` });
            return;
        }

        if (interaction.customId === 'ysay_etiketle') {
            if (!isAdmin && !hasKurucu) return interaction.reply({ content: 'Yetkiniz yok!', flags: MessageFlags.Ephemeral });
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const sesteOlmayanlar = yetkililer.filter(m => !m.voice?.channel);
            if (!sesteOlmayanlar.size) return interaction.editReply({ content: 'Tüm yetkililer seste!' });
            const etiketler = sesteOlmayanlar.map(m => m.toString()).join(' ');
            const chunks = etiketler.match(/.{1,1900}/g) || [];
            for (const chunk of chunks) {
                await interaction.channel.send({ content: chunk });
            }
            await interaction.channel.send({ content: 'Seste olmayan yetkililer yukarıda etiketlendi. Lütfen sesli kanallara katılın!' });
            await interaction.editReply({ content: `${sesteOlmayanlar.size} seste olmayan yetkili etiketlendi!` });
            return;
        }
    }
    if (interaction.isChatInputCommand()) {
        const cmd = client.slashcommands.get(interaction.commandName);
        if (!cmd) return interaction.reply({ content: "Komut bulunamadı!", flags: MessageFlags.Ephemeral });
        const args = [];
        for (let option of interaction.options.data) {
            if (option.type === ApplicationCommandOptionType.Subcommand) {
                if (option.name) args.push(option.name);
                option.options?.forEach((x) => {
                    if (x.value) args.push(x.value);
                });
            } else if (option.value) args.push(option.value);
        }
        interaction.member = interaction.guild.members.cache.get(interaction.user.id);

        const staffRoleKeys = [
          "Yetkiler", "üstYönetimRolleri", "yönetimRolleri", "altYönetimRolleri", "teyitciRolleri", "yükselticiRoller", "limitliYükselticiRolleri",
          "banHammer", "jailHammer", "warnHammer", "streamerSorumlusu", "vkSorumlusu", "dcSorumlusu", "etkinlikSorumlusu", "sorunÇözmeciler", "sorunCozmeciler"
        ];
        const isStaffRoleMember = staffRoleKeys.some(key => Array.isArray(roller[key]) && roller[key].some(id => interaction.member.roles.cache.has(id)));
        const isStaffMember = (Array.isArray(ayarlar.staff) && ayarlar.staff.includes(interaction.user.id)) || isStaffRoleMember;
        const isPrivileged = interaction.member.permissions.has(PermissionFlagsBits.Administrator) || (Array.isArray(roller.kurucuRolleri) && roller.kurucuRolleri.some(x => interaction.member.roles.cache.has(x)));
        const orientationCommands = ["oryantasyon", "oryantasyonbaslat", "oryantasyon-baslat", "oryantasyonbitir", "oryantasyon-bitir"];
        const rawOrientationRoller = Array.isArray(ayarlar.oryantasyonZorunluRoller) ? ayarlar.oryantasyonZorunluRoller : [];
        const orientationRequiredRoleIds = Array.from(new Set(rawOrientationRoller.flatMap(item => {
          if (typeof item === "string" && roller[item] && Array.isArray(roller[item])) {
            return roller[item];
          }
          return typeof item === "string" ? [item] : [];
        })));
        let orientationStartTimestamp = Number(ayarlar.oryantasyonZorunluBaslamaTarihi || 0);
        if (ayarlar.oryantasyonZorunluluğu && !orientationStartTimestamp) {
          orientationStartTimestamp = Date.now();
          ayarlar.oryantasyonZorunluBaslamaTarihi = orientationStartTimestamp;
          await GUILD_SETTINGS.updateOne({ guildID: interaction.guild.id }, { $set: { 'Ayarlar.oryantasyonZorunluBaslamaTarihi': orientationStartTimestamp } }, { upsert: true });
        }

        const isOrientationRequiredMember = ayarlar.oryantasyonZorunluluğu && (
          orientationRequiredRoleIds.length > 0
            ? orientationRequiredRoleIds.some(id => interaction.member.roles.cache.has(id))
            : isStaffMember
        );

        if (isOrientationRequiredMember && !isPrivileged && !orientationCommands.includes(interaction.commandName)) {
          const executorUpstaff = await Upstaff.findOne({ _id: interaction.user.id }).lean().catch(() => null);
          const memberStaffStart = executorUpstaff ? Number(executorUpstaff.Rolde || executorUpstaff.Baslama || 0) : 0;
          const isOldStaff = orientationStartTimestamp && memberStaffStart > 0 && memberStaffStart < orientationStartTimestamp;
          if (!isOldStaff) {
            const isOryantasyonTamamlandi = executorUpstaff && executorUpstaff.Orientation && executorUpstaff.Orientation.status === "completed";
            if (!isOryantasyonTamamlandi) {
              return interaction.reply({ content: `${cevaplar.prefix} Yetkili olduğun için tüm komutları kullanabilmek adına oryantasyonun tamamlanması gerekiyor. Lütfen oryantasyon sorumlularına ulaşın.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
            }
          }
        }

        cmd.run(client, interaction, args);
    }
    if (interaction.isContextMenuCommand() || interaction.isUserContextMenuCommand() || interaction.isMessageContextMenuCommand()) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => { });
        const command = client.slashcommands.get(interaction.commandName);
        if (command) command.run(client, interaction);
    }

};
module.exports.config = {
    Event: "interactionCreate"
};
