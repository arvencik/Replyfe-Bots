const { MessageFlags } = require("discord.js");
const { Client, Message, ButtonBuilder, ButtonStyle, ActionRowBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const { genEmbed } = require('../../../../Global/Init/Embed');
module.exports = {
  Isim: "cinsiyet",
  Komut: ["cinsiyet", "cindeğiş"],
  Kullanim: "cinsiyet <@arven/ID>",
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
    // Emoji helper fonksiyonu - v14 uyumlu
    const getEmojiForButton = (emojiValue) => {
      if (!emojiValue) return null;
      // Eğer emojiGöster kullanılıyorsa
      const emoji = message.guild.emojiGöster(emojiValue);
      if (!emoji) return null;

      if (typeof emoji === 'string') {
        // String formatındaysa ID'yi çıkar (<:name:id> veya <a:name:id>)
        const match = emoji.match(/:(\d+)>/);
        if (match) return { id: match[1] };
        // Direkt ID string'i ise
        if (/^\d+$/.test(emoji)) return { id: emoji };
        // Unicode emoji ise direkt döndür
        return emoji;
      }
      if (typeof emoji === 'object' && emoji.id) {
        return { id: emoji.id };
      }
      if (typeof emoji === 'object' && emoji.name) {
        return { name: emoji.name };
      }
      return null;
    };

    // Emoji ID helper fonksiyonu - message.react() için
    const getEmojiId = (emojiValue) => {
      if (!emojiValue) return undefined;
      const emoji = message.guild.emojiGöster(emojiValue);
      if (!emoji) return undefined;

      if (typeof emoji === 'string') {
        // String formatındaysa ID'yi çıkar (<:name:id> veya <a:name:id>)
        const match = emoji.match(/:(\d+)>/);
        if (match) return match[1];
        // Direkt ID string'i ise
        if (/^\d+$/.test(emoji)) return emoji;
        // Unicode emoji ise direkt döndür
        return emoji;
      }
      if (typeof emoji === 'object' && emoji.id) {
        return emoji.id;
      }
      return undefined;
    };

    let regPanelEmbed = new genEmbed();
    let uye = message.mentions.members.first();
    if (!uye && args[0]) {
      try {
        uye = await message.guild.members.fetch(args[0]).catch(() => null);
      } catch (err) { }
    }
    if (!roller.teyitciRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.channel.send({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).catch(err => { })
    if (!uye) return message.reply({ content: cevaplar.üye, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    if (message.author.id === uye.id) return message.reply({ content: cevaplar.kendi, allowedMentions: { parse: [] } }).then(x => { setTimeout(() => { x.delete() }, 5000) })
    if (uye.user.bot) return message.reply({ content: cevaplar.bot, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    if (!uye.manageable) return message.reply({ content: cevaplar.dokunulmaz, allowedMentions: { parse: [] } }).then(x => { setTimeout(() => { x.delete().catch(err => { }) }, 5000) })
    if (message.member.roles.highest.position <= uye.roles.highest.position) return message.reply({ content: cevaplar.yetkiust, allowedMentions: { parse: [] } }).then(x => { setTimeout(() => { x.delete().catch(err => { }) }, 5000) })

    const erkekEmoji = getEmojiForButton(emojiler.erkekTepkiID);
    const kadinEmoji = getEmojiForButton(emojiler.kadınTepkiID);
    const iptalEmoji = getEmojiForButton(emojiler.Iptal);

    const erkekButton = new ButtonBuilder()
      .setCustomId('erkekyaxd')
      .setLabel('Erkek')
      .setStyle(ButtonStyle.Secondary);
    if (erkekEmoji) erkekButton.setEmoji(erkekEmoji);

    const kadinButton = new ButtonBuilder()
      .setCustomId('lesbienaq')
      .setLabel('Kadın')
      .setStyle(ButtonStyle.Secondary);
    if (kadinEmoji) kadinButton.setEmoji(kadinEmoji);

    const iptalButton = new ButtonBuilder()
      .setCustomId('iptal')
      .setLabel('İptal')
      .setStyle(ButtonStyle.Danger);
    if (iptalEmoji) iptalButton.setEmoji(iptalEmoji);

    const genderSelect = new ActionRowBuilder().addComponents(erkekButton, kadinButton, iptalButton);
    let regPanel = await message.reply({
      embeds: [regPanelEmbed

        .setDescription(`Aşağıda ${uye} isimli üyenin cinsiyetini değiştirmek için düğmeler verilmiştir.
Tekrardan ses teyiti alarak kontrol etmenizi öneririz. Çünkü ses teyiti alırken ses teyiti alınacak üyenin cinsiyeti değişecektir.`)
      ], components: [genderSelect], allowedMentions: { parse: [] }
    })
    const collector = regPanel.createMessageComponentCollector({ filter: (i) => ['erkekyaxd', 'lesbienaq', 'iptal'].includes(i.customId), time: 15000 });
    let isimveri = await Users.findById(uye.id).lean() || []
    let isimler = isimveri.Name || `${uye.displayName ? uye.displayName : uye.user.username}`
    collector.on('collect', async i => {
      if (i.user.id !== message.member.id) {
        if (!i.deferred && !i.replied) {
          await i.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu paneli sadece komutu kullanan yetkili yönetebilir.`, flags: MessageFlags.Ephemeral }).catch(() => { });
        }
        return;
      }

      if (i.customId === 'erkekyaxd') {
        await i.update({ embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${uye} isimli üye **Erkek** olarak cinsiyet değiştirildi.`)], components: [], allowedMentions: { parse: [] } }).catch(err => { })
        setTimeout(async () => {
          await regPanel.delete().catch(err => { })
        }, 10000);
        await Promise.all([
          uye.roles.remove(roller.kadınRolleri).catch(err => { }),
          uye.roles.add(roller.erkekRolleri).catch(err => { })
        ]);
        await Users.updateOne({ _id: uye.id }, { $push: { "Names": { Staff: message.member.id, Name: isimler, State: `Cinsiyet Değiştirme) (${roller.erkekRolleri.map(x => uye.guild.roles.cache.get(x)).join(",")}`, Date: Date.now() } } }, { upsert: true })
        const onayEmojiId = getEmojiId(emojiler.Onay);
        if (onayEmojiId) message.react(onayEmojiId).catch(err => { })
      }
      if (i.customId === 'lesbienaq') {
        await i.update({ embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${uye} isimli üye **Kadın** olarak cinsiyet değiştirildi.`)], components: [], allowedMentions: { parse: [] } }).catch(err => { })
        setTimeout(async () => {
          await regPanel.delete().catch(err => { })
        }, 10000);
        await Promise.all([
          uye.roles.add(roller.kadınRolleri).catch(err => { }),
          uye.roles.remove(roller.erkekRolleri).catch(err => { })
        ]);
        await Users.updateOne({ _id: uye.id }, { $push: { "Names": { Staff: message.member.id, Name: isimler, State: `Cinsiyet Değiştirme) (${roller.kadınRolleri.map(x => uye.guild.roles.cache.get(x)).join(",")}`, Date: Date.now() } } }, { upsert: true })

        const onayEmojiId2 = getEmojiId(emojiler.Onay);
        if (onayEmojiId2) message.react(onayEmojiId2).catch(err => { })
      }
      if (i.customId === 'iptal') {
        await i.update({ embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} İşlem iptal edildi.`)], components: [], allowedMentions: { parse: [] } }).catch(err => { })
        setTimeout(async () => {
          await regPanel.delete().catch(err => { })
        }, 5000);
        const iptalEmojiId = getEmojiId(emojiler.Iptal);
        if (iptalEmojiId) message.react(iptalEmojiId).catch(err => { })

      }
    });
    collector.on('end', collected => { });
  }
};

