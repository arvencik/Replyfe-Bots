const Kullanici = require('../../../../Global/Databases/Schemas/Client.Users');
const { genEmbed } = require('../../../../Global/Init/Embed');
const { PermissionFlagsBits } = require('discord.js');
const { checkLimit } = require('../../../../Global/Functions/Limit.Manager');
const sendLog = require('../../../../Global/Functions/Logger.Helper');

module.exports = {
    Isim: "kayıtsız",
    Komut: ["unregistered", "kayitsizyap", "kayitsiz", "ks"],
    Kullanim: "kayıtsız <@arven/ID> <Sebep>",
    Aciklama: "Belirlenen üyeyi kayıtsız üye olarak belirler.",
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
        let uye = message.mentions.members.first();
        if (!uye && args[0]) {
            try {
                uye = await message.guild.members.fetch(args[0]).catch(() => null);
            } catch (err) { }
        }
        if (!roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.yönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

        if (!(await checkLimit(message.member.id, "kayıtsızLimit", message))) return message.reply({ content: cevaplar.bokyolu, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 7500));

        if (!uye) return message.reply({ content: cevaplar.üye, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (message.author.id === uye.id) return message.reply({ content: cevaplar.kendi, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (uye.user.bot) return message.reply({ content: cevaplar.bot, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (!uye.manageable) return message.reply({ content: cevaplar.dokunulmaz, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (message.member.roles.highest.position <= uye.roles.highest.position) return message.reply({ content: cevaplar.yetkiust, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (roller.kayıtsızRolleri.some(x => uye.roles.cache.has(x))) return message.reply({ content: cevaplar.kayıtsız, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        let sebep = args.splice(1).join(" ") || "Sebep belirtilmedi";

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

        let data = await Kullanici.findOne({ _id: uye.id });
        const oldName = (data && data.Name) ? data.Name : (ayarlar.isimyas ? "İsim | Yaş" : "Kayıtsız");

        await uye.setNickname(tagPrefix ? `${tagPrefix} ${oldName}` : oldName);
        uye.setRoles(roller.kayıtsızRolleri)
        if (uye.voice.channel) uye.voice.disconnect()
        if (data && data.Name) await Kullanici.updateOne({ _id: uye.id }, { $set: { "Gender": "Kayıtsız" } }, { upsert: true })
        uye.Delete()
        uye.removeStaff()
        let kayıtsızLogEmbed = new genEmbed().setDescription(`${uye} (\`${uye.user.tag}\`) isimli üye ${message.member} tarafından <t:${String(Date.now()).slice(0, 10)}:R> **${sebep}** nedeniyle \`${message.guild.name}\` sunucusunda kayıtsız üye olarak belirlendi.`);
        sendLog({ guildID: message.guild.id, channelName: "kayıtsız-log", content: { embeds: [kayıtsızLogEmbed] }, type: "embed" }).catch(() => { });
        message.reply({ embeds: [new genEmbed().setDescription(`${uye} (\`${uye.user.tag}\`) ${message.member} tarafından \`${sebep}\` sebebi ile <t:${String(Date.now()).slice(0, 10)}:R> kayıtsıza atıldı.`)], allowedMentions: { parse: [] } }).catch(x => {
        })

        const _em = message.guild.emojiGöster(emojiler.Onay); if (_em?.id) message.react(_em.id).catch(() => { })
    }
};