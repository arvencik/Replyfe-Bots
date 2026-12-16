const { GuildMember, Collection, AuditLogEvent } = require('discord.js');
const GUILD_INVITE = require('../../../../Global/Databases/Schemas/Global.Guild.Invites');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const { rozetTrack } = require('../../../Voucher/_commands/Staffs/Rozet');
const { buildJoinLog, buildBotLog } = require('../../../../Global/Functions/InviteLog');
let Upstaff

const _inviteQueue = [];
let _processing = false;
async function processQueue() {
  if (_processing) return;
  _processing = true;
  while (_inviteQueue.length > 0) {
    const fn = _inviteQueue.shift();
    try { await fn(); } catch (e) { console.error('[INVITE-QUEUE]', e); }
  }
  _processing = false;
}

/**
 * 
 * @param {GuildMember} member 
 */

module.exports = async (member) => {
  Upstaff = require('../../../../Global/Plugins/Staff/_index');

  if (member.guild.id != sistem.SERVER.ID) return;

  _inviteQueue.push(() => handleMemberAdd(member));
  processQueue();
}

async function handleMemberAdd(member) {
  const _findServer = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
  if (!_findServer?.Ayarlar) return;
  const _set = global._set = _findServer.Ayarlar

  const channel = client.channels.cache.get(_set.davetKanalı);
  if (!channel) return;
  const send = (payload) => channel.send(payload).catch(err => console.error('[INVITE-LOG] Gönderilemedi:', err?.message || err));

  if (member.user.bot) {
    const entry = await member.guild.fetchAuditLogs({ type: AuditLogEvent.BotAdd, limit: 5 })
      .then(audit => audit.entries.find(e => e.target?.id === member.id) || null).catch(() => null);
    return send(buildBotLog(member, true, entry?.executor || null));
  }

  const guildInvites = client.invites.get(member.guild.id) || new Collection()
  const invites = await member.guild.invites.fetch().catch(() => null);
  if (!invites) return send(buildJoinLog(member, { source: 'unknown' }));
  const invite = invites.find((inv) => guildInvites.has(inv.code) && inv.uses > guildInvites.get(inv.code).uses) || member.guild.vanityURLCode;
  const cacheInvites = new Collection();
  invites.map((inv) => { cacheInvites.set(inv.code, { code: inv.code, uses: inv.uses, inviter: inv.inviter }); });
  client.invites.set(member.guild.id, cacheInvites);

  if (!invite) {
    return send(buildJoinLog(member, { source: 'unknown' }));
  }

  if (invite === member.guild.vanityURLCode) {
    await GUILD_INVITE.findOneAndUpdate({ userID: member.user.id }, { $set: { Inviter: member.guild.id } }, { upsert: true });
    const vanityData = await GUILD_INVITE.findOneAndUpdate({ guildID: member.guild.id, userID: member.guild.id }, { $inc: { total: 1 }, $push: { Invites: { memberID: member.id, date: Date.now() } } }, { upsert: true, new: true });
    return send(buildJoinLog(member, { source: 'vanity', stats: vanityData }));
  }

  // Davet sahibi bilinmiyorsa (silinmiş/sistem daveti) kayıt tutulamaz
  if (!invite.inviter?.id) {
    return send(buildJoinLog(member, { source: 'unknown', code: invite.code, uses: invite.uses }));
  }

  const inviteOwn = member.guild.members.cache.get(invite.inviter.id);
  await GUILD_INVITE.findOneAndUpdate({ userID: member.user.id }, { $set: { Inviter: invite.inviter.id } }, { upsert: true });
  const isFake = Date.now() - member.user.createdTimestamp <= 1000 * 60 * 60 * 24 * 7;
  const inviterData = await GUILD_INVITE.findOneAndUpdate(
    { guildID: member.guild.id, userID: invite.inviter.id },
    { $inc: isFake ? { fake: 1, regular: 1 } : { total: 1, regular: 1 }, $push: { Invites: { memberID: member.id, date: Date.now() } } },
    { upsert: true, new: true }
  );

  if (!isFake && inviteOwn) {
    await Upstaff.addPoint(inviteOwn.id, _statSystem.points.invite, "Invite").catch(() => { })
    rozetTrack(inviteOwn.id, member.guild, 'davet', 1).catch(() => { });
    inviteOwn.Leaders("davet", _statSystem.points.invite, { type: "INVITE", user: member.id })
    inviteOwn.Leaders("invite", _statSystem.points.invite, { type: "INVITE", user: member.id })
  }

  return send(buildJoinLog(member, {
    source: 'invite',
    inviter: { id: invite.inviter.id, username: invite.inviter.username },
    stats: inviterData,
    code: invite.code,
    uses: invite.uses,
  }));
}

module.exports.config = {
  Event: "guildMemberAdd"
}