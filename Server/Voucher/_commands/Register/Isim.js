const { Client, Message, PermissionFlagsBits, ChannelType, SectionBuilder, TextDisplayBuilder, ContainerBuilder, ThumbnailBuilder, MessageFlags } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const sendLog = require('../../../../Global/Functions/Logger.Helper');

module.exports = {
    Isim: "isim",
    Komut: ["i", "nick"],
    Kullanim: "isim <@arven/ID> <İsim/Nick>",
    Aciklama: "Belirtilen üyenin ismini ve yaşını güncellemek için kullanılır.",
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
        //if(!ayarlar.tag) return message.reply(cevaplar.ayarlamayok).then(s => setTimeout(() => s.delete().catch(err => {}), 5000));
        let uye = message.mentions.members.first();
        if (!uye && args[0]) {
            try {
                uye = await message.guild.members.fetch(args[0]).catch(() => null);
            } catch (err) { }
        }
        if (!roller.teyitciRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.yönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.altYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (!uye) return message.reply({ content: cevaplar.üye, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (message.author.id === uye.id) {
            const isBooster = (roller.boosterRolü && message.member.roles.cache.has(roller.boosterRolü)) || message.member.premiumSince;
            if (!isBooster) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Kendi ismini değiştirmek için sunucu booster'ı olman gerekiyor!`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete() }, 7500));
        }
        if (uye.user.bot) return message.reply({ content: cevaplar.bot, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (!uye.manageable) return message.reply({ content: cevaplar.dokunulmaz, allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete() }, 7500))
        if (message.member.roles.highest.position <= uye.roles.highest.position) return message.reply({ content: cevaplar.yetkiust, allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete() }, 7500))
        args = args.filter(a => a !== "" && a !== " ").splice(1);
        let setName;
        let isim = args.filter(arg => isNaN(arg)).map(arg => arg.charAt(0).replace('i', "İ").toUpperCase() + arg.slice(1)).join(" ");
        if (!isim) return message.reply({ content: cevaplar.argümandoldur, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        let yas = args.filter(arg => !isNaN(arg))[0] || undefined;
        const canEnterAge = message.member.permissions.has(PermissionFlagsBits.Administrator) ||
            (roller.kurucuRolleri && roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) ||
            (roller.üstYönetimRolleri && roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku))) ||
            (roller.yönetimRolleri && roller.yönetimRolleri.some(oku => message.member.roles.cache.has(oku))) ||
            (ayarlar.staff && ayarlar.staff.includes(message.member.id));
        if (ayarlar.isimyas && !yas && !canEnterAge) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Yaşsız isim değiştirebilmek için yeterli yetkiniz bulunmuyor!`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (ayarlar.isimyas && yas < ayarlar.minYaş) return message.reply({ content: cevaplar.yetersizyaş, allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete() }, 7500))
        if (ayarlar.isimyas && yas) {
            setName = `${isim} | ${yas}`;
        } else {
            setName = `${isim}`;
        }
        // Çifte işlem yapılmasını önlemek için setNickname çağrısını kaldırıyoruz
        // uye.setNickname(`${ayarlar.type ? uye.user.username.includes(ayarlar.tag) ? ayarlar.tag + " " : (ayarlar.tagsiz ? ayarlar.tagsiz + " " : (ayarlar.tag || "")) : (!ayarlar.type && ayarlar.Tagsızsistem && ayarlar.tagsiz ? ayarlar.tagsiz + " " : ``)}${setName}`).catch(err => message.channel.send(cevaplar.isimapi));
        var filter = msj => msj.author.id === message.author.id && msj.author.id !== client.user.id;
        let isimveri = await Users.findById(uye.id) || { Names: [] };
        let filteredNames = isimveri.Names ? isimveri.Names.filter(value => value.State) : [];
        let validNamesCount = filteredNames.length;

        let isimListesi = filteredNames.length > 0
            ? filteredNames
                .sort((a, b) => (b.Date || 0) - (a.Date || 0))
                .slice(0, 10)
                .map((value, index) => {
                    let kayitEden = value.Staff ? `<@${value.Staff}>` : "Yapay Zeka";
                    let tarih = value.Date ? `<t:${String(value.Date).slice(0, 10)}:R>` : "";

                    // State'te roller varsa (ID'ler varsa) "Kayıt" yaz, yoksa olduğu gibi göster
                    let durum = value.State || "Kayıt";
                    if (durum.includes(",") || /^\d+$/.test(durum)) {
                        durum = "Kayıt";
                    }

                    return `\`${index + 1}.\` **${value.Name}** - ${kayitEden} (${durum}) ${tarih}`;
                })
            : [];

        uye.Rename(`${setName}`, message.member, "İsim Güncelleme");

        let isimLogEmbed = new genEmbed().setDescription(`${uye} isimli üyenin ismi ${message.member} tarafından \`${tarihsel(Date.now())}\` tarihinde "${setName}" olarak güncellendi.`);
        sendLog({ guildID: message.guild.id, channelName: "isim-log", content: { embeds: [isimLogEmbed] }, type: "embed" }).catch(() => { });

        // V2 Components ile tasarım
        let content = `${message.guild.emojiGöster(emojiler.Onay)} ${uye} üyesinin ismi **"${setName}"** olarak değiştirildi.\n\n`;

        if (validNamesCount > 0) {
            content += `**${message.guild.emojiGöster(emojiler.Stat)} İsim Geçmişi (Son ${Math.min(10, validNamesCount)}/${validNamesCount})**\n`;
            content += isimListesi.join("\n");
            content += `\n\n${message.guild.emojiGöster(emojiler.info)} Tüm kayıtları görmek için \`${sistem.botSettings.Prefixs[0]}isimler ${uye.id}\` komutunu kullanabilirsiniz.`;
        } else {
            content += `**${message.guild.emojiGöster(emojiler.info)} İsim Geçmişi**\nHenüz geçmiş kayıt bulunmuyor.`;
        }

        const isimSection = new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(content)
            )
            .setThumbnailAccessory(
                new ThumbnailBuilder({
                    media: {
                        url: uye.user.avatarURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
                    }
                })
            );

        const isimContainer = new ContainerBuilder()
            .addSectionComponents(isimSection);

        message.reply({
            components: [isimContainer],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        }).then(msg => {
            const _em = message.guild.emojiGöster(emojiler.Onay); if (_em?.id) message.react(_em.id).catch(() => { });
        });

    }
};

