const { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");
const Stats = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats')
const Invites = require('../../../../Global/Databases/Schemas/Global.Guild.Invites');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Upstaff = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs');

const moment = require('moment');
const { genEmbed } = require("../../../../Global/Init/Embed");
const sendLog = require('../../../../Global/Functions/Logger.Helper');
module.exports = {
    Isim: "yükselt",
    Komut: ["yukselt"],
    Kullanim: "yükselt <@arven/ID>",
    Aciklama: "Belirlenen yetkilinin sunucu içerisinde ki bilgileri gösterir ve yükseltir düşürür.",
    Kategori: "stat",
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
        let embed = new genEmbed()
        if (!roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator) && !roller.limitliYükselticiRolleri.some(x => message.member.roles.cache.has(x)) && !roller.yükselticiRoller.some(x => message.member.roles.cache.has(x))) return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        let kullanıcı = message.mentions.users.first();
        if (!kullanıcı && args[0]) {
            try {
                const fetchedMember = await message.guild.members.fetch(args[0]).catch(() => null);
                if (fetchedMember) kullanıcı = fetchedMember.user;
            } catch (err) { }
        }
        if (!kullanıcı) return message.reply({ content: cevaplar.üye, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        let uye = message.guild.members.cache.get(kullanıcı.id);
        if (!uye) {
            try {
                uye = await message.guild.members.fetch(kullanıcı.id).catch(() => null);
            } catch (err) { }
        }
        if (!uye) return message.reply({ content: cevaplar.üye, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (uye.id === message.member.id) return message.reply({ content: cevaplar.kendi, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (roller.kayıtsızRolleri.some(x => uye.roles.cache.has(x))) return message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);

        // Tag/Badge kontrolü
        const hasNameTag = ayarlar.tag && uye.user.username.includes(ayarlar.tag);
        let hasPrimaryGuild = false;
        try {
            const memberData = await client.rest.get(`/guilds/${message.guild.id}/members/${uye.id}`);
            const primaryGuildData = memberData?.user?.primary_guild || {};
            const primaryGuildId = primaryGuildData.identity_guild_id || null;
            const identityEnabled = primaryGuildData.identity_enabled ?? null;
            hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
        } catch (err) { }

        if (ayarlar.yetkiliTaglıAlım === true) {
            if (ayarlar.type && ayarlar.guildtag) {
                if (!(hasNameTag || hasPrimaryGuild)) {
                    return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Belirtilen kullanıcının isminde **${ayarlar.tag}** bulunmamakta veya guild badge Bulunamadı!`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
                }
            } else if (ayarlar.type && !ayarlar.guildtag) {
                if (!hasNameTag) {
                    return message.reply({ content: cevaplar.taglıalım, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
                }
            } else if (!ayarlar.type && ayarlar.guildtag) {
                if (!hasPrimaryGuild) {
                    return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Belirlenen üyenin guild badge (primary guild) bulunmamakta!`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
                }
            }
        }
        if ((ayarlar && ayarlar.yetkiliYasaklıTag) && ayarlar.yetkiliYasaklıTag.filter(x => x != ayarlar.tag).some(x => uye.user.username.includes(x))) return message.reply({
            content: `Belirtilen üyenin üzerinde bir tag bulunmakta! Bu nedenden dolayı yetki işlemine devam edilemiyor. ${cevaplar.prefix}`,
            allowedMentions: { parse: [] }
        }).then(x => {
            setTimeout(() => {
                x.delete().catch(err => { })
            }, 7500);
        })
        let Upstaffs = await Upstaff.findOne({ _id: uye.id })
        if (!Upstaffs) {
            message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
        } else {
            let yetkiBilgisi = _statSystem.staffs[_statSystem.staffs.indexOf(_statSystem.staffs.find(x => uye.roles.cache.has(x.rol)))]
            let rolBul = _statSystem.staffs[_statSystem.staffs.indexOf(yetkiBilgisi) + 1];
            if (!rolBul) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} ${uye} isimli üye son yetkiye ulaştığı için yükseltme işlemi yapılamaz.`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(err => { }), 5000))
            if (rolBul.No > ayarlar.yükseltimSınırı && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator) && !roller.yükselticiRoller.some(x => message.member.roles.cache.has(x)) && roller.limitliYükselticiRolleri.some(x => message.member.roles.cache.has(x))) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} ${uye}, isimli üyeyi en fazla şuan ki yetkiye kadar yükseltebilirsin.`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => {
                x.delete().catch(err => { })
            }, 7500))
            if (Upstaffs && !Upstaffs.StaffGiveAdmin) await Users.updateOne({ _id: uye.id }, { $set: { "StaffGiveAdmin": message.member.id } }, { upsert: true })
            // Herkes normal yetkili olarak işaretlenir (puanla yükselme için)
            await Upstaff.updateOne({ _id: uye.id }, { $set: { "Yönetim": false } }, { upsert: true })
            await Upstaff.updateOne({ _id: uye.id }, { $set: { "Rolde": Date.now() } }, { upsert: true })
            let newRoles = []
            uye.roles.cache.filter(x => yetkiBilgisi.rol !== x.id && !yetkiBilgisi.exrol.includes(x.id)).map(x => newRoles.push(x.id))
            if (rolBul && rolBul.rol) {
                newRoles.push(rolBul.rol)
                if (rolBul.exrol && rolBul.exrol.length >= 1) newRoles.push(...rolBul.exrol)
            }
            uye.roles.set(newRoles)
            await Users.updateOne({ _id: uye.id }, {
                $push: {
                    "StaffLogs": {
                        Date: Date.now(),
                        Process: "YÜKSELTİLME",
                        Role: rolBul ? rolBul.rol : roller.başlangıçYetki,
                        Author: message.member.id
                    }
                }
            }, { upsert: true })

            await Upstaff.updateOne({ _id: uye.id }, {
                $set: {
                    "Mission": {
                        Tagged: 0,
                        Register: 0,
                        Invite: 0,
                        Staff: 0,
                        Sorumluluk: 0,
                        CompletedSorumluluk: false,
                        completedMission: 0,
                        CompletedStaff: false,
                        CompletedInvite: false,
                        CompletedAllVoice: false,
                        CompletedPublicVoice: false,
                        CompletedTagged: false,
                        CompletedRegister: false,
                    }
                }
            }, { upsert: true });
            let terfiEmbed = embed.setDescription(`${message.member} yöneticisi, ${uye} isimli üyeyi ${message.guild.roles.cache.get(rolBul.rol)} isimli rolüne yükseltti.`).setFooter({ text: `bu işlem veritabanında kayıtlı kalır.` });
            sendLog({ guildID: message.guild.id, channelName: "terfi-log", content: { embeds: [terfiEmbed] }, type: "embed" }).catch(() => { });
            await Stats.updateOne({ guildID: sistem.SERVER.ID, userID: uye.id }, { $set: { "taskVoiceStats": new Map(), "upstaffVoiceStats": new Map(), "upstaffChatStats": new Map(), "upstaffStreamingStats": 0 } }, { upsert: true })
            await Upstaff.updateOne({ _id: uye.id }, { $set: { "Point": 0, "staffNo": Number(rolBul.No) + Number(1), "staffExNo": rolBul.No, "Yetkili": 0, "Görev": 0, "Invite": 0, "Tag": 0, "Register": 0, "Ses": new Map(), "Mesaj": 0, "Bonus": 0, "Toplantı": 0, "Etkinlik": 0, "Responsibilitys": {} } }, { upsert: true });
            message.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${uye} isimli yetkili, \`${message.guild.roles.cache.get(rolBul.rol).name}\` rolüne yükseltildi.`, allowedMentions: { parse: [] } }).then(x => {
                setTimeout(() => {
                    x.delete().catch(err => { })
                }, 7500);
                message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
            })





        }

    }
};

