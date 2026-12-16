const { Client, Message, ButtonBuilder, ButtonStyle, ActionRowBuilder, PermissionFlagsBits } = require("discord.js"); const { ChannelType } = require("discord.js");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const { genEmbed } = require('../../../../Global/Init/Embed');
const KadinCommand = require('./Kadin');
const { rozetTrack } = require('../Staffs/Rozet');
module.exports = {
    Isim: "erkek",
    Komut: ["e", "er"],
    Kullanim: "erkek Arven  <isim/nick>",
    Aciklama: "Belirtilen üye sunucuda kayıtsız bir üye ise kayıt etmek için kullanılır.",
    Kategori: "teyit",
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
        if (ayarlar.dugmeliKayit) {
            return KadinCommand.onRequest(client, message, args);
        }
        let regPanelEmbed = new genEmbed();
        let uye = message.mentions.members.first();
        if (!uye && args[0]) {
            try {
                uye = await message.guild.members.fetch(args[0]).catch(() => null);
            } catch (err) { }
        }
        if (!roller.teyitciRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (!uye) return message.reply({ content: cevaplar.üye, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        // Paralel sorgu - lean() ile
        const [uyarısıVar, kayitYasakliVar] = await Promise.all([
            Punitives.findOne({ Member: uye.id, Type: "Uyarılma" }).lean(),
            Punitives.findOne({ Member: uye.id, Type: "Kayıt Yasaklı", Active: true }).lean()
        ]);
        if (kayitYasakliVar) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu üye **Kayıt Yasaklı** olduğundan kayıt işlemi yapılamaz.`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (message.author.id === uye.id) return message.reply({ content: cevaplar.kendi, allowedMentions: { parse: [] } }).then(x => { setTimeout(() => { x.delete() }, 5000) })
        if (uye.user.bot) return message.reply({ content: cevaplar.bot, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (!uye.manageable) return message.reply({ content: cevaplar.dokunulmaz, allowedMentions: { parse: [] } }).then(x => { setTimeout(() => { x.delete().catch(err => { }) }, 5000) })
        if (roller.erkekRolleri.some(x => uye.roles.cache.has(x))) return message.reply({ content: cevaplar.kayıtlı, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (roller.kadınRolleri.some(x => uye.roles.cache.has(x))) return message.reply({ content: cevaplar.kayıtlı, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (message.member.roles.highest.position <= uye.roles.highest.position) return message.reply({ content: cevaplar.yetkiust, allowedMentions: { parse: [] } }).then(x => { setTimeout(() => { x.delete().catch(err => { }) }, 5000) })
        if (ayarlar.taglıalım && ayarlar.taglıalım != false && !uye.user.username.includes(ayarlar.tag) && !uye.roles.cache.has(roller.boosterRolü) && !uye.roles.cache.has(roller.vipRolü) && !message.member.permissions.has(PermissionFlagsBits.Administrator) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) return message.reply({ content: cevaplar.taglıalım, allowedMentions: { parse: [] } }).then(x => { setTimeout(() => { x.delete().catch(err => { }) }, 5000) })
        if (ayarlar.teyitZorunlu && !uye.voice.channel && !uye.roles.cache.has(roller.boosterRolü) && !uye.roles.cache.has(roller.vipRolü) && !message.member.permissions.has(PermissionFlagsBits.Administrator) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) return message.reply({ embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} **${ayarlar.serverName}** sunucusunda **Ses Teyit** zorunluluğu bulunduğundan dolayı ${uye} isimli üyenin kayıt işlemi \`${tarihsel(Date.now())}\` tarihinde iptal edildi.`).setFooter({ text: `Belirtilen üyenin seste bulunmasıyla, iconURL: tekrardan teyit alınabilir.` })], allowedMentions: { parse: [] } }).then(x => {
            const _em = message.guild.emojiGöster(emojiler.Iptal); if (_em?.id) message.react(_em.id).catch(() => { })
            setTimeout(() => {
                x.delete().catch(err => { })
            }, 15000);
        })
        if (Date.now() - uye.user.createdTimestamp < 1000 * 60 * 60 * 24 * 7 && !message.member.permissions.has(PermissionFlagsBits.Administrator) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku))) return message.reply({ content: cevaplar.yenihesap, allowedMentions: { parse: [] } }).then(x => { setTimeout(() => { x.delete() }, 5000) })
        if (uye.roles.cache.has(roller.şüpheliRolü) && uye.roles.cache.has(roller.jailRolü) && uye.roles.cache.has(roller.underworldRolü) && uye.roles.cache.has(roller.yasaklıTagRolü) && !message.member.permissions.has(PermissionFlagsBits.Administrator) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) return message.reply({ content: cevaplar.cezaliüye, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(err => { }), 5000))
        args = args.filter(a => a !== "" && a !== " ").splice(1);
        let setName;
        let isim = args.filter(arg => isNaN(arg)).map(arg => arg.charAt(0).replace('i', "İ").toUpperCase() + arg.slice(1)).join(" ");
        if (!isim) return message.reply({ content: cevaplar.argümandoldur, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        let yaş = args.filter(arg => !isNaN(arg))[0] || undefined;
        const canSkipAge = message.member.permissions.has(PermissionFlagsBits.Administrator) ||
            (roller.kurucuRolleri && roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)));
        if (ayarlar.isimyas && !yaş && !canSkipAge) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Yaş bilgisi zorunludur! Kullanım: .e @arven isim yaş`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (ayarlar.isimyas && yaş && yaş < ayarlar.minYaş) return message.reply({ content: cevaplar.yetersizyaş, allowedMentions: { parse: [] } }).then(x => { setTimeout(() => { x.delete() }, 5000) })
        if (ayarlar.isimyas && yaş) {
            setName = `${isim} | ${yaş}`;
        } else {
            setName = `${isim}`;
        }
        let cezaPuanı = await uye.cezaPuan()
        if (cezaPuanı >= 100 && !message.member.permissions.has(PermissionFlagsBits.Administrator) && (roller.sorunÇözmeciler && !roller.sorunÇözmeciler.some(x => message.member.roles.cache.has(x))) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) return message.reply({
            embeds: [new genEmbed().setDescription(`Belirlenen ${uye} isimli üyenin ceza puanı 100'ün üzerinde olduğu için kayıt işlemi alınamıyor. 
Bir itirazınız var ise ${roller.sorunÇözmeciler ? roller.sorunÇözmeciler.filter(x => message.guild.roles.cache.has(x)).map(x => message.guild.roles.cache.get(x)).join(", ") : roller.altYönetimRolleri.filter(x => message.guild.roles.cache.has(x)).map(x => message.guild.roles.cache.get(x)).join(", ")} rolü ve üstündeki rollerden herhangi bir yetkiliye ulaşınız ve durumu onlara da anlatınız.`)],
            allowedMentions: { parse: [] }
        }).then(x => {
            const _em = message.guild.emojiGöster(emojiler.Iptal); if (_em?.id) message.react(_em.id).catch(() => { })
            setTimeout(() => {
                x.delete().catch(err => { })
            }, 15000)
        })
        await message.reply({ embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${uye} isimli üye **Erkek** olarak kayıt edildi.`)], components: [], allowedMentions: { parse: [] } }).then(x => {
            setTimeout(() => {
                x.delete()
            }, 10000);
        })
        // Yeni tag mantığı ile isim prefix'i al
        let tagPrefix = "";
        if (ayarlar.type) {
            if (!ayarlar.tag) {
                if (ayarlar.tagsiz) tagPrefix = ayarlar.tagsiz;
            } else {
                const hasTagInUsername = uye.user.username.includes(ayarlar.tag);
                const hasTagRole = roller.tagRolü && uye.roles.cache.has(roller.tagRolü);
                let hasPrimaryGuild = false;
                if (ayarlar.guildtag) {
                    try {
                        const memberData = await client.rest.get(`/guilds/${uye.guild.id}/members/${uye.id}`);
                        const primaryGuildData = memberData?.user?.primary_guild || {};
                        const primaryGuildId = primaryGuildData.identity_guild_id || null;
                        const identityEnabled = primaryGuildData.identity_enabled ?? null;
                        hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
                    } catch (err) { }
                }
                if (hasTagInUsername || hasTagRole || hasPrimaryGuild) {
                    tagPrefix = ayarlar.tag;
                } else if (ayarlar.tagsiz) {
                    tagPrefix = ayarlar.tagsiz;
                }
            }
        } else {
            let hasPrimaryGuild = false;
            if (ayarlar.guildtag) {
                try {
                    const memberData = await client.rest.get(`/guilds/${uye.guild.id}/members/${uye.id}`);
                    const primaryGuildData = memberData?.user?.primary_guild || {};
                    const primaryGuildId = primaryGuildData.identity_guild_id || null;
                    const identityEnabled = primaryGuildData.identity_enabled ?? null;
                    hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
                } catch (err) { }
            }
            if (hasPrimaryGuild) {
                tagPrefix = ayarlar.tag || "";
            } else if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                tagPrefix = ayarlar.tagsiz;
            }
        }
        // Kayıt işlemleri - paralel
        await Promise.all([
            uye.setNickname(tagPrefix ? `${tagPrefix} ${setName}` : setName).catch(() => { }),
            uye.Register(`${setName}`, "Erkek", message.member, yaş)
        ]);
        client.Upstaffs.addPoint(message.member.id, _statSystem.points.record, "Kayıt")
        rozetTrack(message.member.id, message.guild, 'kayit', 1).catch(() => { });
        const _em = message.guild.emojiGöster(emojiler.Onay); if (_em?.id) message.react(_em.id).catch(() => { })
    }
};

