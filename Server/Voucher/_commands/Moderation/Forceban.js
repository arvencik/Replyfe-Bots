const { Client, Message, EmbedBuilder, PermissionFlagsBits } = require("discord.js"); const { ChannelType } = require("discord.js");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Forcebans = require('../../../../Global/Databases/Schemas/Punitives.Forcebans');
const { genEmbed } = require('../../../../Global/Init/Embed');
const GUARD_SETTINGS = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
const sendLog = require('../../../../Global/Functions/Logger.Helper');
const ms = require('ms');
const getLimit = new Map();

function getGuardWindow(guardSettings, actionKey, fallback = "5m") {
    return guardSettings?.actionLimits?.[actionKey]?.time || fallback;
}
module.exports = {
    Isim: "kalkmazban",
    Komut: ["arvenban", "uzaoç", "forceban", "siktirgitamınoğlu"],
    Kullanim: "kalkmazban <@arven/ID> <Sebep>",
    Aciklama: "Belirlenen üyeyi sunucudan uzaklaştırır.",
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
        const botOwners = (global.sistem && global.sistem.OWNERS) || [];
        if (!botOwners.includes(message.member.id) && (!ayarlar.staff || !ayarlar.staff.includes(message.member.id))) return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        let uye = message.mentions.members.first();
        let sunucudabul = message.mentions.members.first();
        if (!uye && args[0]) {
            try {
                uye = await message.guild.members.fetch(args[0]).catch(() => null);
                sunucudabul = uye;
            } catch (err) { }
            if (!uye) {
                try {
                    uye = await client.getUser(args[0]);
                } catch (err) { }
            }
        }
        if (!uye) return message.reply({ content: cevaplar.üye, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (message.author.id === uye.id) return message.reply({ content: cevaplar.kendi, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (sunucudabul && sunucudabul.user.bot) return message.reply({ content: cevaplar.bot, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (sunucudabul && message.member.roles.highest.position <= sunucudabul.roles.highest.position) return message.reply({ content: cevaplar.yetkiust, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (ayarlar.banLimit && getLimit.get(message.member.id) >= ayarlar.banLimit) return message.reply({ content: cevaplar.bokyolu, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 7500));
        let sebep = args.splice(1).join(" ") || "Sebep belirtilmedi";
        let cezano = await Punitives.countDocuments();
        cezano = cezano == 0 ? 1 : cezano + 1;

        let ceza = new Punitives({
            No: cezano,
            Member: uye.id || uye.user?.id,
            Staff: message.member.id,
            Type: "Kalkmaz Yasaklama",
            Reason: sebep,
            Date: Date.now()
        });
        ceza.save().catch(() => { });

        await Forcebans.findOneAndUpdate(
            { _id: uye.id || uye.user?.id },
            { No: cezano, _id: uye.id || uye.user?.id },
            { upsert: true, new: true }
        );

        await message.guild.members.ban(uye.id || uye.user?.id, { reason: `#${cezano} (${sebep})` }).catch(() => { });
        await Users.updateOne({ _id: message.member.id }, { $inc: { "Uses.Forceban": 1 } }, { upsert: true });

        const forcebanEmbed = new genEmbed()
            .setDescription(`${uye.toString()} üyesine **${sebep}** sebebiyle kalkmaz yasaklama uygulandı.`)
            .setImage("https://tenor.com/view/mehmet-karahanli-kalem-kirma-kurtlar-gif-17725270")
            .setFooter(`Ceza Numarası: #${cezano}`, (uye.user || uye)?.avatarURL?.({}) || null);

        await message.reply({ embeds: [forcebanEmbed] }).catch(() => { });
        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(() => { });
        sendLog({ guildID: message.guild.id, channelName: "forceban-log", content: { embeds: [forcebanEmbed] }, type: "embed" }).catch(() => { });
        if (ayarlar.banLimit && Number(ayarlar.banLimit)) {
            if (!message.member.permissions.has(PermissionFlagsBits.Administrator) && (!ayarlar.staff || !ayarlar.staff.includes(message.member.id)) && (!roller.kurucuRolleri || !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)))) {
                let guardSettings = await GUARD_SETTINGS.findOne({ guildID: message.guild.id });
                getLimit.set(`${message.member.id}`, (Number(getLimit.get(`${message.member.id}`) || 0)) + 1)
                const window = getGuardWindow(guardSettings, "ban", "5m");
                setTimeout(() => {
                    getLimit.set(`${message.member.id}`, (Number(getLimit.get(`${message.member.id}`) || 0)) - 1)
                }, ms(window))
            }
        }
    }
};

