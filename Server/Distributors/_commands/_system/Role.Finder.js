const { Client, Message, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, AttachmentBuilder } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");

const PER_PAGE = 8; // Sayfa başına rol

module.exports = {
    Isim: "rolfinder",
    Komut: ["rf"],
    Kullanim: "rf <rol adı>",
    Aciklama: "Sunucudaki rolleri isim ile arar.",
    Kategori: "sistem",
    Extend: true,

    onLoad: function (client) {},

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        const isYetkili =
            message.member.permissions.has(PermissionFlagsBits.Administrator) ||
            message.member.permissions.has(PermissionFlagsBits.ManageRoles) ||
            (global.roller?.üstYönetimRolleri || []).some(r => message.member.roles.cache.has(r)) ||
            (global.roller?.kurucuRolleri || []).some(r => message.member.roles.cache.has(r));

        if (!isYetkili) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler?.Iptal) || '❌'} Bu komutu kullanma yetkin yok.` })
                .then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
        }

        const sorgu = args.join(" ").trim();
        if (!sorgu) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler?.Iptal) || '❌'} Aranacak rol adını belirt. Kullanım: \`.rf <rol adı>\`` })
                .then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
        }

        const sorguUpper = sorgu.toUpperCase();

        // Rolleri ara (isim içeriyorsa eşleşme)
        const eslesmeler = message.guild.roles.cache
            .filter(r => r.name.toUpperCase().includes(sorguUpper) && r.id !== message.guild.id)
            .sort((a, b) => b.position - a.position) // Hiyerarşik sıralama
            .map(r => r);

        if (eslesmeler.length === 0) {
            return message.reply({
                embeds: [new genEmbed().setDescription(
                    `${message.guild.emojiGöster(emojiler?.Iptal) || '❌'} **"${sorgu}"** ile eşleşen rol bulunamadı.`
                )]
            }).then(m => setTimeout(() => m.delete().catch(() => {}), 8000));
        }

        const toplamUye = eslesmeler.reduce((acc, r) => acc + r.members.size, 0);
        const enKalabalik = eslesmeler.slice().sort((a, b) => b.members.size - a.members.size)[0];
        const sayfaSayisi = Math.ceil(eslesmeler.length / PER_PAGE);

        function buildEmbed(sayfa) {
            const baslangic = sayfa * PER_PAGE;
            const slice = eslesmeler.slice(baslangic, baslangic + PER_PAGE);

            let rolListesi = '';
            for (const rol of slice) {
                const ozellik = rol.hoist ? 'Ayrı Göster' : 'Standart';
                const managed = rol.managed ? ' *(Bot Rolü)*' : '';
                rolListesi +=
                    `◆ ${rol} \`(${rol.id})\`${managed}\n` +
                    `├ Üye: **${rol.members.size}**\n` +
                    `└ Özellik: ${ozellik}\n\n`;
            }

            const desc =
                `${appEmoji("White") || "✨"} **Rol Arama Sonuçları**\n` +
                `───────────────────────\n` +
                `${appEmoji("Details") || "🔍"} **Aranan:** ${sorguUpper}\n` +
                `${appEmoji("Chart") || "📊"} **Toplam:** ${eslesmeler.length} Eşleşme\n` +
                `───────────────────────\n\n` +
                rolListesi +
                `───────────────────────\n` +
                `${appEmoji("Chart") || "📊"} **İstatistikler**\n` +
                `├ Toplam Üye: **${toplamUye}**\n` +
                `└ En Kalabalık: ${enKalabalik} **(${enKalabalik.members.size})**`;

            return new genEmbed()
                .setAuthor({ name: `Rol Bul — ${sorguUpper}`, iconURL: message.guild.iconURL({ size: 64 }) || undefined })
                .setThumbnail(message.guild.iconURL({ size: 256 }) || null)
                .setDescription(desc)
                .setFooter({ text: `Sayfa ${sayfa + 1}/${sayfaSayisi} • ${eslesmeler.length} sonuç` });
        }

        let mevcutSayfa = 0;

        const prevBtn = new ButtonBuilder().setCustomId('rf_prev').setLabel('◀ Önceki').setStyle(ButtonStyle.Secondary).setDisabled(true);
        const nextBtn = new ButtonBuilder().setCustomId('rf_next').setLabel('Sonraki ▶').setStyle(ButtonStyle.Primary).setDisabled(sayfaSayisi <= 1);
        const infoBtn = new ButtonBuilder().setCustomId('rf_info').setLabel(`1/${sayfaSayisi}`).setStyle(ButtonStyle.Secondary).setDisabled(true);

        const row = new ActionRowBuilder().addComponents(prevBtn, infoBtn, nextBtn);
        const components = sayfaSayisi > 1 ? [row] : [];

        const msg = await message.reply({ embeds: [buildEmbed(0)], components, allowedMentions: { parse: [] } });
        if (sayfaSayisi <= 1) return;

        const collector = msg.createMessageComponentCollector({
            filter: i => i.user.id === message.author.id,
            time: 120000
        });

        collector.on('collect', async i => {
            await i.deferUpdate().catch(() => {});

            if (i.customId === 'rf_next' && mevcutSayfa < sayfaSayisi - 1) mevcutSayfa++;
            else if (i.customId === 'rf_prev' && mevcutSayfa > 0) mevcutSayfa--;

            prevBtn.setDisabled(mevcutSayfa === 0);
            nextBtn.setDisabled(mevcutSayfa === sayfaSayisi - 1);
            infoBtn.setLabel(`${mevcutSayfa + 1}/${sayfaSayisi}`);

            await msg.edit({ embeds: [buildEmbed(mevcutSayfa)], components: [new ActionRowBuilder().addComponents(prevBtn, infoBtn, nextBtn)] }).catch(() => {});
        });

        collector.on('end', () => {
            msg.edit({ components: [] }).catch(() => {});
        });
    }
};
