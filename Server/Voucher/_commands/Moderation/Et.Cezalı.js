const { MessageFlags } = require("discord.js");
const { Client, Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, PermissionFlagsBits } = require("discord.js");
const { ChannelType } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const { VK, DC, STREAM, ETKINLIK } = require('../../../../Global/Databases/Schemas/Punitives.Activitys');

module.exports = {
  Isim: "etcezalı",
  Komut: ["etcezali", "etkinlik-cezali", "etkinlik-cezalı", "etc"],
  Kullanim: "etcezalı <@arven/ID>",
  Aciklama: "Belirtilen üyeyi cezalandırır.",
  Kategori: "yetkili",
  Extend: true,

  /**
   * @param {Client} client
   */
  onLoad: function (client) { },

  /**
   * @param {Client} client
   * @param {Message} message
   * @param {Array<String>} args
   */
  onRequest: async function (client, message, args) {
    if (!ayarlar && !roller && !roller.etkinlikCezalıRolü) return message.reply(cevaplar.notSetup);

    let aktivite = "Etkinlik";

    if (
      !roller.etkinlikSorumlusu.some(oku => message.member.roles.cache.has(oku)) &&
      !roller.sorunÇözmeciler.some(oku => message.member.roles.cache.has(oku)) &&
      !roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) &&
      !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) &&
      !roller.yönetimRolleri.some(oku => message.member.roles.cache.has(oku)) &&
      !message.member.permissions.has(PermissionFlagsBits.Administrator)
    )
      return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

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

    const sebeps = [
      { label: "Kışkırtma, Trol ve Dalgacı Davranış", description: "3 Gün", emoji: { name: "1️⃣" }, value: "1", date: "3d", type: 12 },
      { label: "Karşı Cinse Taciz Ve Rahatsız Edici Davranış", description: "7 Gün", emoji: { name: "2️⃣" }, value: "2", date: "7d", type: 12 },
      { label: `Ortamı (${ayarlar.serverName}) Kötülemek`, description: "5 Gün", emoji: { name: "3️⃣" }, value: "3", date: "5d", type: 12 },
      { label: "Küfür, Argo, Hakaret ve Rahatsız Edici Davranış", description: "1 Gün", emoji: { name: "4️⃣" }, value: "4", date: "1d", type: 12 },
      { label: "Dini, Irki ve Siyasi değerlere Hakaret", description: "10 Gün", emoji: { name: "5️⃣" }, value: "5", date: "10d", type: 12 },
      { label: "Etkinliği Sabote Edicek Şekilde Davranmak", description: "3 Gün", emoji: { name: "6️⃣" }, value: "6", date: "3d", type: 12 },
    ];

    // Jail / iptal butonları - ETKINLIK verisi var mı kontrolü async olduğu için await kullanıyoruz
    const isAlreadyEtkinlik = await ETKINLIK.findById(uye.id);
    // Emoji helper fonksiyonu
    const getEmojiForButton = (emojiValue) => {
      if (!emojiValue) return null;
      const emoji = message.guild.emojiGöster(emojiValue);
      if (!emoji) return null;
      if (typeof emoji === 'string') {
        const match = emoji.match(/:(\d+)>/);
        if (match) return { id: match[1] };
        if (/^\d+$/.test(emoji)) return { id: emoji };
        return emoji;
      }
      if (typeof emoji === 'object' && emoji.id) return { id: emoji.id };
      if (typeof emoji === 'object' && emoji.name) return { name: emoji.name };
      return null;
    };

    const cezaEmoji = getEmojiForButton(emojiler.Cezalandırıldı);
    const iptalEmoji = getEmojiForButton(emojiler.Iptal);

    let jailButton = new ButtonBuilder()
      .setCustomId(`onayla`)
      .setLabel(isAlreadyEtkinlik ? `Aktif Cezalandırılması Mevcut!` : "Cezalandırmayı Onaylıyorum!")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(isAlreadyEtkinlik ? true : false);
    if (cezaEmoji) jailButton.setEmoji(cezaEmoji);

    let iptalButton = new ButtonBuilder()
      .setCustomId(`iptal`)
      .setLabel("İşlemi İptal Et")
      .setStyle(ButtonStyle.Danger);
    if (iptalEmoji) iptalButton.setEmoji(iptalEmoji);

    let jailOptions = new ActionRowBuilder().addComponents(jailButton, iptalButton);

    // Gönderme - embed oluştururken parantez hatası giderildi
    let msg;
    try {
      msg = await message.reply({
        embeds: [
          new genEmbed()
            .setAuthor({ name: uye.user.tag, iconURL: uye.user.displayAvatarURL({}) })
            .setDescription(`Belirtilen ${uye} isimli üyeyi etkinliklerden cezalandırmak istiyor musun?`)
        ],
        components: [jailOptions]
      });
    } catch (err) {
      // hata olsa sessizce döner
      return;
    }

    const filter = i => i.user.id == message.member.id;
    const collector = msg.createMessageComponentCollector({ filter, max: 3, time: 30000 });

    collector.on('collect', async i => {
      // Onay tuşuna basıldığında sebep seçimi menüsü göster
      if (i.customId === `onayla`) {
        // Build options for only type 12 reasons
        const options = sebeps.filter(x => x.type == 12).map(x => ({
          label: x.label,
          description: x.description,
          value: x.value,
          emoji: x.emoji
        }));

        await i.update({
          embeds: [
            new genEmbed()
              .setAuthor({ name: uye.user.tag, iconURL: uye.user.displayAvatarURL({}) })
              .setDescription(`Belirlenen ${uye} isimli üyesini hangi sebep ile etkinliklerden cezalandırmak istiyorsun?`)
          ],
          components: [
            new ActionRowBuilder().addComponents(
              new StringSelectMenuBuilder()
                .setCustomId(`sebep`)
                .setPlaceholder(`${uye.user.tag} için ceza sebebi belirtin!`)
                .addOptions(options)
            )
          ]
        }).catch(() => { });
        return;
      }

      // Sebep seçildiğinde
      if (i.customId === `sebep`) {
        const seçilenDeğer = Array.isArray(i.values) ? i.values[0] : i.values;
        let seçilenSebep = sebeps.find(x => x.value == seçilenDeğer);
        if (seçilenSebep) {
          await i.deferUpdate().catch(() => { });
          msg.delete().catch(() => { });
          message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(() => { });
          return uye.addPunitives(seçilenSebep.type, message.member, seçilenSebep.label, message, seçilenSebep.date);
        } else {
          return i.update({ components: [], embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} İşlem sırasında hata oluştu lütfen bot sahibine başvurun.`)] }).catch(() => { });
        }
      }

      // İptal butonu
      if (i.customId === `iptal`) {
        msg.delete().catch(() => { });
        return await i.update({
          content: `${message.guild.emojiGöster(emojiler.Iptal)} ${uye} isimli üyenin **${aktivite}** etkinliğinden cezalandırılma işlemi başarıyla iptal edildi.`,
          components: [],
          embeds: [],
          flags: MessageFlags.Ephemeral
        }).catch(() => { });
      }
    });

    collector.on("end", async () => {
      msg.delete().catch(() => { });
    });
  }
};
