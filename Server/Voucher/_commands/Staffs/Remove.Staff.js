const { Client, Message, ButtonBuilder, ButtonStyle, ActionRowBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");
const Upstaff = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Sorumluluk = require('../../../../Global/Databases/Schemas/Plugins/Guild.Responsibility');
const { genEmbed } = require("../../../../Global/Init/Embed");
const sendLog = require('../../../../Global/Functions/Logger.Helper');

module.exports = {
    Isim: "yetkiçek",
    Komut: ["yçek", "ytçek", "yetkicek", "ycek"],
    Kullanim: "yetkiçek <@arven/ID>",
    Aciklama: "Belirlenen üyeyi komutu kullanan üyenin taglısı olarak belirler.",
    Kategori: "kurucu",
    Extend: true,

    /**
     * @param {Client} client 
     */
    onLoad: function (client) {
        // Bot yüklendiğinde yapılacak işlemler
    },

    /**
     * @param {Client} client 
     * @param {Message} message 
     * @param {Array<String>} args 
     */
    onRequest: async function (client, message, args) {
        let embed = new genEmbed();
        if (!roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator) && !roller.yükselticiRoller.some(x => message.member.roles.cache.has(x)))
            return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } })
                .then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

        let uye = message.mentions.members.first();
        if (!uye && args[0]) {
            try {
                uye = await message.guild.members.fetch(args[0]).catch(() => null);
            } catch (err) { }
        }
        if (!uye)
            return message.reply({ content: cevaplar.üye, allowedMentions: { parse: [] } })
                .then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (message.author.id === uye.id)
            return message.reply({ content: cevaplar.kendi, allowedMentions: { parse: [] } })
                .then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

        if (uye.roles.highest.position >= message.member.roles.highest.position) {
            return message.reply({ content: "Senin en yüksek rolün, bu kişinin en yüksek rolünden düşük veya eşit olduğu için yetkisini çekemezsin.", allowedMentions: { parse: [] } })
                .then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        }

        let kontrol = await Users.findOne({ _id: uye.id }) || { Staff: false };

        if (kontrol && kontrol.Staff) {
            // Kullanıcının yetkisini kaldırıyoruz.
            uye.removeStaff(uye.roles.cache, true);
        }

        // Tüm yetki rollerini kaldır (staff olsun ya da olmasın)
        let checkRoles = [];

        // Staff sistemindeki tüm rolleri topla
        var reload = require('require-reload')(require);
        let _statSystem = reload('../../../../Global/Plugins/Staff/Sources/_settings.js');

        if (_statSystem && _statSystem.staffs) {
            _statSystem.staffs.forEach(staff => {
                if (staff.rol) checkRoles.push(staff.rol);
                if (staff.exrol && Array.isArray(staff.exrol)) {
                    checkRoles.push(...staff.exrol);
                }
            });
        }

        // Yetki rollerini de ekle
        if (roller.Yetkiler && Array.isArray(roller.Yetkiler)) {
            checkRoles.push(...roller.Yetkiler);
        }

        // Alt yetki rolünü de ekle
        if (roller.altilkyetki) {
            checkRoles.push(roller.altilkyetki);
        }

        // Başlangıç yetki rolünü de ekle
        if (roller.başlangıçYetki) {
            checkRoles.push(roller.başlangıçYetki);
        }

        // Sorumluluk/Liderlik rollerini de ekle
        try {
            const sorumluluklar = await Sorumluluk.find({});
            if (sorumluluklar && sorumluluklar.length > 0) {
                for (const s of sorumluluklar) {
                    if (s.role) checkRoles.push(s.role);
                    if (s.leaders && Array.isArray(s.leaders)) {
                        checkRoles.push(...s.leaders);
                    }
                }
            }
        } catch (err) { }

        // Duplicate'leri kaldır
        checkRoles = [...new Set(checkRoles)];

        // Kullanıcının sahip olduğu yetki rollerini kaldır
        const rolesToRemove = uye.roles.cache.filter(role => checkRoles.includes(role.id));
        if (rolesToRemove.size > 0) {
            await uye.roles.remove(rolesToRemove);
        }

        // İsim güncelleme - yetki çekilince tag durumuna göre simge ekle
        if (uye && uye.manageable) {
            const hasNameTag = ayarlar.tag && uye.user.username.includes(ayarlar.tag);
            let hasPrimaryGuild = false;

            // Type açık + guildtag açık: İsminde tag VEYA primary guild varsa taglı, yoksa tagsız
            if (ayarlar.type && ayarlar.guildtag) {
                try {
                    const memberData = await client.rest.get(`/guilds/${uye.guild.id}/members/${uye.id}`);
                    const primaryGuildData = memberData?.user?.primary_guild || {};
                    const primaryGuildId = primaryGuildData.identity_guild_id || null;
                    const identityEnabled = primaryGuildData.identity_enabled ?? null;
                    hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
                } catch (err) { }

                // İkisinden biri varsa taglı simgesi
                if (hasNameTag || hasPrimaryGuild) {
                    if (ayarlar.tag) {
                        let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar.tag}|${ayarlar.tagsiz})+\\s*`), "");
                        uye.setNickname(`${ayarlar.tag} ${currentName}`.trim()).catch(err => { });
                    }
                } else {
                    // İkisi de yoksa tagsız simgesi
                    if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                        let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar.tag}|${ayarlar.tagsiz})+\\s*`), "");
                        uye.setNickname(`${ayarlar.tagsiz} ${currentName}`.trim()).catch(err => { });
                    }
                }
            }
            // Type açık + guildtag kapalı: İsminde tag varsa taglı, yoksa tagsız
            else if (ayarlar.type && !ayarlar.guildtag) {
                if (hasNameTag) {
                    if (ayarlar.tag) {
                        let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar.tag}|${ayarlar.tagsiz})+\\s*`), "");
                        uye.setNickname(`${ayarlar.tag} ${currentName}`.trim()).catch(err => { });
                    }
                } else {
                    if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                        let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar.tag}|${ayarlar.tagsiz})+\\s*`), "");
                        uye.setNickname(`${ayarlar.tagsiz} ${currentName}`.trim()).catch(err => { });
                    }
                }
            }
            // Type kapalı + guildtag açık: Primary guild varsa taglı, yoksa tagsız
            else if (!ayarlar.type && ayarlar.guildtag) {
                try {
                    const memberData = await client.rest.get(`/guilds/${uye.guild.id}/members/${uye.id}`);
                    const primaryGuildData = memberData?.user?.primary_guild || {};
                    const primaryGuildId = primaryGuildData.identity_guild_id || null;
                    const identityEnabled = primaryGuildData.identity_enabled ?? null;
                    hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
                } catch (err) { }

                if (hasPrimaryGuild) {
                    // Primary guild varsa taglı simgesi
                    if (ayarlar.tag) {
                        let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar.tag}|${ayarlar.tagsiz})+\\s*`), "");
                        uye.setNickname(`${ayarlar.tag} ${currentName}`.trim()).catch(err => { });
                    }
                } else {
                    // Primary guild yoksa tagsız simgesi
                    if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                        let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar.tag}|${ayarlar.tagsiz})+\\s*`), "");
                        uye.setNickname(`${ayarlar.tagsiz} ${currentName}`.trim()).catch(err => { });
                    }
                }
            }
            // Type kapalı + guildtag kapalı: Tagsız simgesi
            else if (!ayarlar.type && !ayarlar.guildtag) {
                if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                    let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar.tag}|${ayarlar.tagsiz})+\\s*`), "");
                    uye.setNickname(`${ayarlar.tagsiz} ${currentName}`.trim()).catch(err => { });
                }
            }
        }

        await Users.updateOne({ _id: uye.id }, {
            $push: {
                "StaffLogs": {
                    Date: Date.now(),
                    Process: "ÇEKİLDİ",
                    Role: uye.roles.hoist ? uye.roles.hoist.id : roller.başlangıçYetki,
                    Author: message.member.id
                }
            }
        }, { upsert: true });

        let yetkiliLogEmbed = embed.setDescription(`${message.author} isimli yetkili, ${uye.toString()} isimli üyenin \`${tarihsel(Date.now())}\` tarihinde yetkisini aldı!`);
        sendLog({ guildID: message.guild.id, channelName: "yetki-çek-log", content: { embeds: [yetkiliLogEmbed] }, type: "embed" }).catch(() => { });

        message.reply({
            embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${uye.toString()} isimli üyenin yetkisi alındı.`)],
            allowedMentions: { parse: [] }
        })
            .then(x => {
                message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined);
                setTimeout(() => {
                    x.delete();
                }, 7500);
            });
    }
};
