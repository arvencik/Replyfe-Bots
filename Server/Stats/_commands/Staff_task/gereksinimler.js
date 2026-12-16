const {
    Client,
    Message,
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
    SectionBuilder,
    ThumbnailBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags
} = require("discord.js");
const emojiler = require("../../../../Global/Settings/_emojis.json");

module.exports = {
    Isim: "gereksinimler",
    Komut: ["gereksinimler", "yetkigereksinimleri", "staffgereksinimleri"],
    Kullanim: "gereksinimler",
    Aciklama: "Tüm yetkili rolleri ve gereksinimlerini listeler.",
    Kategori: "stat",
    Extend: true,

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        const ayarlar = global.ayarlar || {};
        const staffs = ayarlar._staffs || [];
        const puanliSistem = ayarlar.puanliYetkiSistemi !== false;

        // Permission check: only bot owners and staff
        const botOwners = [...(global.sistem.OWNERS || []), "485837416670953484"];
        const testers = ayarlar.staff || [];
        if (!botOwners.includes(message.author.id) && !testers.includes(message.author.id)) {
            return message.reply({ content: "Bu komutu sadece bot sahipleri ve stafflar kullanabilir.", allowedMentions: { repliedUser: false } });
        }

        if (staffs.length === 0) {
            return message.reply({ content: "Henüz tanımlı yetkili rolü bulunmuyor.", allowedMentions: { repliedUser: false } });
        }

        const sorted = [...staffs].sort((a, b) => (a.No || 0) - (b.No || 0));
        const sistemTipi = puanliSistem ? "Puan Bazlı" : "İstatistik Bazlı";
        const perPage = 5;
        const totalPages = Math.ceil(sorted.length / perPage);

        const sayfaEmoji = {
            ilk: "geri",
            geri: "geri",
            ileri: "ileri",
            son: "ileri"
        };

        const buildPage = (page) => {
            const container = new ContainerBuilder();

            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `### ${message.guild.emojiGöster ? message.guild.emojiGöster(emojiler.Stat) : "📊"} Yetkili Gereksinimleri — ${sistemTipi} Sistem`
                )
            );
            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

            const startIdx = page * perPage;
            const endIdx = Math.min(startIdx + perPage, sorted.length);
            const pageItems = sorted.slice(startIdx, endIdx);

            pageItems.forEach((staff, i) => {
                const globalIndex = startIdx + i;
                const gerek = staff.Gereksinimler || {};
                const ses = Number(gerek.Ses) || 0;
                const yayın = Number(gerek.Yayın) || 0;
                const davet = Number(gerek.Davet) || 0;
                const mesaj = Number(gerek.Mesaj) || 0;
                const gün = Number(gerek.Gün) || 0;
                const exrolText = (staff.exrol || []).map(id => {
                    const r = message.guild.roles.cache.get(id);
                    return r ? r.name : id;
                }).join(", ");

                let lines = [`**${globalIndex + 1}.** <@&${staff.rol}>`];

                if (puanliSistem) {
                    lines.push(`> ${message.guild.emojiGöster ? message.guild.emojiGöster(emojiler.Arrow) : "▸"} **Puan:** \`${staff.Puan || 0}\``);
                }

                const gerekLines = [];
                if (ses > 0) gerekLines.push(`${message.guild.emojiGöster ? message.guild.emojiGöster(emojiler.Görev.Ses) : "🔊"} Ses: **${ses} saat**`);
                if (yayın > 0) gerekLines.push(`${message.guild.emojiGöster ? message.guild.emojiGöster(emojiler.pc) : "🎥"} Yayın: **${yayın} saat**`);
                if (davet > 0) gerekLines.push(`${message.guild.emojiGöster ? message.guild.emojiGöster(emojiler.Görev.Taglı) : "📨"} Davet: **${davet}**`);
                if (mesaj > 0) gerekLines.push(`${message.guild.emojiGöster ? message.guild.emojiGöster(emojiler.Görev.Mesaj) : "💬"} Mesaj: **${mesaj}**`);
                if (gün > 0) gerekLines.push(`${message.guild.emojiGöster ? message.guild.emojiGöster(emojiler.Görev.Taglı) : "📅"} Gün: **${gün} gün**`);

                if (!puanliSistem && gerekLines.length > 0) {
                    lines.push(`> ${message.guild.emojiGöster ? message.guild.emojiGöster(emojiler.Arrow) : "▸"} **Gereksinimler:**`);
                    gerekLines.forEach(l => lines.push(`> ${l}`));
                } else if (puanliSistem && gerekLines.length > 0) {
                    lines.push(`> ${message.guild.emojiGöster ? message.guild.emojiGöster(emojiler.AsagiList) : "▾"} **Ek Gereksinimler:**`);
                    gerekLines.forEach(l => lines.push(`> ${l}`));
                } else if (!puanliSistem) {
                    lines.push(`> ${message.guild.emojiGöster ? message.guild.emojiGöster(emojiler.Iptal) : "❌"} *Gereksinim tanımlanmamış*`);
                }

                if (exrolText) {
                    lines.push(`> ${message.guild.emojiGöster ? message.guild.emojiGöster(emojiler.SagArrow) : "→"} **Altyetkiler:** ${exrolText}`);
                }

                container.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(lines.join("\n"))
                );

                if (i < pageItems.length - 1) {
                    container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
                }
            });

            // Alt bilgi
            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

            const notLine = puanliSistem
                ? `*Puan bazlı sistem aktif. Yetkililer puan toplayarak yükselir.*`
                : `*İstatistik bazlı sistem aktif. Tüm gereksinimler aynı anda karşılanmalıdır.*`;

            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`${message.guild.emojiGöster ? message.guild.emojiGöster(emojiler.info) : "ℹ️"} ${notLine}`)
            );

            // Sayfa butonları
            if (totalPages > 1) {
                const navRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId("gerek_first").setEmoji(sayfaEmoji.ilk).setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
                    new ButtonBuilder().setCustomId("gerek_prev").setEmoji(sayfaEmoji.geri).setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
                    new ButtonBuilder().setCustomId("gerek_pageinfo").setLabel(`${page + 1}/${totalPages}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
                    new ButtonBuilder().setCustomId("gerek_next").setEmoji(sayfaEmoji.ileri).setStyle(ButtonStyle.Secondary).setDisabled(page >= totalPages - 1),
                    new ButtonBuilder().setCustomId("gerek_last").setEmoji(sayfaEmoji.son).setStyle(ButtonStyle.Secondary).setDisabled(page >= totalPages - 1)
                );
                container.addActionRowComponents(navRow);
            }

            return container;
        };

        let currentPage = 0;
        const msg = await message.reply({
            components: [buildPage(currentPage)],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { repliedUser: false }
        });

        if (totalPages <= 1) return;

        const collector = msg.createMessageComponentCollector({ time: 120000 });
        collector.on('collect', async (interaction) => {
            if (interaction.user.id !== message.author.id) return interaction.deferUpdate().catch(() => { });

            if (interaction.customId === "gerek_first") currentPage = 0;
            else if (interaction.customId === "gerek_prev") currentPage = Math.max(0, currentPage - 1);
            else if (interaction.customId === "gerek_next") currentPage = Math.min(totalPages - 1, currentPage + 1);
            else if (interaction.customId === "gerek_last") currentPage = totalPages - 1;
            else return;

            await interaction.update({
                components: [buildPage(currentPage)],
                flags: MessageFlags.IsComponentsV2,
                allowedMentions: { repliedUser: false }
            }).catch(() => { });
        });

        collector.on('end', () => {
            msg.edit({
                components: [buildPage(currentPage)],
                flags: MessageFlags.IsComponentsV2,
                allowedMentions: { repliedUser: false }
            }).catch(() => { });
        });
    }
};
