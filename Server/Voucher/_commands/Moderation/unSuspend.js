const { Client, Message, EmbedBuilder, PermissionFlagsBits } = require("discord.js"); const { ChannelType } = require("discord.js");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const Jail = require('../../../../Global/Databases/Schemas/Punitives.Jails');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const { genEmbed } = require("../../../../Global/Init/Embed");
const sendLog = require('../../../../Global/Functions/Logger.Helper');
module.exports = {
    Isim: "şüpheliçıkart",
    Komut: ["unsuspend", "unsuspect"],
    Kullanim: "şüpheliçıkart <@arven/ID> <Sebep>",
    Aciklama: "Belirtilen üye yeni bir hesapsa onu şüpheliden çıkartır.",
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
        if (!roller.jailHammer.some(oku => message.member.roles.cache.has(oku)) && !roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.altYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.yönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        let uye = message.mentions.members.first();
        if (!uye && args[0]) {
            try {
                uye = await message.guild.members.fetch(args[0]).catch(() => null);
            } catch (err) { }
        }
        if (!uye) return message.reply(cevaplar.üye).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (uye.user.bot) return message.reply(cevaplar.bot).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (message.author.id === uye.id) return message.reply(cevaplar.kendi).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (!uye.manageable) return message.reply(cevaplar.dokunulmaz).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (message.member.roles.highest.position <= uye.roles.highest.position) return message.reply(cevaplar.yetkiust).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        let cezakontrol = await Jail.findById(uye.id)
        if (cezakontrol) {
            message.channel.send(`${cevaplar.prefix} Belirtilen üye sistemsel tarafından cezalandırılmış, şüpheli çıkart komutu ile çıkartman münkün gözükmüyor.`).then(x => {
                setTimeout(() => {
                    x.delete()
                }, 7500);
            });
            const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal);
            message.react(iptalEmoji ? iptalEmoji.id : undefined)
            return;
        };
        let User = await Users.findOne({ _id: uye.id });
        if (!ayarlar.taglıalım && User && User.Name && User.Names && User.Gender) {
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
            if (uye && uye.manageable) await uye.setNickname(tagPrefix ? `${tagPrefix} ${User.Name}` : User.Name)
            if (User.Gender == "Erkek") await uye.setRoles(roller.erkekRolleri)
            if (User.Gender == "Kadın") await uye.setRoles(roller.kadınRolleri)
            if (User.Gender == "Kayıtsız") uye.setRoles(roller.kayıtsızRolleri)
            if (uye.user.username.includes(ayarlar.tag)) uye.roles.add(roller.tagRolü)
        } else {
            uye.setRoles(roller.kayıtsızRolleri)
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

            const nameSuffix = ayarlar.isimyas ? "İsim | Yaş" : "Kayıtsız";
            if (uye && uye.manageable) await uye.setNickname(tagPrefix ? `${tagPrefix} ${nameSuffix}` : nameSuffix)
        }
        let suphesizLogEmbed = new genEmbed().setDescription(`${uye} uyesinin şüpheli durumu <t:${String(Date.now()).slice(0, 10)}:R> ${message.member} tarafından kaldırıldı.`);
        sendLog({ guildID: message.guild.id, channelName: "şüpheli-log", content: { embeds: [suphesizLogEmbed] }, type: "embed" }).catch(() => { });

        await message.reply({ embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${uye} isimli üye şüpheli hesap konumundan çıkartıldı!`)] })
            .then(x => {
                setTimeout(() => {
                    x.delete()
                }, 7500);
            })
        if (uye) uye.send({ embeds: [new genEmbed().setAuthor({ name: uye.user.tag, iconURL: uye.user.displayAvatarURL({}) }).setDescription(`${uye.user.tag}, ${message.author} tarafından <t:${String(Date.now()).slice(0, 10)}:R> şüpheliden çıkartıldın.`)] }).catch(x => {

        });
        const onayEmoji = message.guild.emojiGöster(emojiler.Onay);
        message.react(onayEmoji ? onayEmoji.id : undefined)
    }
};