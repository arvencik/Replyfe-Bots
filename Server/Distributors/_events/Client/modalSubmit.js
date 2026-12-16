const { Client, Message, ActionRowBuilder, ButtonBuilder, StringSelectMenuBuilder, ButtonStyle, Collection, PermissionFlagsBits, ChannelType, MessageFlags } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const dcmodal = require('discord-modals');
const {
  Modal,
  TextInputComponent,
  showModal,
  SelectMenuComponent,
} = dcmodal;module.exports = async (modal) => {
  let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
  if (!guild) {
    await modal.deferReply({ flags: MessageFlags.Ephemeral })
    return await modal.followUp({ content: `Sistemsel hata oluştu.`, flags: MessageFlags.Ephemeral })
  }
  let uye = guild.members.cache.get(modal.user.id)
  if (!uye) {
    await modal.deferReply({ flags: MessageFlags.Ephemeral })
    return await modal.followUp({ content: `Sistemsel hata oluştu.`, flags: MessageFlags.Ephemeral })
  }


  if (modal.customId == "isimDüzenleme") {
    if (!uye.roles.cache.has(roller.boosterRolü) && (roller.özelRoller && !roller.özelRoller.some(x => uye.roles.cache.has(x))) && !uye.permissions.has(PermissionFlagsBits.Administrator) && !uye.permissions.has(PermissionFlagsBits.ManageRoles)) {
      await modal.deferReply({ flags: MessageFlags.Ephemeral })
      return await modal.followUp({ content: `Sunucumuza **boost* basmanız gerekmektedir.` })
    }
    if (ayarlar.type && ayarlar.isimyas) {
      if (roller.Yetkiler.some(x => uye.roles.cache.has(x)) && !roller.kurucuRolleri.some(oku => uye.roles.cache.has(oku)) && !uye.permissions.has(PermissionFlagsBits.Administrator)) {
        let isim = modal.getTextInputValue('isim')
        let Nickname = uye.nickname.replace(ayarlar.tagsiz, "").replace(ayarlar.tag, "").replace(" ", "").split(" | ")[0]
        if (Nickname && uye.manageable) {
          // Rename fonksiyonunu kullan
          await uye.Rename(isim, uye, "Modal İsim Değiştirme");
          await modal.deferReply({ flags: MessageFlags.Ephemeral })
          return await modal.followUp({ content: `Başarılı şekilde sunucuda isminiz güncellendi.` })
        } else {
          await modal.deferReply({ flags: MessageFlags.Ephemeral })
          return await modal.followUp({ content: `İsim değiştirirken bir hata oluştu veya botun yetkisi size yetmiyor.` })
        }
      }
    }
    let isim = modal.getTextInputValue('isim')
    if (uye.manageable) {
      // Rename fonksiyonunu kullan (tag mantığı Rename içinde yapılıyor)
      try {
        await uye.Rename(isim, uye, "Modal İsim Değiştirme");
        await modal.deferReply({ flags: MessageFlags.Ephemeral })
        return await modal.followUp({ content: `Başarılı şekilde sunucuda isminiz güncellendi.` })
      } catch (err) {
        await modal.deferReply({ flags: MessageFlags.Ephemeral })
        return await modal.followUp({ content: `İsim değiştirirken bir hata oluştu veya botun yetkisi size yetmiyor.` })
      }
    } else {
      await modal.deferReply({ flags: MessageFlags.Ephemeral })
      return await modal.followUp({ content: `İsim değiştirirken bir hata oluştu veya botun yetkisi size yetmiyor.` })
    }
  }

  if (modal.customId == "sunucuDüzenleme") {
    let isim = modal.getTextInputValue('name');
    let resim = modal.getTextInputValue('avatar');
    let arkaplan = modal.getTextInputValue('banner')
    let gerçekleşenİşlemler = []

    let eskiIsim = guild.name
    let eskiAvatar = guild.iconURL({})
    let eskiBanner = guild.bannerURL({})

    if (isim && isim.length > 0 && isim != eskiIsim) {
      await guild.setName(isim)
      gerçekleşenİşlemler.push(`İsim Değişimi`)
    }

    if (resim && resim.length > 0 && resim != eskiAvatar) {
      await guild.setIcon(resim)
      gerçekleşenİşlemler.push(`Resim Değişimi`)
    }

    if (arkaplan && arkaplan.length > 0 && arkaplan != eskiBanner) {
      await guild.setBanner(arkaplan)
      gerçekleşenİşlemler.push(`Banner Değişimi`)
    }

    if (gerçekleşenİşlemler.length > 0) {
      let logKanal = guild.kanalBul("guild-log")
      if (logKanal) logKanal.send({
        embeds: [new genEmbed().setColor("Orange")
          .setFooter({ text: uye.user.tag + " tarafından güncellendi.", iconURL: uye.user.avatarURL({}) })
          .setDescription(`${guild.name} sunucusunda güncelleme ${uye} tarafından yapıldı.

**Sunucu İsmi**: \` ${isim ? isim != eskiIsim ? `${eskiIsim} -> ${isim}` : `Değişmedi!` : `Değişmedi!`} \`
**Sunucu Resmi**: \` ${resim ? resim != eskiAvatar ? `Değişti!` : `Değişmedi!` : `Değişmedi!`} \`
**Sunucu Banner**: \` ${arkaplan ? arkaplan != eskiBanner ? `Değişti!` : `Değişmedi!` : `Değişmedi!`} \`
`)
          .addFields({
            name: `Gerçekleşen Ayarlar`, value: `\`\`\`
${gerçekleşenİşlemler.join("\n")}
\`\`\``})]
      })
      await modal.deferReply({ flags: MessageFlags.Ephemeral })
      return await modal.followUp({
        embeds: [new genEmbed().setColor("Green").setDescription(`Başarıyla ${guild.name} sunucusu üzerinde işlem(ler) <t:${String(Date.now()).slice(0, 10)}:F> tarihinde gerçekleştirildi/güncelleştirildi.

**Aşağıda gerçekleşen işlemler tamamlandı**:
\`\`\`
${gerçekleşenİşlemler.join("\n")}
\`\`\``)], flags: MessageFlags.Ephemeral
      })
    } else {
      await modal.deferReply({ flags: MessageFlags.Ephemeral })
      return await modal.followUp({ content: `Sunucu üzerinde bir değişiklik yapılmadı.`, flags: MessageFlags.Ephemeral })
    }

  }
}

module.exports.config = {
  Event: "modalSubmit"
}