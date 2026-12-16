const { Client, Message, EmbedBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Jail = require('../../../../Global/Databases/Schemas/Punitives.Jails');
const { genEmbed } = require('../../../../Global/Init/Embed');
const GUARD_SETTINGS = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
const sendLog = require('../../../../Global/Functions/Logger.Helper');
const ms = require('ms');
const getLimit = new Map();

module.exports = {
    Isim: "ban",
    Komut: ["ban"],
    Kullanim: "ban <@arven/ID> <Sebep>",
    Aciklama: "Belirlenen üyeyi sunucudan uzaklaştırır.",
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
        if (!ayarlar || !roller || !roller.underworldRolü) return message.reply(cevaplar.notSetup)
        if (
            !(
                message.member.permissions.has(PermissionFlagsBits.Administrator) ||
                (roller.kurucuRolleri && roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) ||
                (roller.banHammer && roller.banHammer.some(oku => message.member.roles.cache.has(oku)))
            )
        ) {
            return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        }

        let uye = message.mentions.members.first();
        let sunucudabul = message.mentions.members.first();
        if (!uye && args[0]) {
            try {
                uye = await message.guild.members.fetch(args[0]).catch(() => null);
                sunucudabul = uye;
            } catch (err) { }
        }
        if (!uye && args[0]) {
            try {
                uye = await client.users.fetch(args[0])
            } catch (err) {
            }
        }

        if (!uye) {
            return message.reply(`${cevaplar.üye}`).then(s => setTimeout(() => s.delete().catch(err => { }), 10000));
        }
        if (message.author.id === uye.id) return message.reply(cevaplar.kendi).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (sunucudabul && sunucudabul.user.bot) return message.reply(cevaplar.bot).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (sunucudabul && message.member.roles.highest.position <= sunucudabul.roles.highest.position) return message.reply(cevaplar.yetkiust).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (sunucudabul && roller.Yetkiler.some(oku => sunucudabul.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) return message.channel.send(cevaplar.yetkilinoban);

        const { checkLimit } = require('../../../../Global/Functions/Limit.Manager');
        if (!(await checkLimit(message.member.id, "banLimit", message))) return message.reply(cevaplar.bokyolu).then(s => setTimeout(() => s.delete().catch(err => { }), 7500));

        let sebep = args.splice(1).join(" ") || "Sebep belirtilmedi";

        let bul = await Punitives.findOne({ Member: uye.id, Type: "Underworld", Active: true })
        if (bul) return message.reply(`${cevaplar.prefix} ${uye} isimli üyenin aktif bir **Underworld** cezası bulunmakta.`).then(x => {
            message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
            setTimeout(() => {
                x.delete()
            }, 7500);
        });

        let cezakontrol = await Jail.findById(uye.id)
        if (cezakontrol) {
            await Jail.deleteOne({ _id: uye.id })
            await Punitives.updateOne({ No: cezakontrol.No }, { $set: { "Active": false, Expried: Date.now(), Remover: message.member.id, Reason: "Underworld'e Çevrildi!", } }, { upsert: true })
        };

        if (sunucudabul) {
            uye.removeStaff()
            uye.dangerRegistrant()
            let cezano = await Punitives.countDocuments()
            cezano = cezano == 0 ? 1 : cezano + 1;
            uye.addPunitives(8, message.member, sebep, message, null, null, null, 0)
            if (roller.underworldRolü && uye.manageable) {
                await uye.roles.set([roller.underworldRolü]).catch(err => console.log("Underworld rolü verilemedi:", err))
            }
            try {
                const oldName = sunucudabul ? (sunucudabul.nickname || sunucudabul.user.username) : (uye.username);
                const active = await Punitives.findOne({ Member: uye.id, Type: "Underworld", Active: true }).sort({ Date: -1 });
                if (active && !active.OldNickname) {
                    await Punitives.updateOne({ _id: active._id }, { $set: { OldNickname: oldName } }).catch(() => { });
                }
            } catch (_) { }
            if (uye.manageable) {
                await uye.setNickname(`Underworld (${sebep})`).catch(err => console.log("İsim değiştirilemedi:", err))
            }
            message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
        } else {
            let eskiIsim = uye.username;
            let cezano = await Punitives.countDocuments()
            cezano = cezano == 0 ? 1 : cezano + 1;
            let ceza = new Punitives({
                No: cezano,
                Member: uye.id,
                Staff: message.member.id,
                Type: "Underworld",
                Reason: sebep,
                Date: Date.now(),
                OldNickname: eskiIsim
            })
            ceza.save().catch(err => { })
            if (uye.manageable) {
                await uye.setNickname(`Underworld (${sebep})`).catch(err => { });
            }
            let underworldEmbed = new genEmbed().setFooter(`${message.guild.name ? `${message.guild.name} •` : ''} Ceza Numarası: #${cezano}`, message.guild.name ? message.guild.iconURL({}) : uye.avatarURL({})).setDescription(`${uye.toString()} üyesine, <t:${String(Date.now()).slice(0, 10)}:R> \`${sebep}\` nedeniyle ${message.member} tarafından ceza-i işlem uygulandı.`);
            sendLog({ guildID: message.guild.id, channelName: "underworld-log", content: { embeds: [underworldEmbed] }, type: "embed" }).catch(() => { });
            await message.channel.send({ embeds: [new EmbedBuilder().setDescription(`${message.guild.emojiGöster(emojiler.Yasaklandı)} Başarıyla ${uye.toString()} isimli kullanıcıya \`${sebep}\` sebebiyle "__Underworld__" türünde ceza-i işlem uygulandı. (\`Ceza Numarası: #${cezano}\`)`).setImage("https://tenor.com/view/cem-yılmaz-gif-24212390")] })

            await Users.updateOne({ _id: message.member.id }, { $inc: { "Uses.Underworld": 1 } }, { upsert: true })
            message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
        }
    }
};

