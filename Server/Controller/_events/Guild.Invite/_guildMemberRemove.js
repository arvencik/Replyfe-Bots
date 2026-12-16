const { GuildMember, Collection } = require('discord.js');
const GUILD_INVITE = require('../../../../Global/Databases/Schemas/Global.Guild.Invites');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const { buildLeaveLog, buildBotLog } = require('../../../../Global/Functions/InviteLog');
let Upstaff
/**
 * 
 * @param {GuildMember} member 
 */

module.exports = async (member) => {
  Upstaff = require('../../../../Global/Plugins/Staff/_index');
  if (member.guild.id != sistem.SERVER.ID) return;

  try {
    const _findServer = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
    if (!_findServer?.Ayarlar) return;
    const _set = global._set = _findServer.Ayarlar

    const channel = client.channels.cache.get(_set.davetKanalı);
    if (!channel) return;
    const send = (payload) => channel.send(payload).catch(err => console.error('[INVITE-LOG] Gönderilemedi:', err?.message || err));

    if (member.user.bot) return send(buildBotLog(member, false));

    const inviteMemberData = await GUILD_INVITE.findOne({ userID: member.user.id });
    if (!inviteMemberData?.Inviter) {
      return send(buildLeaveLog(member, { source: 'unknown' }));
    }

    if (inviteMemberData.Inviter === member.guild.id) {
      // Sayaç eksiye düşmesin
      const vanityData = await GUILD_INVITE.findOneAndUpdate(
        { guildID: member.guild.id, userID: member.guild.id, total: { $gt: 0 } }, { $inc: { total: -1 } }, { new: true }
      ) || await GUILD_INVITE.findOne({ guildID: member.guild.id, userID: member.guild.id });
      return send(buildLeaveLog(member, { source: 'vanity', stats: vanityData }));
    }

    const inviter = await client.users.fetch(inviteMemberData.Inviter).catch(() => null);
    const inviterInfo = { id: inviteMemberData.Inviter, username: inviter?.username || 'Bilinmeyen Kullanıcı' };
    let inviterData;
    if (Date.now() - member.user.createdTimestamp <= 1000 * 60 * 60 * 24 * 7) {
      inviterData = await GUILD_INVITE.findOne({ guildID: member.guild.id, userID: inviteMemberData.Inviter });
    } else {
      const inviteOwn = member.guild.members.cache.get(inviteMemberData.Inviter);
      inviterData = await GUILD_INVITE.findOneAndUpdate(
        { guildID: member.guild.id, userID: inviteMemberData.Inviter, total: { $gt: 0 } }, { $inc: { leave: 1, total: -1 } }, { new: true }
      ) || await GUILD_INVITE.findOne({ guildID: member.guild.id, userID: inviteMemberData.Inviter });
      if (inviteOwn && _statSystem.system) Promise.resolve(Upstaff.removePoint(inviteOwn.id, -_statSystem.points.invite, "Invite")).catch(() => { })
    }
    return send(buildLeaveLog(member, { source: 'invite', inviter: inviterInfo, stats: inviterData }));
  } catch (err) {
    console.error('[INVITE-LOG] Ayrılma işlenemedi:', err?.message || err);
  }
}

module.exports.config = {
  Event: "guildMemberRemove"
}

