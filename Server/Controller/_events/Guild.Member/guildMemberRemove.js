const Users = require('../../../../Global/Databases/Schemas/Client.Users')
const { genEmbed } = require("../../../../Global/Init/Embed");
const Roles = require('../../../../Global/Databases/Schemas/Guards/GuildMember.Roles.Backup');
const leftRoles = require('../../../../Global/Databases/Schemas/Users.Left.Roles');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const Settings = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, AuditLogEvent } = require("discord.js");

/**
* @param {Client} client 
*/

module.exports = async (member) => {
  if (member.guild.id !== sistem.SERVER.ID) return;

  // Taglı çıkış logu
  const _findServer = await Settings.findOne({ guildID: sistem.SERVER.ID });
  if (_findServer && _findServer.Ayarlar) {
    const hasNameTag = _findServer.Ayarlar.tag && member.user.username.includes(_findServer.Ayarlar.tag);
    let hasPrimaryGuild = false;

    // Guild badge kontrolü
    if (_findServer.Ayarlar.guildtag) {
      try {
        const memberData = await client.rest.get(`/guilds/${member.guild.id}/members/${member.id}`);
        const primaryGuildData = memberData.user?.primary_guild || {};
        const primaryGuildId = primaryGuildData.identity_guild_id || null;
        const identityEnabled = primaryGuildData.identity_enabled ?? null;
        hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
      } catch (err) {
        // Hata durumunda sessizce devam et
      }
    }

    // İsimde tag VEYA guild badge varsa log at
    if (hasNameTag || hasPrimaryGuild) {
      let removeTagLog = member.guild.kanalBul("tag-log");
      if (removeTagLog) {
        let Row = new ActionRowBuilder()
          .addComponents(
            new ButtonBuilder()
              .setCustomId("onukap")
              .setLabel("İlgilen!")
              .setEmoji("support")
              .setStyle(ButtonStyle.Secondary)
          );

        const tagType = hasNameTag && hasPrimaryGuild ? "isim tagı ve guild badge" : hasNameTag ? "isim tagı" : "guild badge";
        const currentTaggedCount = member.guild.members.cache.filter(x => {
          const hasTag = _findServer.Ayarlar.tag && x.user.username.includes(_findServer.Ayarlar.tag);
          return hasTag;
        }).size;

        let embed = new genEmbed()
          .setDescription(`${member} üyesi sunucudan ayrıldı ve <@&${_findServer.Ayarlar.tagRolü}> ailemizden ayrıldı! (${tagType})\nAnlık olarak sunucuda bulunan taglı sayımız: **${currentTaggedCount}**`)
          .setColor("Red");
        removeTagLog.send({ embeds: [embed], components: [Row] });
      }
    }
  }

  let kanalBul = member.guild.kanalBul("ayrılanlar")
  if (kanalBul) kanalBul.send({ content: `${member}`, embeds: [new genEmbed().setDescription(`${member} (\`${member.id}\`) üyesi sunucudan <t:${String(Date.now()).slice(0, 10)}:R> (<t:${String(Date.now()).slice(0, 10)}:F>) ayrıldı.`)] })
  if (member.roles.cache.has(roller.jailRolü) || member.roles.cache.has(roller.şüpheliRolü) || member.roles.cache.has(roller.underworldRolü) || member.roles.cache.has(roller.yasaklıTagRolü) || (roller.kayıtsızRolleri && roller.kayıtsızRolleri.some(rol => member.roles.cache.has(rol)))) return;
  member.Left()
}

module.exports.config = {
  Event: "guildMemberRemove"
};

client.on("guildMemberRemove", async (member) => {
  if (member.guild.id !== sistem.SERVER.ID) return;
  await Roles.deleteOne({ _id: member.id })

  // Cezalı veya kayıtsız değilse rollerini kaydet
  if (!member.roles.cache.has(roller.jailRolü) &&
    !member.roles.cache.has(roller.şüpheliRolü) &&
    !member.roles.cache.has(roller.underworldRolü) &&
    !member.roles.cache.has(roller.yasaklıTagRolü) &&
    !(roller.kayıtsızRolleri && roller.kayıtsızRolleri.some(rol => member.roles.cache.has(rol)))) {

    let rolleri = member.roles.cache.filter(x => x.name !== "@everyone").map(x => x.id);
    if (rolleri.length > 0) {
      await leftRoles.updateOne({ _id: member.id }, { $set: { "_roles": rolleri } }, { upsert: true });
    }
  }

  let detay = client.users.cache.get(member.id)
  if (detay) {
    await GUILD_SETTINGS.updateOne({ guildID: member.guild.id }, {
      $set: {
        [`Caches.latest`]: {
          id: detay.id,
          avatarURL: detay.displayAvatarURL({}),
          username: detay.username
        }
      }
    }, { upsert: true })
  }
})

client.on("guildMemberRemove", async (member) => {
  if (member.guild.id !== sistem.SERVER.ID) return;
  let entry = await member.guild.fetchAuditLogs({ type: AuditLogEvent.MemberKick }).then(audit => audit.entries.first());
  if (!entry || !entry.executor || entry.createdTimestamp <= Date.now() - 5000) return
  await Users.updateOne({ _id: entry.executor.id }, { $inc: { "Uses.Kick": 1 } }, { upsert: true })
})