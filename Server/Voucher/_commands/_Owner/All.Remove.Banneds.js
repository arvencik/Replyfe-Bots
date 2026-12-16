const {
    ActionRowBuilder, ButtonBuilder, ButtonStyle,
    PermissionFlagsBits, ModalBuilder, TextInputBuilder, TextInputStyle,
    MessageFlags, ComponentType,
    ContainerBuilder, SectionBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize
} = require('discord.js');
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const Jail = require('../../../../Global/Databases/Schemas/Punitives.Jails');
const Forcebans = require('../../../../Global/Databases/Schemas/Punitives.Forcebans');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');

module.exports = {
    Isim: "af",
    Komut: ["amnesty", "genel-af", "cezatemizle", "toplu-af"],
    Kullanim: "af",
    Aciklama: "Sunucu genelindeki cezalar için af arayüzünü açar.",
    Kategori: "kurucu",
    Extend: true,

    onRequest: async function (client, message, args) {
        if (!ayarlar.staff.includes(message.member.id) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        }

        const buildMainContainer = () => {
            const container = new ContainerBuilder();

            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${message.guild.emojiGöster(emojiler.Tag)} Yönetim Paneli - Genel Af Sistemi`)
            );
            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent('Aşağıdaki butonları kullanarak sunucudaki cezalı kullanıcılara af getirebilirsiniz.\n\n` Whitelist ` butonunu kullanarak af getirilmeyecek (kara listeye alınacak) kişileri belirlemeyi unutmayın.')
            );
            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

            const banSection = new SectionBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${message.guild.emojiGöster(emojiler.Yasaklandı)} **Genel Ban Affı**\nUnderworld, Ban ve Forceban cezalarını kaldırır.`))
                .setButtonAccessory(new ButtonBuilder().setCustomId('af_genel_ban').setLabel('Genel Ban Affı').setStyle(ButtonStyle.Danger));
            container.addSectionComponents(banSection);

            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

            const jailSection = new SectionBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${message.guild.emojiGöster(emojiler.Cezalandırıldı)} **Jail Affı**\nHapis (Jail) cezalarını kaldırır ve cinsiyet rollerini iade eder.`))
                .setButtonAccessory(new ButtonBuilder().setCustomId('af_jail').setLabel('Jail Affı').setStyle(ButtonStyle.Primary));
            container.addSectionComponents(jailSection);

            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

            const whiteSection = new SectionBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${message.guild.emojiGöster(emojiler.Tag)} **Whitelist**\nAf kapsamı dışında tutulacak kişilerin listesini yönetir.`))
                .setButtonAccessory(new ButtonBuilder().setCustomId('af_whitelist_menu').setLabel('Whitelist Ayarları').setStyle(ButtonStyle.Secondary));
            container.addSectionComponents(whiteSection);

            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# Arven Amnesty System`)
            );

            return container;
        };

        const mainContainer = buildMainContainer();

        let msg = await message.reply({ components: [mainContainer], flags: MessageFlags.IsComponentsV2 });

        const filter = i => i.user.id === message.author.id;
        const collector = msg.createMessageComponentCollector({ filter, componentType: ComponentType.Button, time: 300000 });

        collector.on('collect', async (i) => {
            // Ayarları tazeleyelim
            let currentGuildData = await GUILDS_SETTINGS.findOne({ guildID: i.guild.id });
            let whitelist = (currentGuildData && currentGuildData.Ayarlar && currentGuildData.Ayarlar.amnestyWhitelist) ? currentGuildData.Ayarlar.amnestyWhitelist : [];

            if (i.customId === 'af_genel_ban') {
                await i.deferUpdate();

                // 1. Punitives koleksiyonundaki aktif ban kayıtlarını kapat
                const targetTypes = ["Underworld", "Yasaklama", "Kalkmaz Yasaklama"];
                const activeBans = await Punitives.find({ Active: true, Type: { $in: targetTypes } });

                const processedIds = new Set();
                let count = 0;

                for (const p of activeBans) {
                    if (whitelist.includes(p.Member)) continue;

                    if (p.Type === "Yasaklama" || p.Type === "Kalkmaz Yasaklama" || p.Type === "Underworld") {
                        await i.guild.members.unban(p.Member, 'Genel Af').catch(() => { });
                    }

                    p.Active = false;
                    p.Remover = i.user.id;
                    p.Expried = Date.now();
                    await p.save();
                    processedIds.add(p.Member);
                    count++;
                }

                // 2. Discord'un kendi ban listesindeki kişileri de kaldır (Punitives kaydı olmayanlar dahil)
                const discordBans = await i.guild.bans.fetch().catch(() => null);
                if (discordBans) {
                    for (const [userId] of discordBans) {
                        if (whitelist.includes(userId)) continue;
                        if (processedIds.has(userId)) continue; // zaten yukarıda işlendi

                        await i.guild.members.unban(userId, 'Genel Af').catch(() => { });

                        // Varsa Punitives kaydını da kapat
                        await Punitives.updateMany(
                            { Member: userId, Active: true, Type: { $in: targetTypes } },
                            { $set: { Active: false, Remover: i.user.id, Expried: Date.now() } }
                        ).catch(() => { });

                        count++;
                    }
                }

                // 3. Forcebans koleksiyonunu temizle (whitelist'te olmayanlar)
                const forcebanIds = (await Punitives.find({ Type: 'Kalkmaz Yasaklama' }).select('Member').lean()).map(p => p.Member).filter(id => !whitelist.includes(id));
                if (forcebanIds.length > 0) await Forcebans.deleteMany({ _id: { $in: forcebanIds } }).catch(() => { });

                return i.followUp({ content: `${i.guild.emojiGöster(emojiler.Onay)} **Genel Ban Affı** tamamlandı! Toplam **${count}** kişinin yasağı kaldırıldı.`, flags: MessageFlags.Ephemeral });
            }

            if (i.customId === 'af_jail') {
                await i.deferUpdate();
                const activeJails = await Punitives.find({ Active: true, Type: "Cezalandırılma" });

                let count = 0;
                for (const p of activeJails) {
                    if (whitelist.includes(p.Member)) continue;

                    const target = await i.guild.members.fetch(p.Member).catch(() => null);
                    if (target) {
                        // Jail verisini sil
                        await Jail.deleteOne({ _id: p.Member });

                        // Rolleri iade et (Arven mantığı: Cinsiyete göre)
                        let UserData = await Users.findOne({ _id: p.Member });
                        if (UserData && UserData.Gender) {
                            if (UserData.Gender === "Erkek") await target.roles.set(roller.erkekRolleri).catch(() => { });
                            else if (UserData.Gender === "Kadın") await target.roles.set(roller.kadınRolleri).catch(() => { });
                            else await target.roles.set(roller.kayıtsızRolleri).catch(() => { });
                        } else {
                            await target.roles.set(roller.kayıtsızRolleri).catch(() => { });
                        }
                    }

                    p.Active = false;
                    p.Remover = i.user.id;
                    p.Expried = Date.now();
                    await p.save();
                    count++;
                }

                return i.followUp({ content: `${i.guild.emojiGöster(emojiler.Onay)} **Jail Affı** tamamlandı! Toplam **${count}** kişi hapisten çıkarıldı.`, flags: MessageFlags.Ephemeral });
            }

            if (i.customId === 'af_whitelist_menu') {
                const whiteContainer = new ContainerBuilder();

                whiteContainer.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${i.guild.emojiGöster(emojiler.Tag)} Af Whitelist (Hariç Tutulanlar)`)
                );
                whiteContainer.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
                whiteContainer.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`Şu an listede **${whitelist.length}** kişi var.\n\nBu listedeki kullanıcılara sistem tarafından af **uygulanmayacaktır**.\n\n${whitelist.length > 0 ? `\`\`\`\n${whitelist.join('\n')}\n\`\`\`` : '*Liste boş.*'}`)
                );
                whiteContainer.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

                const addSection = new SectionBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent('Whitelist listesine yeni ID ekle'))
                    .setButtonAccessory(new ButtonBuilder().setCustomId('af_whitelist_add').setLabel('ID Ekle').setStyle(ButtonStyle.Success));
                whiteContainer.addSectionComponents(addSection);

                const clearSection = new SectionBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent('Whitelist listesini tamamen temizle'))
                    .setButtonAccessory(new ButtonBuilder().setCustomId('af_whitelist_clear').setLabel('Listeyi Temizle').setStyle(ButtonStyle.Danger));
                whiteContainer.addSectionComponents(clearSection);

                const backSection = new SectionBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent('Ana menüye geri dön'))
                    .setButtonAccessory(new ButtonBuilder().setCustomId('af_back').setLabel('Geri').setStyle(ButtonStyle.Secondary));
                whiteContainer.addSectionComponents(backSection);

                return i.update({ components: [whiteContainer], embeds: [], flags: MessageFlags.IsComponentsV2 });
            }

            if (i.customId === 'af_whitelist_add') {
                const modal = new ModalBuilder()
                    .setCustomId('af_whitelist_modal')
                    .setTitle('Whitelist ID Girişi');

                const idInput = new TextInputBuilder()
                    .setCustomId('whitelist_ids')
                    .setLabel('Kullanıcı IDleri')
                    .setPlaceholder('Birden fazla ise virgül ile ayırın. Örn: 123456789, 987654321')
                    .setStyle(TextInputStyle.Paragraph)
                    .setRequired(true);

                modal.addComponents(new ActionRowBuilder().addComponents(idInput));
                return i.showModal(modal);
            }

            if (i.customId === 'af_whitelist_clear') {
                await GUILDS_SETTINGS.updateOne({ guildID: i.guild.id }, { $set: { "Ayarlar.amnestyWhitelist": [] } }, { upsert: true });
                const clearContainer = new ContainerBuilder();
                clearContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(`${i.guild.emojiGöster(emojiler.Onay)} Whitelist başarıyla temizlendi.`));
                return i.update({ components: [clearContainer], embeds: [], flags: MessageFlags.IsComponentsV2 });
            }

            if (i.customId === 'af_back') {
                return i.update({ components: [buildMainContainer()], embeds: [], flags: MessageFlags.IsComponentsV2 });
            }
        });

        // Modal Handler (ID Ekleme için)
        client.on('interactionCreate', async (modalInteraction) => {
            if (!modalInteraction.isModalSubmit() || modalInteraction.customId !== 'af_whitelist_modal') return;

            const input = modalInteraction.fields.getTextInputValue('whitelist_ids');
            const ids = input.split(/[\s,]+/).filter(x => x.length > 15); // Geçerli ID uzunluğu kontrolü

            let currentGuildData = await GUILDS_SETTINGS.findOne({ guildID: modalInteraction.guild.id });
            let currentList = (currentGuildData && currentGuildData.Ayarlar && currentGuildData.Ayarlar.amnestyWhitelist) ? currentGuildData.Ayarlar.amnestyWhitelist : [];

            const newList = [...new Set([...currentList, ...ids])];
            await GUILDS_SETTINGS.updateOne({ guildID: modalInteraction.guild.id }, { $set: { "Ayarlar.amnestyWhitelist": newList } }, { upsert: true });

            return modalInteraction.reply({ content: `${modalInteraction.guild.emojiGöster(emojiler.Onay)} **${ids.length}** yeni ID listeye eklendi. Toplam: **${newList.length}** kişi aflardan hariç tutulacak.`, flags: MessageFlags.Ephemeral });
        });
    }
};