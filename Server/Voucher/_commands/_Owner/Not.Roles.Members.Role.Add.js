const { Client, Message, PermissionFlagsBits, ChannelType } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");

module.exports = {
    Isim: "rolsuzver",
    Komut: ["rolsüzver", "rolsuzver"],
    Kullanim: "rolsuzver",
    Aciklama: "Sunucudaki rolsüz üyelere (hiçbir rolü olmayanlara) kayıtsız rollerini tanımlar.",
    Kategori: "kurucu",
    Extend: true,

    /**
    * @param {Client} istemci 
    * @param {Message} mesaj 
    * @param {Array<String>} argümanlar 
    */

    onRequest: async function (istemci, mesaj, argümanlar) {
        const ayarlar = global.ayarlar || {};
        const roller = global.roller || {};
        const emojiler = global.emojiler || {};
        const cevaplar = global.cevaplar || {};

        let embedPaneli = new genEmbed();
        const yetkiliKontrol = roller.kurucuRolleri?.some(rol => mesaj.member.roles.cache.has(rol)) || mesaj.member.permissions.has(PermissionFlagsBits.Administrator);

        if (!yetkiliKontrol) {
            const iptalEmoji = mesaj.guild.emojiGöster(emojiler.Iptal);
            if (iptalEmoji) {
                const emojiID = iptalEmoji.id || (typeof iptalEmoji === 'string' ? iptalEmoji : null);
                if (emojiID) mesaj.react(emojiID).catch(() => { });
            }
            return;
        }

        if (!roller.kayıtsızRolleri || roller.kayıtsızRolleri.length === 0) {
            return mesaj.channel.send({ embeds: [embedPaneli.setDescription(`${mesaj.guild.emojiGöster(emojiler.Iptal)} Kayıtsız rolleri sistemde tanımlanmamış!`)] });
        }
        if (!mesaj.guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) {
            return mesaj.channel.send({ embeds: [embedPaneli.setDescription(`${mesaj.guild.emojiGöster(emojiler.Iptal)} Botun \`Rolleri Yönet\` yetkisi bulunmuyor!`)] });
        }

        const onayEmoji = mesaj.guild.emojiGöster(emojiler.Onay);
        if (onayEmoji) {
            const emojiID = onayEmoji.id || (typeof onayEmoji === 'string' ? onayEmoji : null);
            if (emojiID) mesaj.react(emojiID).catch(() => { });
        }

        try {
            let cekilenUyeler = await mesaj.guild.members.fetch().catch(() => mesaj.guild.members.cache);

            let hedefUyeler = cekilenUyeler.filter(uye =>
                uye.roles.cache.filter(rol => rol.id !== mesaj.guildId).size === 0 && !uye.user.bot
            );
            if (hedefUyeler.size === 0) {
                return mesaj.channel.send({ content: `${mesaj.guild.emojiGöster(emojiler.Iptal)} Şu anda rolsüz üye tespit edilemedi.` }).then(x => {
                    setTimeout(() => x.delete().catch(() => { }), 10000);
                });
            }
            let basariliIslem = 0;
            let basarisizIslem = 0;
            const botunEnYuksekRolu = mesaj.guild.members.me.roles.highest.position;
            const eklenecekRoller = roller.kayıtsızRolleri.filter(rolId => {
                const rol = mesaj.guild.roles.cache.get(rolId);
                return rol && rol.position < botunEnYuksekRolu;
            });
            if (eklenecekRoller.length === 0) {
                return mesaj.channel.send({ content: `${mesaj.guild.emojiGöster(emojiler.Iptal)} Kayıtsız rolleri botun yetkisinin üzerinde!` }).then(x => {
                    setTimeout(() => x.delete().catch(() => { }), 10000);
                });
            }
            for (const [id, uye] of hedefUyeler) {
                try {
                    await uye.roles.add(eklenecekRoller);
                    basariliIslem++;
                    if (hedefUyeler.size > 10) await new Promise(resolve => setTimeout(resolve, 350));
                } catch (hata) {
                    basarisizIslem++;
                }
            }

            const sonucLog = `${mesaj.guild.emojiGöster(emojiler.Onay)} **İşlem Tamamlandı**\n\n` +
                `${mesaj.guild.emojiGöster(emojiler.Onay)} Rol Verilen: \`${basariliIslem}\` üyeye ulaşıldı.\n` +
                `${mesaj.guild.emojiGöster(emojiler.Iptal)} Hata Oluşan: \`${basarisizIslem}\` işlem gerçekleşemedi.\n` +
                `${mesaj.guild.emojiGöster(emojiler.miniicon)} Toplam Tespit: \`${hedefUyeler.size}\` rolsüz üye.`;

            mesaj.channel.send({ embeds: [embedPaneli.setDescription(sonucLog)] }).then(x => {
                setTimeout(() => x.delete().catch(() => { }), 15000);
            });

        } catch (hata) {
            console.error(`[Rolsüz Ver Hatası]`, hata);
            mesaj.channel.send({ embeds: [embedPaneli.setDescription(`${mesaj.guild.emojiGöster(emojiler.Iptal)} Komut çalıştırılırken bir hata oluştu: ${hata.message}`)] });
        }
    }
};