const { Client, Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, PermissionFlagsBits, MessageFlags, TextDisplayBuilder, ContainerBuilder, SectionBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize } = require("discord.js"); const { ChannelType } = require("discord.js");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const moment = require("moment");
const { genEmbed } = require("../../../../Global/Init/Embed");
require("moment-duration-format");
const Spotify = require('../../../../Global/Plugins/Spotify/_index')
const Seens = require('../../../../Global/Databases/Schemas/Guild.Users.Seens');
const { Classic } = require("musicard");
module.exports = {
  Isim: "profil",
  Komut: ["me", "info"],
  Kullanim: "profil <@arven/ID>",
  Aciklama: "Belirlenen kişinin veya kullanan kişinin sunucu içerisindeki detaylarını ve discord içerisindeki bilgilerini aktarır.",
  Kategori: "diğer",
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
    let kullanici = message.mentions.users.first() || (args[0] ? await message.guild.members.fetch(args[0]).catch(() => null)?.user : null) || message.member.user;
    if (!kullanici) return message.reply({ content: cevaplar.üyeyok, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    let uye = message.mentions.members.first() || (args[0] ? await message.guild.members.fetch(args[0]).catch(() => null) : null) || message.member
    if (!uye) return message.reply({ content: cevaplar.üyeyok, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    if (kullanici.bot) return message.reply({ content: cevaplar.bot, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    uye = message.guild.members.cache.get(kullanici.id) || await message.guild.members.fetch(kullanici.id).catch(() => null)
    if (!uye) return message.reply({ content: cevaplar.üyeyok, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    kullanici = uye


    let SonGörülme = await Seens.findOne({ userID: kullanici.id })

    let yetkiliKullanim = await Users.findOne({ _id: uye.id })
    let cezapuanoku = await (message.guild.members.cache.get(uye.id) || await message.guild.members.fetch(uye.id).catch(() => null))?.cezaPuan() || 0
    let platform = { web: '`İnternet Tarayıcısı` `🌍`', desktop: '`PC (App)` `💻`', mobile: '`Mobil` `📱`' }
    let bilgi;
    let uyesesdurum;
    let yetkiliDurum;
    let obj;
    if (uye.presence && uye.presence.status !== 'offline') { bilgi = `${message.guild.emojiGöster(emojiler.miniicon)}  Bağlandığı Cihaz: ${platform[Object.keys(uye.presence.clientStatus)[0]]}` } else { bilgi = '`•` Bağlandığı Cihaz: Çevrimdışı `🔻`' }
    let takipçi = yetkiliKullanim.Follower ? yetkiliKullanim.Follower.filter(x => message.guild.members.cache.get(x)).length : 0
    let arkadaşş = yetkiliKullanim.Friends ? yetkiliKullanim.Friends.filter(x => message.guild.members.cache.get(x)).length : 0
    let goruntulenme = yetkiliKullanim.Views || 0
    let begeni = yetkiliKullanim.Likes ? yetkiliKullanim.Likes.filter(x => message.guild.members.cache.get(x)).length : 0
    let takipçiPuan = Number(takipçi * 3.5) + Number(arkadaşş * 2.5) + Number(begeni * 1) + Number(goruntulenme / 200)
    let rozetler = []
    if (uye.id == message.guild.ownerId) rozetler.push("guild_owner")
    if (uye.user.username == "wortex" && uye.user.discriminator == "0001") {
      rozetler.push("staffscik", "dev", "bughunter")
    }
    if (roller.Yetkiler && roller.Yetkiler.some(x => uye.roles.cache.has(x))) rozetler.push("shield")
    if (ayarlar.type && uye.user.username.includes(ayarlar.tag)) rozetler.push(emojiler.Tag)
    if (roller.haftaninBirinciRolü && message.guild.roles.cache.has(roller.haftaninBirinciRolü) && uye.roles.cache.has(roller.haftaninBirinciRolü)) rozetler.push("a_top")
    if (roller.vipRolü && message.guild.roles.cache.has(roller.vipRolü) && uye.roles.cache.has(roller.vipRolü)) rozetler.push("a_vip")
    if (roller.boosterRolü && message.guild.roles.cache.has(roller.boosterRolü) && uye.roles.cache.has(roller.boosterRolü)) rozetler.push("a_booster")
    if (takipçiPuan > 2 && takipçiPuan < 18) rozetler.push("a_one")
    if (takipçiPuan > 17 && takipçiPuan < 35) rozetler.push("a_two")
    if (takipçiPuan > 34 && takipçiPuan < 60) rozetler.push("a_three")
    if (takipçiPuan > 60 && takipçiPuan < 100) rozetler.push("a_four")
    if (takipçiPuan > 100 && takipçiPuan < 200) rozetler.push("a_five")
    if (takipçiPuan > 200 && takipçiPuan < 400) rozetler.push("a_six")
    if (takipçiPuan > 400 && takipçiPuan < 800) rozetler.push("a_seven")
    if (takipçiPuan > 800 && takipçiPuan < 1600) rozetler.push("a_eight")
    if (takipçiPuan > 1600 && takipçiPuan < 3200) rozetler.push("a_nine")
    if (takipçiPuan > 3200) rozetler.push("a_ten")





    const embed = new genEmbed().setAuthor({ name: kullanici.user.displayName || kullanici.user.username, iconURL: kullanici.user.avatarURL({ size: 2048 }) }).setThumbnail(kullanici.user.avatarURL({ size: 2048 }))
      .addFields(
        {
          name: `${message.guild.emojiGöster(emojiler.uyeEmojiID)} **Kullanıcı Bilgisi**`,
          value: `${yetkiliKullanim ? `${yetkiliKullanim.Biography ? `${message.guild.emojiGöster(emojiler.miniicon)}  Biyografi: ** ${yetkiliKullanim.Biography} **\n` : ""}` : ``}${message.guild.emojiGöster(emojiler.miniicon)} Rozetler: ${rozetler.length > 0 ? rozetler.map(x => message.guild.emojiGöster(x)).join(", ") : "**` Rozet Bulunamadı! `**"}
${message.guild.emojiGöster(emojiler.miniicon)}  Profil: ${kullanici}
${message.guild.emojiGöster(emojiler.miniicon)}  ID: **${kullanici.id}**
${message.guild.emojiGöster(emojiler.miniicon)}  Oluşturulma Tarihi: <t:${Number(String(Date.parse(kullanici.user.createdAt)).substring(0, 10))}:R>
${bilgi}
${message.guild.emojiGöster(emojiler.miniicon)}  Ceza Puanı: **${cezapuanoku}**
${message.guild.emojiGöster(emojiler.miniicon)}  Katılma Tarihi: <t:${Number(String(Date.parse(uye.joinedAt)).substring(0, 10))}:R>
${message.guild.emojiGöster(emojiler.miniicon)}  Katılım Sırası: **${(message.guild.members.cache.filter(a => a.joinedTimestamp <= uye.joinedTimestamp).size).toLocaleString()}/${(message.guild.memberCount).toLocaleString()}**
${message.guild.emojiGöster(emojiler.miniicon)}  Rolleri (**${uye.roles.cache.size - 1 >= 0 ? uye.roles.cache.size - 1 : 0}**): ${uye.roles.cache.size <= 5 ? Array.from(uye.roles.cache.filter(x => x.name !== "@everyone").values()).listRoles() : `Listelenemedi!`}
${SonGörülme ? `${message.guild.emojiGöster(emojiler.miniicon)}  Son Görülme: <t:${String(SonGörülme.lastSeen).slice(0, 10)}:R> (**${SonGörülme.last.type}**)` : "`•` Son Görülme: ~"}
${yetkiliKullanim ? yetkiliKullanim.Registrant ? `${message.guild.emojiGöster(emojiler.miniicon)}  Teyit Sorumlusu: ${message.guild.members.cache.get(yetkiliKullanim.Registrant) ? message.guild.members.cache.get(yetkiliKullanim.Registrant) : `<@${yetkiliKullanim.Registrant}>`} ` : "" : ""}`
        },
        {
          name: `${message.guild.emojiGöster(emojiler.uyeEmojiID)} **Sosyal Bilgisi**`, value: `${message.guild.emojiGöster(emojiler.miniicon)}  Takipçi: **${takipçi}** (Puan Etkisi: ****+${takipçiPuan.toFixed(1)}**** Tölerans: ****+%${Number((takipçiPuan) * 4 / 100).toFixed(1)}****) 
${message.guild.emojiGöster(emojiler.miniicon)}  Arkadaş: **${arkadaşş}** Takip Edilen: **${yetkiliKullanim.FollowUp ? yetkiliKullanim.FollowUp.filter(x => message.guild.members.cache.get(x)).length : 0}**
${message.guild.emojiGöster(emojiler.miniicon)}  Görütülenme: **${yetkiliKullanim.Views || 0}** Beğeni: **${yetkiliKullanim.Likes ? yetkiliKullanim.Likes.filter(x => message.guild.members.cache.get(x)).length : 0}**`
        }
      )
    if (await uye.voice.channel) {
      uyesesdurum = `${message.guild.emojiGöster(emojiler.miniicon)}  Bulunduğu Kanal: ${uye.voice.channel}`
      uyesesdurum += `\n${message.guild.emojiGöster(emojiler.miniicon)}  Mikrofon Durumu: **${uye.voice.selfMute ? message.guild.emojiGöster(emojiler.Iptal) : message.guild.emojiGöster(emojiler.Onay)} **`
      uyesesdurum += `\n${message.guild.emojiGöster(emojiler.miniicon)}  Kulaklık Durumu: **${uye.voice.selfDeaf ? message.guild.emojiGöster(emojiler.Iptal) : message.guild.emojiGöster(emojiler.Onay)} **`
      if (uye.voice.selfVideo) uyesesdurum += `\n${message.guild.emojiGöster(emojiler.miniicon)}  Kamera Durumu: **${message.guild.emojiGöster(emojiler.Onay)} **`
      if (uye.voice.streaming) uyesesdurum += `\n${message.guild.emojiGöster(emojiler.miniicon)}  Yayın Durumu: **${message.guild.emojiGöster(emojiler.Onay)} **`

      const kanalUyeleri = uye.voice.channel.members.filter(m => m.id !== uye.id && !m.user.bot);
      if (kanalUyeleri.size > 0) {
        uyesesdurum += `\n\n${message.guild.emojiGöster(emojiler.miniicon)}  **Kanalda Bulunanlar** (${kanalUyeleri.size}):`;
        const uyeListesi = Array.from(kanalUyeleri.values()).slice(0, 15).map((m, index) => {
          const mikrofonDurum = m.voice.selfMute ? message.guild.emojiGöster(emojiler.Iptal) : message.guild.emojiGöster(emojiler.Onay);
          const kulaklıkDurum = m.voice.selfDeaf ? message.guild.emojiGöster(emojiler.Iptal) : message.guild.emojiGöster(emojiler.Onay);
          return `\n\`${index + 1}.\` ${m} - Mikrofon: **${mikrofonDurum}** Kulaklık: **${kulaklıkDurum}**`;
        }).join('');
        uyesesdurum += uyeListesi;
        if (kanalUyeleri.size > 15) {
          uyesesdurum += `\n*ve ${kanalUyeleri.size - 15} kişi daha*`;
        }
      }

      embed.addFields({ name: `${message.guild.emojiGöster("support")} **Sesli Kanal Bilgisi**`, value: uyesesdurum });
    }
    if (roller.Yetkiler.some(x => uye.roles.cache.has(x)) || roller.kurucuRolleri.some(oku => uye.roles.cache.has(oku)) || uye.permissions.has(PermissionFlagsBits.Administrator)) {
      if (yetkiliKullanim && yetkiliKullanim.Uses) {
        let uyari = yetkiliKullanim.Uses.Warns || 0
        let chatMute = yetkiliKullanim.Uses.Mutes || 0
        let sesMute = yetkiliKullanim.Uses.VoiceMute || 0
        let Kick = yetkiliKullanim.Uses.Kick || 0
        let ban = yetkiliKullanim.Uses.Ban || 0
        let jail = yetkiliKullanim.Uses.Jail || 0
        let forceban = yetkiliKullanim.Uses.Forceban || 0
        let Underworld = yetkiliKullanim.Uses.Underworld || 0
        let toplam = uyari + chatMute + sesMute + Kick + ban + jail;
        yetkiliDurum = `Yetkililik boyunca toplamda **${toplam}** yetki komutu kullanmış.\n(**${uyari}** uyarma, **${chatMute}** chat mute, **${sesMute}** ses mute, **${jail}** jail, **${Kick}** atma, **${Underworld}** underworld, **${ban}** yasaklama, **${forceban}** kalkmaz yasaklama)`;
        embed.addFields({ name: `${message.guild.emojiGöster("staffscik")} **Yaptırım Bilgileri**`, value: yetkiliDurum });
      }
    }


    let Row = new ActionRowBuilder()
      .addComponents(
        new StringSelectMenuBuilder()
          .setPlaceholder(`${uye.user.displayName || uye.user.username} isimli kullanıcının detayları`)
          .setCustomId("process")
          .setOptions(
            { label: "Genel İstatistikler", description: `${uye.user.displayName || uye.user.username} üyesinin sunucu içerisinde aktifliğini gösterir.`, emoji: "wortex_stat", value: "statcim" },
            { label: "Ekonomi Durumu", description: `${uye.user.displayName || uye.user.username} üyesinin ekonomi durumunu gösterir.`, emoji: "wortex", value: "coincim" },
            { label: "Ceza Geçmişi", description: `${uye.user.displayName || uye.user.username} üyesinin ceza geçmişini listelenir.`, emoji: "UnsafeMember", value: "cezalarim" },
            { label: "Ses Geçmişi", description: `${uye.user.displayName || uye.user.username} üyesinin ses kayıtlarını gösterir.`, emoji: "SafeMember", value: "sesgecmisim" },
            { label: "Arkadaş Listesi", description: `${uye.user.displayName || uye.user.username} üyesinin arkadaş listesini görüntüler.`, emoji: "uye", value: "arkadaşListesi" },
            { label: "Takipçi Listesi", description: `${uye.user.displayName || uye.user.username} üyesinin takipçi listesini görüntüler.`, emoji: "uye", value: "takipçiListesi" },
            { label: "Takip Edilen Listesi", description: `${uye.user.displayName || uye.user.username} üyesinin takip edilen listesini görüntüler.`, emoji: "Members", value: "takipEdilenListesi" },
            { label: "Beğeni Listesi", description: `${uye.user.displayName || uye.user.username} üyesinin beğenilme listesini görüntüler.`, emoji: "Heart", value: "beğeniListesi" },
            { label: "Profil Fotoğrafı", description: `${uye.user.displayName || uye.user.username} üyesinin profil resmini büyütür.`, emoji: "ayarlar", value: "pp" },
            { label: "Profil Kapağı", description: `${uye.user.displayName || uye.user.username} üyesinin profil arkaplanını büyütür.`, emoji: "ayarlar", value: "banner" },

          )
      )
    if (uye && uye.presence && uye.presence.activities && uye.presence.activities.some(x => x.name == "Spotify" && x.type == "LISTENING")) {
      let presence = uye.presence.activities.find(x => x.name == "Spotify");
      const { details: song, state: artist, timestamps, assets } = presence;
      const albumArt = assets.largeImageURL();
      let GecenSureMs = message.createdTimestamp - timestamps.start + 19000;
      const TopramSureMs = timestamps.end - timestamps.start;
      if (GecenSureMs < 0) GecenSureMs = 0;
      if (GecenSureMs > TopramSureMs) GecenSureMs = TopramSureMs;
      const msToTime = (ms) => {
        const minutes = Math.floor(ms / 60000);
        const seconds = Math.floor((ms % 60000) / 1000);
        return `${minutes}:${seconds.toString().padStart(2, "0")}`;
      };
      const startTime = msToTime(GecenSureMs);
      const endTime = msToTime(TopramSureMs);
      const barLen = 14;
      const filled = Math.round((GecenSureMs / TopramSureMs) * barLen);
      const bar = '▬'.repeat(filled) + '●' + '▬'.repeat(barLen - filled);
      embed.setThumbnail(albumArt);
      embed.addFields({ name: `${message.guild.emojiGöster(emojiler.miniicon)} Spotify`, value: `**${song}**\n*${artist}*\n\`${startTime}\` ${bar} \`${endTime}\`` });
      obj = { embeds: [embed], components: [Row] }
    } else {
      // Components V2 formatına çevir
      let profileContent = `${message.guild.emojiGöster(emojiler.uyeEmojiID)} **Kullanıcı Bilgisi**
${yetkiliKullanim ? `${yetkiliKullanim.Biography ? `${message.guild.emojiGöster(emojiler.miniicon)}  Biyografi: ** ${yetkiliKullanim.Biography} **\n` : ""}` : ``}${message.guild.emojiGöster(emojiler.miniicon)}  Rozetler: ${rozetler.length > 0 ? rozetler.map(x => message.guild.emojiGöster(emojiler.Iptal)).join(", ") : "**` Rozet Bulunamadı! `**"}
${message.guild.emojiGöster(emojiler.miniicon)}  Profil: ${kullanici}
${message.guild.emojiGöster(emojiler.miniicon)}  ID: **${kullanici.id}**
${message.guild.emojiGöster(emojiler.miniicon)}  Oluşturulma Tarihi: <t:${Number(String(Date.parse(kullanici.user.createdAt)).substring(0, 10))}:R>
${bilgi}
${message.guild.emojiGöster(emojiler.miniicon)}  Ceza Puanı: **${cezapuanoku}**
${message.guild.emojiGöster(emojiler.miniicon)}  Katılma Tarihi: <t:${Number(String(Date.parse(uye.joinedAt)).substring(0, 10))}:R>
${message.guild.emojiGöster(emojiler.miniicon)}  Katılım Sırası: **${(message.guild.members.cache.filter(a => a.joinedTimestamp <= uye.joinedTimestamp).size).toLocaleString()}/${(message.guild.memberCount).toLocaleString()}**
${message.guild.emojiGöster(emojiler.miniicon)}  Rolleri (**${uye.roles.cache.size - 1 >= 0 ? uye.roles.cache.size - 1 : 0}**): ${uye.roles.cache.size <= 5 ? Array.from(uye.roles.cache.filter(x => x.name !== "@everyone").values()).listRoles() : `Listelenemedi!`}
${SonGörülme ? `${message.guild.emojiGöster(emojiler.miniicon)}  Son Görülme: <t:${String(SonGörülme.lastSeen).slice(0, 10)}:R> (**${SonGörülme.last.type}**)` : "`•` Son Görülme: ~"}
${yetkiliKullanim ? yetkiliKullanim.Registrant ? `${message.guild.emojiGöster(emojiler.miniicon)}  Teyit Sorumlusu: ${message.guild.members.cache.get(yetkiliKullanim.Registrant) ? message.guild.members.cache.get(yetkiliKullanim.Registrant) : `<@${yetkiliKullanim.Registrant}>`} ` : "" : ""}

${message.guild.emojiGöster(emojiler.uyeEmojiID)} **Sosyal Bilgisi**
${message.guild.emojiGöster(emojiler.miniicon)}  Takipçi: **${takipçi}** (Puan Etkisi: ****+${takipçiPuan.toFixed(1)}**** Tölerans: ****+%${Number((takipçiPuan) * 4 / 100).toFixed(1)}****) 
${message.guild.emojiGöster(emojiler.miniicon)}  Arkadaş: **${arkadaşş}** Takip Edilen: **${yetkiliKullanim.FollowUp ? yetkiliKullanim.FollowUp.filter(x => message.guild.members.cache.get(x)).length : 0}**
${message.guild.emojiGöster(emojiler.miniicon)}  Görütülenme: **${yetkiliKullanim.Views || 0}** Beğeni: **${yetkiliKullanim.Likes ? yetkiliKullanim.Likes.filter(x => message.guild.members.cache.get(x)).length : 0}**${uyesesdurum ? `\n\n${message.guild.emojiGöster("support")} **Sesli Kanal Bilgisi**\n${uyesesdurum}` : ""}${yetkiliDurum ? `\n\n${message.guild.emojiGöster("staffscik")} **Yaptırım Bilgileri**\n${yetkiliDurum}` : ""}`;

      const profileSection = new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`## ${kullanici.user.displayName || kullanici.user.username} Profil Bilgileri\n\n${profileContent}`)
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder({
            media: {
              url: kullanici.user.avatarURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
            }
          })
        );

      obj = {
        components: [
          new ContainerBuilder()
            .addSectionComponents(profileSection)
            .addSeparatorComponents(
              new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
            )
            .addActionRowComponents(Row)
        ],
        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
      }
    }
    let x = await message.reply({
      ...obj,
      allowedMentions: { parse: [] }
    }).then(x => {
      var filter = (i) => i.user.id === message.member.id
      let collector = x.createMessageComponentCollector({ filter: filter, time: 60000 })
      collector.on('collect', async (i) => {
        await i.deferUpdate().catch(err => { });
        if (!i.values || !i.values[0]) return;
        if (i.values[0] == "beğeniListesi") {
          const button1 = new ButtonBuilder()
            .setCustomId('geri')
            .setLabel('◀ Geri')
            .setStyle(ButtonStyle.Primary);
          const buttonkapat = new ButtonBuilder()
            .setCustomId('kapat')
            .setEmoji("Wortexred")
            .setStyle(ButtonStyle.Secondary);
          const button2 = new ButtonBuilder()
            .setCustomId('ileri')
            .setLabel('İleri ▶')
            .setStyle(ButtonStyle.Primary);
          Users.findOne({ _id: uye.id }, async (err, res) => {
            if (!res) return i.followUp({ flags: MessageFlags.Ephemeral, embeds: [new genEmbed().setAuthor({ name: uye.user.displayName || uye.user.username, iconURL: uye.user.avatarURL({}) }).setDescription(`${uye} isimli üyenin hiç beğenisi bulunamadı.`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete().catch(err => { }) }, 7500)).catch(err => { })
            if (!res.Likes) return i.followUp({ flags: MessageFlags.Ephemeral, embeds: [new genEmbed().setAuthor({ name: uye.user.displayName || uye.user.username, iconURL: uye.user.avatarURL({}) }).setDescription(`${uye} isimli üyenin hiç beğenisi bulunamadı.`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete().catch(err => { }) }, 7500)).catch(err => { })
            let pages = res.Likes.filter(x => message.guild.members.cache.get(x)).chunk(10);
            var currentPage = 1
            if (!pages && !pages.length || !pages[currentPage - 1]) return i.followUp({ flags: MessageFlags.Ephemeral, embeds: [new genEmbed().setAuthor({ name: uye.user.displayName || uye.user.username, iconURL: uye.user.avatarURL({}) }).setDescription(`${uye} isimli üyenin hiç beğenisi bulunamadı.`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete().catch(err => { }) }, 7500)).catch(err => { })
            let embed = new genEmbed().setColor("White")
            const row = new ActionRowBuilder().addComponents([button1, buttonkapat, button2]);
            const curPage = await i.followUp({
              embeds: [embed.setDescription(`Aşağıda ${uye} isimli üyenin beğeni listesi listelenmektedir.

${pages[currentPage - 1].map((x, index) => `** ${index + 1} ** ${message.guild.members.cache.get(x)} (${message.guild.members.cache.get(x).user.displayName || message.guild.members.cache.get(x).user.username})`).join("\n")}`)],
              components: [row], fetchReply: true,
              allowedMentions: { parse: [] }
            }).catch(err => { });

            const filter = (i) => i.user.id == message.member.id

            const collector = await curPage.createMessageComponentCollector({
              filter,
              time: 30000,
            });

            collector.on("collect", async (i) => {
              switch (i.customId) {
                case "ileri":
                  if (currentPage === pages.length) break;
                  currentPage++;
                  break;
                case "geri":
                  if (currentPage === 1) break;
                  currentPage--;
                  break;
                default:
                  break;
                case "kapat":
                  i.deferUpdate().catch(err => { });
                  curPage.delete().catch(err => { })
                  return message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined);
              }
              await i.deferUpdate();
              await curPage.edit({
                embeds: [embed.setDescription(`Aşağıda ${uye} isimli üyenin beğeni listesi listelenmektedir.

${pages[currentPage - 1].map((x, index) => `** ${index + 1} ** ${message.guild.members.cache.get(x)} (${message.guild.members.cache.get(x).user.displayName || message.guild.members.cache.get(x).user.username})`).join("\n")}`)],
                allowedMentions: { parse: [] }
              }).catch(err => { });
              collector.resetTimer();
            });
            collector.on("end", () => {
              if (curPage) curPage.edit({
                embeds: [embed.setDescription(`${uye} isimli üyesinin toplamda **${res.Likes.length || 0}** beğenisi mevcut.`)],
                components: [],
                allowedMentions: { parse: [] }
              }).catch(err => { });
            })
          })

        }



        if (i.values[0] == "arkadaşListesi") {
          const button1 = new ButtonBuilder()
            .setCustomId('geri')
            .setLabel('◀ Geri')
            .setStyle(ButtonStyle.Primary);
          const buttonkapat = new ButtonBuilder()
            .setCustomId('kapat')
            .setEmoji("Wortexred")
            .setStyle(ButtonStyle.Secondary);
          const button2 = new ButtonBuilder()
            .setCustomId('ileri')
            .setLabel('İleri ▶')
            .setStyle(ButtonStyle.Primary);
          Users.findOne({ _id: uye.id }, async (err, res) => {
            if (!res) return i.followUp({ flags: MessageFlags.Ephemeral, embeds: [new genEmbed().setAuthor({ name: uye.user.displayName || uye.user.username, iconURL: uye.user.avatarURL({}) }).setDescription(`${uye} isimli üyenin hiç arkadaşı bulunamadı.`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete().catch(err => { }) }, 7500)).catch(err => { })
            if (!res.Friends) return i.followUp({ flags: MessageFlags.Ephemeral, embeds: [new genEmbed().setAuthor({ name: uye.user.displayName || uye.user.username, iconURL: uye.user.avatarURL({}) }).setDescription(`${uye} isimli üyenin hiç arkadaşı bulunamadı.`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete().catch(err => { }) }, 7500)).catch(err => { })
            let pages = res.Friends.filter(x => message.guild.members.cache.get(x)).chunk(10);
            var currentPage = 1
            if (!pages && !pages.length || !pages[currentPage - 1]) return i.followUp({ flags: MessageFlags.Ephemeral, embeds: [new genEmbed().setAuthor({ name: uye.user.displayName || uye.user.username, iconURL: uye.user.avatarURL({}) }).setDescription(`${uye} isimli üyenin hiç arkadaşı bulunamadı.`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete().catch(err => { }) }, 7500)).catch(err => { })
            let embed = new genEmbed().setColor("White")
            const row = new ActionRowBuilder().addComponents([button1, buttonkapat, button2]);
            const curPage = await i.followUp({
              embeds: [embed.setDescription(`Aşağıda ${uye} isimli üyenin arkadaş listesi listelenmektedir.

${pages[currentPage - 1].map((x, index) => `** ${index + 1} ** ${message.guild.members.cache.get(x)} (${message.guild.members.cache.get(x).user.displayName || message.guild.members.cache.get(x).user.username})`).join("\n")}`)],
              components: [row], fetchReply: true,
              allowedMentions: { parse: [] }
            }).catch(err => { });

            const filter = (i) => i.user.id == message.member.id

            const collector = await curPage.createMessageComponentCollector({
              filter,
              time: 30000,
            });

            collector.on("collect", async (i) => {
              switch (i.customId) {
                case "ileri":
                  if (currentPage === pages.length) break;
                  currentPage++;
                  break;
                case "geri":
                  if (currentPage === 1) break;
                  currentPage--;
                  break;
                default:
                  break;
                case "kapat":
                  i.deferUpdate().catch(err => { });
                  curPage.delete().catch(err => { })
                  return message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined);
              }
              await i.deferUpdate();
              await curPage.edit({
                embeds: [embed.setDescription(`Aşağıda ${uye} isimli üyenin arkadaş listesi listelenmektedir.

${pages[currentPage - 1].map((x, index) => `** ${index + 1} ** ${message.guild.members.cache.get(x)} (${message.guild.members.cache.get(x).user.displayName || message.guild.members.cache.get(x).user.username})`).join("\n")}`)],
                allowedMentions: { parse: [] }
              }).catch(err => { });
              collector.resetTimer();
            });
            collector.on("end", () => {
              if (curPage) curPage.edit({
                embeds: [embed.setDescription(`${uye} isimli üyesinin toplamda **${res.Friends.length || 0}** arkadaşı mevcut.`)],
                components: [],
                allowedMentions: { parse: [] }
              }).catch(err => { });
            })
          })

        }
        if (i.values[0] == "takipEdilenListesi") {
          const button1 = new ButtonBuilder()
            .setCustomId('geri')
            .setLabel('◀ Geri')
            .setStyle(ButtonStyle.Primary);
          const buttonkapat = new ButtonBuilder()
            .setCustomId('kapat')
            .setEmoji("Wortexred")
            .setStyle(ButtonStyle.Secondary);
          const button2 = new ButtonBuilder()
            .setCustomId('ileri')
            .setLabel('İleri ▶')
            .setStyle(ButtonStyle.Primary);
          Users.findOne({ _id: uye.id }, async (err, res) => {
            if (!res) return i.followUp({ flags: MessageFlags.Ephemeral, embeds: [new genEmbed().setAuthor({ name: uye.user.displayName || uye.user.username, iconURL: uye.user.avatarURL({}) }).setDescription(`${uye} isimli üyenin takip edilen bilgisi bulunamadı.`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete().catch(err => { }) }, 7500)).catch(err => { })
            if (!res.FollowUp) return i.followUp({ flags: MessageFlags.Ephemeral, embeds: [new genEmbed().setAuthor({ name: uye.user.displayName || uye.user.username, iconURL: uye.user.avatarURL({}) }).setDescription(`${uye} isimli üyenin takip edilen bilgisi bulunamadı.`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete().catch(err => { }) }, 7500)).catch(err => { })
            let pages = res.FollowUp.filter(x => message.guild.members.cache.get(x)).chunk(10);
            var currentPage = 1
            if (!pages && !pages.length || !pages[currentPage - 1]) return i.followUp({ flags: MessageFlags.Ephemeral, embeds: [new genEmbed().setAuthor({ name: uye.user.displayName || uye.user.username, iconURL: uye.user.avatarURL({}) }).setDescription(`${uye} isimli üyenin takip edilen bilgisi bulunamadı.`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete().catch(err => { }) }, 7500)).catch(err => { })
            let embed = new genEmbed().setColor("White")
            const row = new ActionRowBuilder().addComponents([button1, buttonkapat, button2]);
            const curPage = await i.followUp({
              embeds: [embed.setDescription(`Aşağıda ${uye} isimli üyenin takip edilen listesi listelenmektedir.

${pages[currentPage - 1].map((x, index) => `** ${index + 1} ** ${message.guild.members.cache.get(x)} (${message.guild.members.cache.get(x).user.displayName || message.guild.members.cache.get(x).user.username})`).join("\n")}`)],
              components: [row], fetchReply: true,
              allowedMentions: { parse: [] }
            }).catch(err => { });

            const filter = (i) => i.user.id == message.member.id

            const collector = await curPage.createMessageComponentCollector({
              filter,
              time: 30000,
            });

            collector.on("collect", async (i) => {
              switch (i.customId) {
                case "ileri":
                  if (currentPage === pages.length) break;
                  currentPage++;
                  break;
                case "geri":
                  if (currentPage === 1) break;
                  currentPage--;
                  break;
                default:
                  break;
                case "kapat":
                  i.deferUpdate().catch(err => { });
                  curPage.delete().catch(err => { })
                  return message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined);
              }
              await i.deferUpdate();
              await curPage.edit({
                embeds: [embed.setDescription(`Aşağıda ${uye} isimli üyenin takip edilen listesi listelenmektedir.

${pages[currentPage - 1].map((x, index) => `** ${index + 1} ** ${message.guild.members.cache.get(x)} (${message.guild.members.cache.get(x).user.displayName || message.guild.members.cache.get(x).user.username})`).join("\n")}`)],
                allowedMentions: { parse: [] }
              }).catch(err => { });
              collector.resetTimer();
            });
            collector.on("end", () => {
              if (curPage) curPage.edit({
                embeds: [embed.setDescription(`${uye} isimli üyesinin toplamda **${res.FollowUp.length || 0}** adet takip ettiği mevcut.`)],
                components: [],
                allowedMentions: { parse: [] }
              }).catch(err => { });
            })
          })

        }

        if (i.values[0] == "takipçiListesi") {
          const button1 = new ButtonBuilder()
            .setCustomId('geri')
            .setLabel('◀ Geri')
            .setStyle(ButtonStyle.Primary);
          const buttonkapat = new ButtonBuilder()
            .setCustomId('kapat')
            .setEmoji("Wortexred")
            .setStyle(ButtonStyle.Secondary);
          const button2 = new ButtonBuilder()
            .setCustomId('ileri')
            .setLabel('İleri ▶')
            .setStyle(ButtonStyle.Primary);
          Users.findOne({ _id: uye.id }, async (err, res) => {
            if (!res) return i.followUp({ flags: MessageFlags.Ephemeral, embeds: [new genEmbed().setAuthor({ name: uye.user.displayName || uye.user.username, iconURL: uye.user.avatarURL({}) }).setDescription(`${uye} isimli üyenin takipçi bilgisi bulunamadı.`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete().catch(err => { }) }, 7500)).catch(err => { })
            if (!res.Follower) return i.followUp({ flags: MessageFlags.Ephemeral, embeds: [new genEmbed().setAuthor({ name: uye.user.displayName || uye.user.username, iconURL: uye.user.avatarURL({}) }).setDescription(`${uye} isimli üyenin takipçi bilgisi bulunamadı.`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete().catch(err => { }) }, 7500)).catch(err => { })
            let pages = res.Follower.filter(x => message.guild.members.cache.get(x)).chunk(10);
            var currentPage = 1
            if (!pages && !pages.length || !pages[currentPage - 1]) return i.followUp({ flags: MessageFlags.Ephemeral, embeds: [new genEmbed().setAuthor({ name: uye.user.displayName || uye.user.username, iconURL: uye.user.avatarURL({}) }).setDescription(`${uye} isimli üyenin takipçi bilgisi bulunamadı.`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete().catch(err => { }) }, 7500)).catch(err => { })
            let embed = new genEmbed().setColor("White")
            const row = new ActionRowBuilder().addComponents([button1, buttonkapat, button2]);
            const curPage = await i.followUp({
              embeds: [embed.setDescription(`Aşağıda ${uye} isimli üyenin takipçi listesi listelenmektedir.

${pages[currentPage - 1].map((x, index) => `** ${index + 1} ** ${message.guild.members.cache.get(x)} (${message.guild.members.cache.get(x).user.displayName || message.guild.members.cache.get(x).user.username})`).join("\n")}`)],
              components: [row], fetchReply: true,
              allowedMentions: { parse: [] }
            }).catch(err => { });

            const filter = (i) => i.user.id == message.member.id

            const collector = await curPage.createMessageComponentCollector({
              filter,
              time: 30000,
            });

            collector.on("collect", async (i) => {
              switch (i.customId) {
                case "ileri":
                  if (currentPage === pages.length) break;
                  currentPage++;
                  break;
                case "geri":
                  if (currentPage === 1) break;
                  currentPage--;
                  break;
                default:
                  break;
                case "kapat":
                  i.deferUpdate().catch(err => { });
                  curPage.delete().catch(err => { })
                  return message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined);
              }
              await i.deferUpdate();
              await curPage.edit({
                embeds: [embed.setDescription(`Aşağıda ${uye} isimli üyenin takipçi listesi listelenmektedir.

${pages[currentPage - 1].map((x, index) => `** ${index + 1} ** ${message.guild.members.cache.get(x)} (${message.guild.members.cache.get(x).user.displayName || message.guild.members.cache.get(x).user.username})`).join("\n")}`)],
                allowedMentions: { parse: [] }
              }).catch(err => { });
              collector.resetTimer();
            });
            collector.on("end", () => {
              if (curPage) curPage.edit({
                embeds: [embed.setDescription(`${uye} isimli üyesinin toplamda **${res.Follower.length || 0}** adet takipçisi mevcut.`)],
                components: [],
                allowedMentions: { parse: [] }
              }).catch(err => { });
            })
          })

        }
        if (i.values[0] == "statcim") {
          let kom = client.commands.find(x => x.Isim == "stat")
          if (kom) kom.onRequest(client, message, args)
          x.delete().catch(err => { })
          i.deferUpdate().catch(err => { })
        }
        if (i.values[0] == "coincim") {
          let kom = client.commands.find(x => x.Isim == "coin")
          if (kom) kom.onRequest(client, message, args)
          x.delete().catch(err => { })
          i.deferUpdate().catch(err => { })
        }
        if (i.values[0] == "sesgecmisim") {
          await i.deferUpdate().catch(err => { });
          let kom = client.commands.find(x => x.Isim == "seslog")
          if (kom) {
            // Mevcut mesajı edit et, silme - seslog komutuna editMessage parametresi gönder
            try {
              await kom.onRequest(client, message, [uye.id], x);
            } catch (err) {
              console.error('[USER PROFILE] seslog komutu hatası:', err);
              await x.edit({
                components: [
                  new ContainerBuilder()
                    .addTextDisplayComponents(
                      new TextDisplayBuilder().setContent(`Ses geçmişi yüklenirken bir hata oluştu: ${err.message}`)
                    )
                ],
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
                allowedMentions: { parse: [] }
              }).catch(() => { });
            }
          }
        }
        if (i.values[0] == "pp") {
          let kom = client.commands.find(x => x.Isim == "avatar")
          if (kom) kom.onRequest(client, message, args)
          x.delete().catch(err => { })
          i.deferUpdate().catch(err => { })
        }
        if (i.values[0] == "banner") {
          let kom = client.commands.find(x => x.Isim == "banner")
          if (kom) kom.onRequest(client, message, args)
          x.delete().catch(err => { })
          i.deferUpdate().catch(err => { })
        }

        if (i.values[0] == "cezalarim") {
          let kom = client.commands.find(x => x.Isim == "cezalar")
          if (kom) kom.onRequest(client, message, args)
          x.delete().catch(err => { })
          i.deferUpdate().catch(err => { })
        }
      })
      collector.on('end', async () => {
        x.delete().catch(err => { });
        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { });
      })
    });



  }
};