const { Client, Message, EmbedBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const { genEmbed } = require("../../../../Global/Init/Embed");
const sendLog = require('../../../../Global/Functions/Logger.Helper');
module.exports = {
    Isim: "unban",
    Komut: ["yasaklama-kaldır", "bankaldır", "yasaklamakaldır", "ununderworld"],
    Kullanim: "unban <#No/Wortex >",
    Aciklama: "Belirlenen üyenin yasaklamasını kaldırır.",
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
        if (!ayarlar || !roller || !roller.underworldRolü) return message.reply({ content: cevaplar.notSetup, allowedMentions: { parse: [] } })
        if (
            !(
                message.member.permissions.has(PermissionFlagsBits.Administrator) ||
                (roller.kurucuRolleri && roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) ||
                (roller.banHammer && roller.banHammer.some(oku => message.member.roles.cache.has(oku)))
            )
        ) {
            return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        }

        if (Number(args[0])) {
            let cezanobul = await Punitives.findOne({ Type: "Underworld", No: args[0], Active: true })
            if (cezanobul) args[0] = cezanobul.Member
        }
        let uye = message.mentions.members.first();
        if (!uye && args[0]) {
            try {
                uye = await message.guild.members.fetch(args[0]).catch(() => null);
            } catch (err) { }
            if (!uye) {
                try {
                    uye = await client.getUser(args[0]);
                } catch (err) { }
            }
        }
        if (!uye) return message.reply({ content: cevaplar.üye, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (message.author.id === uye.id) return message.reply({ content: cevaplar.kendi, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

        const res = await Punitives.findOne({ Member: uye.id, Type: "Underworld", Active: true });
        if (!res) return message.channel.send({ embeds: [new genEmbed().setDescription(`${cevaplar.prefix} ${uye} isimli üyenin **__Underworld__** cezası bulunamadı.`)], allowedMentions: { parse: [] } }).then(x => {
            message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
            setTimeout(() => {
                x.delete()
            }, 7500);
        });

        if (res.Staff !== message.author.id && message.guild.members.cache.get(res.Staff) && !ayarlar.staff.includes(message.member.id) && (roller.sorunÇözmeciler && !roller.sorunÇözmeciler.some(x => message.member.roles.cache.has(x))) && !roller.kurucuRolleri.some(x => message.member.roles.cache.has(x))) {
            return message.channel.send({ embeds: [new genEmbed().setDescription(`${cevaplar.prefix} Bu ceza ${res.Staff ? message.guild.members.cache.get(res.Staff) ? `${message.guild.members.cache.get(res.Staff)} (\`${res.Staff}\`)` : `${res.Staff}` : `${res.Staff}`} Tarafından cezalandırılmış. **Bu Cezayı Açman Münkün Değil!**`).setFooter({ text: "yaptırım yapılan cezada yaptırımı yapan yetkili işlem uygulayabilir." })], allowedMentions: { parse: [] } }).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                setTimeout(() => {
                    x.delete()
                }, 7500);
            });
        }

        res.Active = false;
        res.Expried = Date.now();
        res.Remover = message.member.id;
        await res.save();
        let bul = message.guild.members.cache.get(uye.id)
        if (bul) {
            if (roller.underworldRolü && uye.roles.cache.has(roller.underworldRolü)) {
                await uye.roles.remove(roller.underworldRolü).catch(err => console.log("Underworld rolü kaldırılamadı:", err))
            }

            let User = await Users.findOne({ _id: uye.id });
            if (User && User.Name && User.Names && User.Gender) {
                if (User.Gender == "Erkek" && roller.erkekRolleri && roller.erkekRolleri.length > 0) {
                    await uye.roles.add(roller.erkekRolleri).catch(err => console.log("Erkek rolü verilemedi:", err))
                } else if (User.Gender == "Kadın" && roller.kadınRolleri && roller.kadınRolleri.length > 0) {
                    await uye.roles.add(roller.kadınRolleri).catch(err => console.log("Kadın rolü verilemedi:", err))
                } else if (roller.kayıtsızRolleri && roller.kayıtsızRolleri.length > 0) {
                    await uye.roles.add(roller.kayıtsızRolleri).catch(err => console.log("Kayıtsız rolü verilemedi:", err))
                }

                if (roller.tagRolü && uye.user.username.includes(ayarlar.tag)) {
                    await uye.roles.add(roller.tagRolü).catch(err => console.log("Tag rolü verilemedi:", err))
                }

                if (uye.manageable && res.OldNickname) {
                    await uye.setNickname(res.OldNickname).catch(err => console.log("Eski isim verilemedi:", err));
                }
            } else if (roller.kayıtsızRolleri && roller.kayıtsızRolleri.length > 0) {
                await uye.roles.add(roller.kayıtsızRolleri).catch(err => console.log("Kayıtsız rolü verilemedi:", err));
                if (uye.manageable) {
                    let ad = ayarlar.isimyas ? "İsim" : "Kayıtsız";
                    let yas = ayarlar.isimyas ? "Yaş" : "";
                    let bas = "";
                    if (ayarlar.type) {
                        if (uye.user.username.includes(ayarlar.tag)) {
                            bas = "";
                        } else if (ayarlar.tagsiz) {
                            bas = ayarlar.tagsiz + " ";
                        }
                    } else if (ayarlar.tagsızsistem && ayarlar.tagsiz) {
                        bas = ayarlar.tagsiz + " ";
                    }
                    let yeniKayitsizIsim = bas + ad;
                    if (ayarlar.isimyas && yas) yeniKayitsizIsim += " | " + yas;
                    await uye.setNickname(yeniKayitsizIsim).catch(err => console.log("Kayıtsız ismi verilemedi:", err));
                }
            }
        }
        let unUnderworldEmbed = new genEmbed().setDescription(`${uye} uyesinin sunucudaki ${res ? `\`#${res.No}\` ceza numaralı Underworld'ü` : `Underworld'ü`}, <t:${String(Date.now()).slice(0, 10)}:R> ${message.author} tarafından kaldırıldı.`).setFooter(`${message.guild.name ? `${message.guild.name}` : ''}`, message.guild.name ? message.guild.iconURL({}) : uye.avatarURL({}));
        sendLog({ guildID: message.guild.id, channelName: "underworld-log", content: { embeds: [unUnderworldEmbed] }, type: "embed" }).catch(() => { });
        await message.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${uye} üyesinin ${res ? `(\`#${res.No}\`) numaralı` : "sunucudaki"} **Underworld** cezası kaldırıldı!`, allowedMentions: { parse: [] } });
        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
        message.member.Leaders("ceza", 5, { type: "CEZA", user: uye.id })
        message.member.Leaders("sorun", 5, { type: "CEZA", user: uye.id })
        message.member.Leaders("criminal", 5, { type: "CEZA", user: uye.id })

    }
};