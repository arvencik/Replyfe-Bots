const {
  ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize,
  MessageFlags,
} = require('discord.js');

const NEW_ACCOUNT_MS = 7 * 24 * 60 * 60 * 1000;
const fmt = (n) => Number(n || 0).toLocaleString('tr-TR');
const unix = (ms) => Math.floor(ms / 1000);
// Kod bloğu içinde kullanılır: biçimlendirme etkisizdir, yalnızca ters tırnak bozabilir
const safeName = (name) => String(name || 'Bilinmiyor').replace(/`/g, "'");

/** _emojis.json anahtarından emoji; bulunamazsa boş döner ve satır emojisiz yazılır. */
function emo(guild, key) {
  const e = key ? guild.emojiGöster(key) : '';
  return e ? `${e} ` : '';
}

function duration(ms) {
  const min = Math.max(0, Math.floor(ms / 60000));
  const d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
  if (d >= 365) { const y = Math.floor(d / 365), mo = Math.floor((d % 365) / 30); return mo ? `${y} yıl ${mo} ay` : `${y} yıl`; }
  if (d >= 30) { const mo = Math.floor(d / 30), rd = d % 30; return rd ? `${mo} ay ${rd} gün` : `${mo} ay`; }
  if (d > 0) return h ? `${d} gün ${h} saat` : `${d} gün`;
  if (h > 0) return m ? `${h} saat ${m} dakika` : `${h} saat`;
  return min > 0 ? `${m} dakika` : 'birkaç saniye';
}

/**
 * @param {object} o
 * @param {'invite'|'vanity'|'unknown'} o.source  Davetin kaynağı
 * @param {{ id: string, username: string } | null} o.inviter
 * @param {{ total?: number, regular?: number, leave?: number, fake?: number, bonus?: number } | null} o.stats
 */
function inviterLines(guild, { source, inviter, stats }) {
  const lines = [];
  if (source === 'invite' && inviter) {
    lines.push(`${emo(guild, emojiler.reply)}**Davet Eden** · <@${inviter.id}> (\`${safeName(inviter.username)}\`)`);
    if (stats) {
      const total = (stats.total || 0) + (stats.bonus || 0);
      lines.push(`${emo(guild, emojiler.Stat)}**Toplam Davet** · **${fmt(total)}** · Gerçek ${fmt(stats.regular)} · Ayrılan ${fmt(stats.leave)} · Sahte ${fmt(stats.fake)}`);
    }
  } else if (source === 'vanity') {
    lines.push(`${emo(guild, emojiler.reply)}**Davet Eden** · Özel URL${guild.vanityURLCode ? ` (\`discord.gg/${guild.vanityURLCode}\`)` : ''}`);
    if (stats) lines.push(`${emo(guild, emojiler.Stat)}**Özel URL ile Gelen** · **${fmt(stats.total)}**`);
  } else {
    lines.push(`${emo(guild, emojiler.reply)}**Davet Eden** · Tespit edilemedi`);
  }
  return lines;
}

function wrap(guild, avatarURL, header, body, footer) {
  const section = new SectionBuilder()
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${header}\n${body.join('\n')}`));
  if (avatarURL) section.setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarURL));
  const container = new ContainerBuilder().addSectionComponents(section);
  if (footer) {
    container
      .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${footer}`));
  }
  return { components: [container], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } };
}

/**
 * Sunucuya katılma logu.
 * @param {import('discord.js').GuildMember} member
 * @param {{ source: 'invite'|'vanity'|'unknown', inviter?: { id: string, username: string } | null, stats?: object | null, code?: string | null, uses?: number | null }} info
 */
function buildJoinLog(member, info) {
  const guild = member.guild;
  const created = member.user.createdTimestamp;
  const isNew = Date.now() - created < NEW_ACCOUNT_MS;
  const body = [
    `${emo(guild, emojiler.uye)}**Kullanıcı** · ${member} (\`${safeName(member.user.username)}\`)`,
    `${emo(guild, emojiler.Görev?.Takvim)}**Kullanıcı ID** · \`${member.id}\``,
    ...inviterLines(guild, { source: info.source, inviter: info.inviter || null, stats: info.stats || null }),
    `${emo(guild, emojiler.saat)}**Hesap** · <t:${unix(created)}:D> (<t:${unix(created)}:R>)`,
    isNew ? `${emo(guild, emojiler.unlem)}**Uyarı** · Hesap 7 günden yeni${info.source === 'invite' ? ', davet sahte sayıldı' : ''}.` : null,
    `${emo(guild, emojiler.home)}**Sunucu** · **${fmt(guild.memberCount)}** üye oldu`,
  ].filter(Boolean);
  const footer = [
    info.code ? `Davet kodu: ${info.code}${Number.isFinite(info.uses) ? ` · ${fmt(info.uses)} kullanım` : ''}` : null,
    `Katılım <t:${unix(Date.now())}:R>`,
  ].filter(Boolean).join(' · ');
  return wrap(guild, member.user.displayAvatarURL({ extension: 'png', size: 256 }),
    `### ${emo(guild, emojiler.plus)}Bir kullanıcı sunucumuza katıldı`, body, footer);
}

/**
 * Sunucudan ayrılma logu.
 * @param {import('discord.js').GuildMember} member
 * @param {{ source: 'invite'|'vanity'|'unknown', inviter?: { id: string, username: string } | null, stats?: object | null }} info
 */
function buildLeaveLog(member, info) {
  const guild = member.guild;
  const roles = member.roles?.cache
    ? [...member.roles.cache.values()].filter(r => r.id !== guild.id).sort((a, b) => b.position - a.position)
    : [];
  const roleText = roles.length
    ? `${roles.slice(0, 5).map(r => `<@&${r.id}>`).join(', ')}${roles.length > 5 ? ` ve ${roles.length - 5} rol daha` : ''}`
    : 'Rolü yoktu';
  const body = [
    `${emo(guild, emojiler.uye)}**Kullanıcı** · <@${member.id}> (\`${safeName(member.user.username)}\`)`,
    `${emo(guild, emojiler.Görev?.Takvim)}**Kullanıcı ID** · \`${member.id}\``,
    ...inviterLines(guild, { source: info.source, inviter: info.inviter || null, stats: info.stats || null }),
    member.joinedTimestamp ? `${emo(guild, emojiler.saat)}**Sunucuda Kaldığı Süre** · ${duration(Date.now() - member.joinedTimestamp)} (<t:${unix(member.joinedTimestamp)}:D>)` : null,
    `${emo(guild, emojiler.tac)}**Rolleri** · ${roleText}`,
    `${emo(guild, emojiler.home)}**Sunucu** · **${fmt(guild.memberCount)}** kişi kaldı`,
  ].filter(Boolean);
  return wrap(guild, member.user.displayAvatarURL({ extension: 'png', size: 256 }),
    `### ${emo(guild, emojiler.eksi)}Bir kullanıcı sunucumuzdan ayrıldı`, body, `Ayrılma <t:${unix(Date.now())}:R>`);
}

/** Bot ekleme / çıkarma için kısa log. */
function buildBotLog(member, joined, executor) {
  const guild = member.guild;
  const body = [
    `${emo(guild, emojiler.uye)}**Bot** · ${member} (\`${safeName(member.user.username)}\`)`,
    `${emo(guild, emojiler.Görev?.Takvim)}**Bot ID** · \`${member.id}\``,
    joined && executor ? `${emo(guild, emojiler.reply)}**Ekleyen** · <@${executor.id}> (\`${safeName(executor.username)}\`)` : null,
  ].filter(Boolean);
  return wrap(guild, member.user.displayAvatarURL({ extension: 'png', size: 256 }),
    `### ${emo(guild, joined ? emojiler.plus : emojiler.eksi)}${joined ? 'Sunucuya bir bot eklendi' : 'Sunucudan bir bot ayrıldı'}`, body, null);
}

module.exports = { buildJoinLog, buildLeaveLog, buildBotLog };
