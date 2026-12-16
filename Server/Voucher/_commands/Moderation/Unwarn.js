const { Client, Message, EmbedBuilder, PermissionFlagsBits } = require("discord.js");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const { genEmbed } = require("../../../../Global/Init/Embed");
const sendLog = require('../../../../Global/Functions/Logger.Helper');

module.exports = {
    Isim: "unwarn",
    Komut: ["uyarıkaldır", "uyari-kaldir", "uyarikardir"],
    Kullanim: "unwarn <Ceza-ID>",
    Aciklama: "Belirtilen ceza ID'sine sahip uyarıyı pasifleştirir.",
    Kategori: "yetkili",
    Extend: true,

    /**
    * @param {Client} client 
    */
    onLoad: function (client) {

    },

    /**
    * @param {Client} client 
    * @param {Message} message 
    * @param {Array<String>} args 
    */

    onRequest: async function (client, message, args) {
        if (!roller.warnHammer.some(oku => message.member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

        if (!args[0] || isNaN(args[0])) return message.reply({ content: `${cevaplar.prefix} Lütfen geçerli bir ceza ID'si belirtiniz. Örn: \`.unwarn 123\`` }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

        let ceza = await Punitives.findOne({ No: args[0] });
        if (!ceza) return message.reply({ content: `${cevaplar.prefix} Belirtilen \`#${args[0]}\` numaralı ceza bulunamadı.` }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

        if (ceza.Type !== "Uyarılma") return message.reply({ content: `${cevaplar.prefix} Belirtilen ceza bir uyarı değildir. Bu komut sadece uyarıları kaldırmak içindir.` }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

        if (!ceza.Active) return message.reply({ content: `${cevaplar.prefix} Belirtilen uyarı zaten pasif durumda.` }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

        await Punitives.updateOne({ No: args[0] }, { $set: { Active: false, Expried: Date.now(), Remover: message.author.id } });

        let uye = message.guild.members.cache.get(ceza.Member);
        let uyarıLogEmbed = new genEmbed().setDescription(`${uye ? uye : `<@${ceza.Member}>`} üyesinin \`#${ceza.No}\` numaralı uyarısı, <t:${String(Date.now()).slice(0, 10)}:R> ${message.member} tarafından kaldırıldı.`);
        sendLog({ guildID: message.guild.id, channelName: "uyarı-log", content: { embeds: [uyarıLogEmbed] }, type: "embed" }).catch(() => {});

        message.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla \`#${ceza.No}\` numaralı uyarı pasifleştirildi.` });
        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined);

        if (uye) {
            uye.send({ content: `Sunucumuzda aldığınız \`#${ceza.No}\` numaralı uyarı, ${message.author.tag} tarafından kaldırıldı.` }).catch(() => { });
        }
    }
};
