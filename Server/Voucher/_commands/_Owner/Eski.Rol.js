const leftRoles = require('../../../../Global/Databases/Schemas/Users.Left.Roles');
const { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, PermissionFlagsBits, ChannelType, MessageFlags } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const Upstaff = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs')
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings')
const sendLog = require('../../../../Global/Functions/Logger.Helper')
module.exports = {
  Isim: "eskirol",
  Komut: ["leftrole"],
  Kullanim: "eskirol <@arven/ID>",
  Aciklama: "Belirlenen yetkilinin sunucu içerisinde ki bilgileri gösterir ve yükseltir düşürür.",
  Kategori: "kurucu",
  Extend: true,

  /**
  * @param {Client} client 
  */
  onLoad: async function (client) {

  },

  /**
  * @param {Client} client 
  * @param {Message} message 
  * @param {Array<String>} args 
  */

  onRequest: async function (client, message, args) {
    if (!roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply(cevaplar.noyt), message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).then(x => setTimeout(() => {
      message.delete().catch(err => { })
    }, 7500));
    let uye = message.mentions.members.first();
    if (!uye && args[0]) {
      try {
        uye = await message.guild.members.fetch(args[0]).catch(() => null);
      } catch (err) { }
    }
    if (!uye) return message.reply(cevaplar.üye).then(s => setTimeout(() => s.delete().catch(err => { }), 5000))
    let data = await leftRoles.findOne({ _id: uye.id })

    // Kullanıcı jailde değil ve veri yoksa
    if (!data && !uye.roles.cache.has(roller.jailRolü)) {
      return message.reply({ content: `${uye} üyesi zaten cezalıdan çıkarılmış ve eski rolleri (varsa) verilmiş durumda.` }).then(s => setTimeout(() => s.delete().catch(err => { }), 10000));
    }

    // Veri yoksa ve jaildeyse (eski roller kaydedilmemiş)
    if (!data && uye.roles.cache.has(roller.jailRolü)) {
      return message.reply({ content: `${uye} üyesinin kayıtlı eski rolü bulunmuyor. Kullanıcı jail atıldığında roller otomatik kaydedilir.` }).then(s => setTimeout(() => s.delete().catch(err => { }), 10000));
    }

    // Komut başlangıç logu
    client.logger.log(`[ESKIROL] ${message.author.tag} (${message.author.id}), ${uye.user.tag} (${uye.id}) üyesinin eski rollerini sorguluyor...`, "cmd");

    let load = await message.reply({ content: `${uye.user.username || uye.user.tag} üyesinin çıkmadan önceki yetki rolleri listeleniyor. Lütfen bekleyin...` })

    // Rolleri formatla - hem mevcut hem silinmiş rolleri göster
    const roles = data._roles || [];
    const formattedRoles = roles.map(roleId => {
      const role = message.guild.roles.cache.get(roleId);
      if (role) {
        return `${role} (${role.name})`;
      } else {
        // Rol silinmişse ID'sini göster
        return `\`Silinmiş Rol\` (<@&${roleId}>)`;
      }
    });

    if (formattedRoles.length === 0) {
      return load.edit({ content: null, embeds: [new genEmbed().setDescription(`${uye} isimli üyenin kayıtlı eski rolü bulunamadı.`)] }).then(s => setTimeout(() => s.delete().catch(err => { }), 10000));
    }

    let Row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("tanımla")
        .setLabel("Üstüne Tanımla!")
        .setStyle(ButtonStyle.Secondary)
    )
    load.edit({
      content: null, components: [Row], embeds: [new genEmbed().setDescription(`Aşağı da ${uye} isimli üyenin sunucudan atılmadan/çıkmadan önceki rol veya rolleri listelenmektedir. 

**Rol(ler) şunlardır**:
${formattedRoles.join("\n")}`)]
    })

    let filter = (i) => i.user.id == message.author.id
    let collector = load.createMessageComponentCollector({ filter: filter, max: 1, time: 30000 })
    collector.on('collect', async (i) => {
      if (i.customId == "tanımla") {
        // Kullanıcı hala jaildeyse, jail'den de çıkar
        const Jail = require('../../../../Global/Databases/Schemas/Punitives.Jails');
        const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');

        if (uye.roles.cache.has(roller.jailRolü)) {
          // Jail kaydını sil ve cezayı pasif yap
          const cezakontrol = await Jail.findById(uye.id);
          if (cezakontrol) {
            await Jail.deleteOne({ _id: uye.id });
            await Punitives.updateOne({ No: cezakontrol.No }, { $set: { "Active": false, Expried: Date.now(), Remover: message.author.id } }, { upsert: true });
          }
        }

        // Sadece mevcut olan rolleri ver (silinmiş rolleri atla)
        let rol = (data._roles || []).filter(x => message.guild.roles.cache.get(x))

        if (rol.length > 0) {
          try {
            await uye.roles.set(rol);

            // Başarılı rol ataması logu
            const roleNames = rol.map(r => message.guild.roles.cache.get(r)).filter(r => r).map(r => r.name).join(", ");
            client.logger.log(`[ESKIROL] ${message.author.tag} (${message.author.id}), ${uye.user.tag} (${uye.id}) üyesine eski rollerini tanımladı. Verilen roller: ${roleNames}`, "cmd");

            // Log kanalına bildirim gönder
            let rolVerEmbed = new genEmbed()
              .setDescription(`${uye} isimli üyeye <t:${String(Date.now()).slice(0, 10)}:R> ${message.author} tarafından **eski rolleri** tanımlandı.${uye.roles.cache.has(roller.jailRolü) ? ' (Cezalıdan da çıkarıldı)' : ''}\n\n**Verilen Roller:**\n${rol.map(r => `<@&${r}>`).join(", ")}`)
              .setFooter({ text: `Komut: eskirol` });
            sendLog({ guildID: message.guild.id, channelName: "rol-ver-log", content: { embeds: [rolVerEmbed] }, type: "embed" }).catch(() => { });

            i.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${uye} isimli üyenin rollerine eski rolleri tanımlandı${uye.roles.cache.has(roller.jailRolü) ? ' ve cezalıdan çıkarıldı' : ''}.\n\n**Tanımlanan Roller:** ${rol.map(r => `<@&${r}>`).join(", ")}`, flags: MessageFlags.Ephemeral })
          } catch (err) {
            client.logger.log(`[ESKIROL HATA] ${message.author.tag} (${message.author.id}), ${uye.user.tag} (${uye.id}) üyesine rol verirken hata: ${err.message}`, "error");
            i.reply({ content: `Rol verilirken bir hata oluştu: ${err.message}`, flags: MessageFlags.Ephemeral }).catch(() => { });
            return;
          }
        } else {
          client.logger.log(`[ESKIROL] ${message.author.tag} (${message.author.id}), ${uye.user.tag} (${uye.id}) üyesine eski rol tanımlamaya çalıştı ancak mevcut rol bulunamadı (tüm roller silinmiş).`, "cmd");
          i.reply({ content: `Bu üyenin verilebilecek mevcut rolü bulunmuyor (tüm rolleri silinmiş olabilir).`, flags: MessageFlags.Ephemeral }).catch(() => { });
        }

        // Veriyi sil
        await leftRoles.deleteOne({ _id: uye.id })
      }
    })
    collector.on('end', async (i) => {
      load.delete().catch(err => { })
    })
  }
};



