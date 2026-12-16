const { MessageFlags } = require("discord.js");
const { Client, Message, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, AttachmentBuilder } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");

const PER_PAGE = 15; // Sayfa başına üye

module.exports = {
    Isim: "rolbrowser",
    Komut: ["rb"],
    Kullanim: "rb <rol ID>",
    Aciklama: "Belirtilen role sahip tüm üyeleri hiyerarşik sırayla gösterir.",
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

        const rolId = args[0]?.replace(/[<@&>]/g, '').trim();
        if (!rolId || isNaN(rolId)) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler?.Iptal) || '❌'} Geçerli bir rol ID'si belirt. Kullanım: \`.rb <rol ID>\`` })
                .then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
        }

        const rol = message.guild.roles.cache.get(rolId);
        if (!rol) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler?.Iptal) || '❌'} Bu ID'ye sahip bir rol bulunamadı.` })
                .then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
        }

        // Üyeleri fetch et (cache'de olmayan üyeler için)
        await message.guild.members.fetch().catch(() => {});

        // Role sahip üyeleri hiyerarşik sıraya göre al
        // Sıralama: en yüksek rol pozisyonu önce, eşitlerde kullanıcı adına göre
        const uyeler = rol.members
            .sort((a, b) => {
                const diff = b.roles.highest.position - a.roles.highest.position;
                if (diff !== 0) return diff;
                return a.user.username.localeCompare(b.user.username);
            })
            .map(m => m);

        if (uyeler.length === 0) {
            return message.reply({
                embeds: [new genEmbed().setDescription(
                    `${message.guild.emojiGöster(emojiler?.Iptal) || '❌'} **${rol.name}** rolüne sahip üye bulunamadı.`
                )]
            }).then(m => setTimeout(() => m.delete().catch(() => {}), 8000));
        }

        const sayfaSayisi = Math.ceil(uyeler.length / PER_PAGE);

        function buildEmbed(sayfa) {
            const baslangic = sayfa * PER_PAGE;
            const slice = uyeler.slice(baslangic, baslangic + PER_PAGE);

            const uyeListesi = slice.map(m => `• ${m} \`${m.id}\``).join('\n');

            return new genEmbed()
                .setAuthor({ name: 'Rol Sahipleri Listesi', iconURL: message.guild.iconURL({ size: 64 }) || undefined })
                .setThumbnail(message.guild.iconURL({ size: 256 }) || null)
                .setDescription(
                    `${appEmoji("uye") || "👤"} **${rol.name} Rol Kullanıcıları**\n` +
                    `───────────────────────\n` +
                    `📂 Veri Havuzu: **${uyeler.length} Üye** • 📄 Sayfa: **${sayfa + 1}/${sayfaSayisi}**\n` +
                    `───────────────────────\n\n` +
                    uyeListesi
                )
                .setFooter({ text: `Hiyerarşik sıralama • ${rol.id}` });
        }

        function buildTxt() {
            const lines = [
                `Rol: ${rol.name} (${rol.id})`,
                `Toplam Üye: ${uyeler.length}`,
                `Tarih: ${new Date().toLocaleString('tr-TR')}`,
                `─────────────────────────`,
                ...uyeler.map((m, i) =>
                    `${String(i + 1).padStart(3, '0')}. ${m.user.username}${m.nickname ? ` (${m.nickname})` : ''} — ${m.id}`
                )
            ];
            return Buffer.from(lines.join('\n'), 'utf-8');
        }

        let mevcutSayfa = 0;

        // Butonlar
        function buildRow(sayfa) {
            const ilkBtn = new ButtonBuilder()
                .setCustomId('rb_first')
                .setLabel('İlk Sayfa Gösterimde')
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(sayfa === 0);

            const anaBtn = new ButtonBuilder()
                .setCustomId('rb_menu')
                .setLabel('Ana Menüye Dön')
                .setStyle(ButtonStyle.Primary);

            const sonrakiBtn = new ButtonBuilder()
                .setCustomId('rb_next')
                .setLabel('Sonraki Sayfa ▶')
                .setStyle(ButtonStyle.Success)
                .setDisabled(sayfa >= sayfaSayisi - 1);

            const txtBtn = new ButtonBuilder()
                .setCustomId('rb_txt')
                .setLabel('📄 .txt İndir')
                .setStyle(ButtonStyle.Danger);

            const row1 = new ActionRowBuilder().addComponents(ilkBtn, anaBtn, sonrakiBtn);
            const row2 = new ActionRowBuilder().addComponents(txtBtn);
            return [row1, row2];
        }

        const msg = await message.reply({
            embeds: [buildEmbed(0)],
            components: buildRow(0),
            allowedMentions: { parse: [] }
        });

        // Sayfa geçmişi (ana menüye dön için)
        const sayfaGecmisi = [0];

        const collector = msg.createMessageComponentCollector({
            filter: i => i.user.id === message.author.id,
            time: 180000
        });

        collector.on('collect', async i => {
            if (i.customId === 'rb_txt') {
                await i.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {});
                const dosyaAdi = `${rol.name.replace(/[^a-z0-9]/gi, '_')}_${rol.id}.txt`;
                const buffer = buildTxt();
                return i.editReply({
                    content: `📄 **${rol.name}** rol listesi:`,
                    files: [new AttachmentBuilder(buffer, { name: dosyaAdi })]
                }).catch(() => {});
            }

            await i.deferUpdate().catch(() => {});

            if (i.customId === 'rb_next' && mevcutSayfa < sayfaSayisi - 1) {
                mevcutSayfa++;
                sayfaGecmisi.push(mevcutSayfa);
            } else if (i.customId === 'rb_first') {
                mevcutSayfa = 0;
                sayfaGecmisi.length = 1;
                sayfaGecmisi[0] = 0;
            } else if (i.customId === 'rb_menu') {
                // Bir önceki sayfaya dön
                if (sayfaGecmisi.length > 1) {
                    sayfaGecmisi.pop();
                    mevcutSayfa = sayfaGecmisi[sayfaGecmisi.length - 1];
                } else {
                    mevcutSayfa = 0;
                }
            }

            await msg.edit({
                embeds: [buildEmbed(mevcutSayfa)],
                components: buildRow(mevcutSayfa),
                allowedMentions: { parse: [] }
            }).catch(() => {});
        });

        collector.on('end', () => {
            msg.edit({ components: [] }).catch(() => {});
        });
    }
};
