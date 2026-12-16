const { Client, Message, PermissionFlagsBits } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const sendLog = require('../../../../Global/Functions/Logger.Helper');

module.exports = {
    Isim: "kayıtyasaklı",
    Komut: ["kayityasakli", "kyasaklı", "kyasakli"],
    Kullanim: "kayıtyasaklı <@arven/ID> <Sebep>",
    Aciklama: "Belirtilen üyeye kayıt yasaklısı verir, ismi değiştirilir ve kayıt olamaz.",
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

        if (message.author.id === uye.id) return message.reply({ content: cevaplar.kendi, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (uye.user.bot) return message.reply({ content: cevaplar.bot, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (!uye.manageable) return message.reply({ content: cevaplar.dokunulmaz, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (message.member.roles.highest.position <= uye.roles.highest.position) return message.reply({ content: cevaplar.yetkiust, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

        let sebep = args.slice(1).join(" ") || "Sebep belirtilmedi";

        let kayitYasakliVar = await Punitives.findOne({ Member: uye.id, Type: "Kayıt Yasaklı", Active: true });
        if (kayitYasakliVar) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu üye zaten kayıt yasaklısı.`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

        let cezano = await Punitives.countDocuments();
        cezano = cezano == 0 ? 1 : cezano + 1;

        let ceza = new Punitives({
            No: cezano,
            Member: uye.id,
            Staff: message.member.id,
            Type: "Kayıt Yasaklı",
            Reason: sebep,
            Date: Date.now()
        });
        await ceza.save().catch(e => console.error(e));

        await uye.setNickname("Kayıt Yasaklı").catch(err => { });

        let teyitYasakliEmbed = new genEmbed().setDescription(`${uye} (\`${uye.user.tag}\`) isimli üyeye ${message.member} tarafından <t:${String(Date.now()).slice(0, 10)}:R> \`${sebep}\` nedeniyle **Kayıt Yasaklı** işlemi uygulandı. (\`Ceza Numarası: #${cezano}\`)`);
        sendLog({ guildID: message.guild.id, channelName: "teyit-yasaklı-log", content: { embeds: [teyitYasakliEmbed] }, type: "embed" }).catch(() => { });

        message.reply({ embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Onay)} ${uye} isimli üyeye **Kayıt Yasaklı** işlemi uygulandı. (\`#${cezano}\`)`)], allowedMentions: { parse: [] } }).then(msg => {
            setTimeout(() => { msg.delete().catch(err => { }) }, 7500);
        });
        message.react(message.guild.emojiGöster(emojiler.Onay)?.id || undefined).catch(err => { })
    }
};
