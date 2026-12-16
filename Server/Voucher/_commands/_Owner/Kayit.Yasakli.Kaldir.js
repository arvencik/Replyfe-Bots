const { Client, Message, PermissionFlagsBits } = require("discord.js");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const { genEmbed } = require("../../../../Global/Init/Embed");
const sendLog = require('../../../../Global/Functions/Logger.Helper');

module.exports = {
    Isim: "kayıtyasaklıkaldır",
    Komut: ["kayityasaklikaldir", "kyasaklıkaldır", "kyasaklikaldir", "unkayityasakli"],
    Kullanim: "kayıtyasaklıkaldır <@arven/ID>",
    Aciklama: "Belirtilen üyenin kayıt yasaklısını kaldırır.",
    Kategori: "kurucu",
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
        if (!ayarlar.staff.includes(message.member.id) && !message.member.permissions.has(PermissionFlagsBits.Administrator) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.teyitciRolleri.some(oku => message.member.roles.cache.has(oku))) return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

        let uye = message.mentions.members.first();
        if (!uye && args[0]) {
            try {
                uye = await message.guild.members.fetch(args[0]).catch(() => null);
            } catch (err) { }
        }

        if (!uye) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bir üye belirtmediğinden işlem iptal edildi.`, allowedMentions: { parse: [] } }).then(msg => {
            message.react(message.guild.emojiGöster(emojiler.Iptal)?.id || undefined).catch(err => { })
            setTimeout(() => { msg.delete().catch(err => { }) }, 7500);
        })

        let ceza = await Punitives.findOne({ Member: uye.id, Type: "Kayıt Yasaklı", Active: true });
        if (!ceza) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu üyenin aktif bir kayıt yasaklısı bulunmuyor.`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

        await Punitives.updateOne({ No: ceza.No }, { $set: { Active: false, Expried: Date.now(), Remover: message.author.id } });

        let teyitYasakliEmbed = new genEmbed().setDescription(`${uye} (\`${uye.user.tag}\`) isimli üyenin \`#${ceza.No}\` numaralı **Kayıt Yasaklı** cezası ${message.member} tarafından <t:${String(Date.now()).slice(0, 10)}:R> kaldırıldı.`);
        sendLog({ guildID: message.guild.id, channelName: "teyit-yasaklı-log", content: { embeds: [teyitYasakliEmbed] }, type: "embed" }).catch(() => { });

        message.reply({ embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Onay)} ${uye} isimli üyenin **Kayıt Yasaklı** cezası kaldırıldı. (\`#${ceza.No}\`)`)], allowedMentions: { parse: [] } }).then(msg => {
            setTimeout(() => { msg.delete().catch(err => { }) }, 7500);
        });
        message.react(message.guild.emojiGöster(emojiler.Onay)?.id || undefined).catch(err => { })
    }
};
