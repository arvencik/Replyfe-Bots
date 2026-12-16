/**
 * İstatistik komutlarında üye seçimi:
 * 1) Mention
 * 2) Tam Discord snowflake (17–20 hane)
 * 3) Kalan metinle tam / kısmi isim eşleşmesi
 *
 * 17 haneden kısa saf sayılar üye aramasında yok sayılır (ID değildir).
 */
function resolveStatMember(message, args) {
  const mention = message.mentions.members.first();
  if (mention) return mention;

  const isSnowflake = (s) => /^\d{17,20}$/.test(String(s || "").trim());

  for (const a of args) {
    const t = String(a).trim();
    if (isSnowflake(t)) {
      const m = message.guild.members.cache.get(t);
      if (m) return m;
    }
  }

  const nameTokens = args.filter((a) => {
    const s = String(a).trim();
    if (isSnowflake(s)) return false;
    if (/^\d+$/.test(s) && s.length < 17) return false;
    return true;
  });

  const q = nameTokens.join(" ").trim().toLowerCase();
  if (q.length >= 2) {
    const exact = message.guild.members.cache.find(
      (x) =>
        x.user.username.toLowerCase() === q ||
        (x.user.globalName && x.user.globalName.toLowerCase() === q) ||
        x.displayName.toLowerCase() === q
    );
    if (exact) return exact;

    const partial = message.guild.members.cache.find(
      (x) =>
        x.user.username.toLowerCase().includes(q) ||
        x.displayName.toLowerCase().includes(q)
    );
    if (partial) return partial;
  }

  return message.member;
}

module.exports = { resolveStatMember };
