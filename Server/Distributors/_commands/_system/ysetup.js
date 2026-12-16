const { MessageFlags } = require("discord.js");
const {
  Client, Message,
  ActionRowBuilder, StringSelectMenuBuilder, RoleSelectMenuBuilder, ChannelSelectMenuBuilder,
  ButtonBuilder, ButtonStyle,
  ModalBuilder, TextInputBuilder, TextInputStyle,
  PermissionFlagsBits, ChannelType
} = require("discord.js");
const GUILD_SETTINGS = require("../../../../Global/Databases/Schemas/Global.Guild.Settings");
const { genEmbed } = require("../../../../Global/Init/Embed");
const _settings = require("../../../../Global/Settings/_settings.js");
const emojiler = require("../../../../Global/Settings/_emojis.json");
const { ROZET_SLOTLARI, GOREV_TIPLERI, slotRolId, mergeGorev, bildirimKanali, bildirimRolleri } = require("../../../../Global/Config/Rozet.Config");

/* ---- emoji JSON yardımcıları ---- */
function emo(guild, key) {
  try {
    const name = (emojiler && emojiler[key]) || key;
    const e = guild && guild.emojiGöster ? guild.emojiGöster(name) : null;
    if (e && e.id) return { id: e.id, name: e.name, animated: !!e.animated };
  } catch (_) {}
  return undefined;
}
function emoTxt(guild, key) {
  try {
    const name = (emojiler && emojiler[key]) || key;
    const e = guild && guild.emojiGöster ? guild.emojiGöster(name) : null;
    if (e && e.id) return e.toString() + " ";
  } catch (_) {}
  return "";
}

/* ----------------------------------------------------------------------------
 *  .ysetup — Yetki Kurulum Paneli
 *  Tamamen menü/seçici tabanlı. Yetki alanına ait tüm ayarlar buradan yapılır;
 *  alan adı yazmaya gerek yoktur. Değerler .setup ile aynı yapıda saklanır:
 *    GUILD_SETTINGS.Ayarlar.<alan>
 *  Ayrıca yetkili rol kurulumu (sıralı altyetki mantığı):
 *    GUILD_SETTINGS.Ayarlar._staffs / yetkiYonetimDefaults / puanliYetkiSistemi
 * -------------------------------------------------------------------------- */

/* ---- alan metadata (hem statdeğişken hem değişkenler birleşik) ---- */
const FIELD_MAP = (() => {
  const map = {};
  for (const arr of [_settings.statdeğişken || [], _settings.değişkenler || []]) {
    for (const f of arr) if (f && f.name) map[f.name] = f;
  }
  return map;
})();

/* ---- yetki alanına ait kategoriler ---- */
const CATEGORIES = [
  { id: "kademe", label: "Yönetim Kademeleri", ek: "staff", desc: "Kurucu / üst / orta / alt yönetim rolleri", fields: ["kurucuRolleri", "üstYönetimRolleri", "yönetimRolleri", "altYönetimRolleri", "returnRolleri"] },
  { id: "temel", label: "Temel Yetki Rolleri", ek: "Tag", desc: "Başlangıç yetki, alt yetki, sağda görünen roller", fields: ["başlangıçYetki", "altilkyetki", "Yetkiler", "rolPanelRolleri"] },
  { id: "yukselme", label: "Yetki Yükseltme", ek: "Stat", desc: "Yükseltici roller ve yükseltim sınırı", fields: ["yükselticiRoller", "limitliYükselticiRolleri", "yükseltimSınırı"] },
  { id: "ceza", label: "Ceza Yetkileri", ek: "Cezalandırıldı", desc: "Ban / jail / mute / uyarı atabilecek roller", fields: ["banHammer", "jailHammer", "voiceMuteHammer", "muteHammer", "warnHammer"] },
  { id: "limit", label: "Yetki Limitleri", ek: "saat", desc: "Ceza atma limitleri", fields: ["kayıtsızLimit", "muteLimit", "voiceMuteLimit", "jailLimit", "banLimit", "reklamLimit"] },
  { id: "sorumlu", label: "Sorumlular & Oryantasyon", ek: "info", desc: "Sorumlu rolleri ve oryantasyon ayarları", fields: ["oryantasyonSorumlusu", "oryantasyonZorunluluğu", "oryantasyonZorunluRoller", "sorunÇözmeciler", "mazeretSorumlusu", "dcSorumlusu", "vkSorumlusu", "streamerSorumlusu", "etkinlikSorumlusu"] },
  { id: "log", label: "Yetki Logları", ek: "mesaj", desc: "Terfi / yetki salma / sıralama kanalları", fields: ["TerfiLog", "yetkiSalmaKanalı", "yetkiliSıralamaKanalı"] },
  { id: "diger", label: "Diğer Yetki Ayarları", ek: "AsagiListGri", desc: "Yasaklı tag, taglı alım, çekiliş, yasaklı roller", fields: ["yetkiliYasaklıTag", "yetkiliTaglıAlım", "çekilişHakkı", "yasaklıRoller"] },
  { id: "staff", label: "Yetkili Rol Kurulumu", ek: "staff", desc: "Yetki rolleri + sıralı altyetkiler + terfi gereksinimleri", special: true }
];

const TIERS = ["alt", "orta", "ust", "kurucu"];
const TIER_LABEL = { alt: "Alt Yönetim", orta: "Orta Yönetim", ust: "Üst Yönetim", kurucu: "Kurucu" };
const { yetkiYonetimDefaults: YETKI_DEFAULTS } = _settings;

/* ---- 3 yetki sistemi modu ---- */
const SYSTEMS = [
  { id: "gorev", label: "Görev Sistemi", ek: "Stat", desc: "Yetki atlama görev tamamlama ile" },
  { id: "rozet", label: "Rozet Sistemi", ek: "Tag", desc: "Yetki atlama rozet / sorumluluk ile" },
  { id: "puan", label: "Puan Sistemi", ek: "Stat", desc: "Yetki atlama puan ile" }
];
const SYSTEM_LABEL = { gorev: "Görev", rozet: "Rozet", puan: "Puan" };
function aktifSistem(ayarlar) {
  if (ayarlar && SYSTEM_LABEL[ayarlar.yetkiSistemi]) return ayarlar.yetkiSistemi;
  // geriye dönük: eski puanliYetkiSistemi
  return ayarlar && ayarlar.puanliYetkiSistemi === false ? "gorev" : "puan";
}
async function setSistem(mode) {
  // seçilen modu yaz + motor geriye dönük çalışsın diye puanliYetkiSistemi'ni senkronize et
  await GUILD_SETTINGS.updateOne(
    { guildID: guildID() },
    { $set: { "Ayarlar.yetkiSistemi": mode, "Ayarlar.puanliYetkiSistemi": mode === "puan" } },
    { upsert: true }
  );
}

/* ---- draft state (rol ekleme çok-adımlı) ---- */
const staffDraft = new Map(); // userId -> { rol, alt:Set, t:Timeout }
function setDraft(uid, data) {
  const cur = staffDraft.get(uid) || { alt: new Set() };
  clearTimeout(cur.t);
  const next = { ...cur, ...data };
  next.t = setTimeout(() => staffDraft.delete(uid), 10 * 60 * 1000);
  staffDraft.set(uid, next);
  return next;
}

/* ---- toplu silme taslağı ---- */
const bulkDelDraft = new Map(); // userId -> { secili:Set, t:Timeout }
function bulkDelSecili(uid) {
  const cur = bulkDelDraft.get(uid) || { secili: new Set() };
  clearTimeout(cur.t);
  cur.t = setTimeout(() => bulkDelDraft.delete(uid), 10 * 60 * 1000);
  bulkDelDraft.set(uid, cur);
  return cur.secili;
}
function bulkDelPayload(guild, staffs, secili) {
  const liste = staffs.slice(0, 100);
  const rows = [];
  for (let p = 0; p * 25 < liste.length; p++) {
    const parca = liste.slice(p * 25, p * 25 + 25);
    rows.push(new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder().setCustomId(`ysetup_staff_bulksel:${p}`)
        .setPlaceholder(liste.length > 25 ? `Silinecek roller (${p * 25 + 1}-${p * 25 + parca.length})` : "Silinecek rolleri seç")
        .setMinValues(0).setMaxValues(parca.length)
        .addOptions(parca.map(s => ({ label: `${s.No}. ${guild.roles.cache.get(s.rol)?.name || s.rol}`.slice(0, 100), value: s.rol, default: secili.has(s.rol) })))
    ));
  }
  rows.push(new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("ysetup_staff_bulkok").setLabel(`Seçilenleri Sil (${secili.size})`).setStyle(ButtonStyle.Danger).setEmoji(emo(guild, "Iptal") || "🗑️").setDisabled(secili.size === 0),
    new ButtonBuilder().setCustomId("ysetup_staff_bulkno").setLabel("Vazgeç").setStyle(ButtonStyle.Secondary)
  ));
  return {
    content: `${emoTxt(guild, "eksi")}**Toplu Yetkili Rol Sil** — silmek istediğin yetki rollerini seç, sonra **Seçilenleri Sil** ile onayla.${staffs.length > 100 ? `\n-# Sadece ilk 100 rol gösteriliyor (toplam ${staffs.length}).` : ""}\n-# Roller sunucudan silinmez, sadece yetki sisteminden çıkarılır.`,
    components: rows
  };
}

/* ---- yardımcılar ---- */
function guildID() { return (global.sistem && global.sistem.SERVER && global.sistem.SERVER.ID) || null; }
function yetkili(member) {
  if (!member) return false;
  return member.permissions.has(PermissionFlagsBits.Administrator) ||
    (Array.isArray(global.sistem?.OWNERS) && global.sistem.OWNERS.includes(member.id)) ||
    member.guild.ownerId === member.id;
}
async function getAyarlar() {
  const doc = await GUILD_SETTINGS.findOne({ guildID: guildID() });
  return (doc && doc.Ayarlar && typeof doc.Ayarlar === "object") ? doc.Ayarlar : {};
}
async function setField(name, value) {
  await GUILD_SETTINGS.updateOne({ guildID: guildID() }, { $set: { [`Ayarlar.${name}`]: value } }, { upsert: true });
}

function parseIntInRange(v, min, max) {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  const t = Math.trunc(n);
  return (t < min || t > max) ? null : t;
}
function normId(v) { const r = String(v || "").trim(); return /^\d{5,25}$/.test(r) ? r : null; }
function snowflakeList(v) {
  const a = Array.isArray(v) ? v : String(v || "").split(/[\s,;]+/);
  return [...new Set(a.map(normId).filter(Boolean))].slice(0, 200);
}
function reqBucket(raw, fallback) {
  const s = (raw && typeof raw === "object") ? raw : {};
  const b = (fallback && typeof fallback === "object") ? fallback : {};
  const p = (v, fb = 0) => { const x = parseIntInRange(v, 0, 2000000); if (x != null) return x; const f = parseIntInRange(fb, 0, 2000000); return f == null ? 0 : f; };
  return { Ses: p(s.Ses, b.Ses), Yayın: p(s.Yayın, b.Yayın), Davet: p(s.Davet, b.Davet), Mesaj: p(s.Mesaj, b.Mesaj), Gün: p(s.Gün, b.Gün) };
}
function defaultBuckets(ayarlar) {
  const src = (ayarlar && ayarlar.yetkiYonetimDefaults && typeof ayarlar.yetkiYonetimDefaults === "object") ? ayarlar.yetkiYonetimDefaults : {};
  const out = {};
  for (const t of TIERS) out[t] = reqBucket(src[t], YETKI_DEFAULTS[t]);
  return out;
}
function normalizeStaffs(list) {
  const src = Array.isArray(list) ? list : [];
  const seen = new Set(); const out = [];
  for (const item of src) {
    const rol = normId(item && item.rol);
    if (!rol || seen.has(rol)) continue;
    seen.add(rol);
    out.push({
      rol, exrol: snowflakeList(item && item.exrol),
      Puan: parseIntInRange(item && item.Puan, 0, 10000000) || 0,
      No: out.length + 1, Atlama: !!(item && item.Atlama),
      Gereksinimler: reqBucket(item && item.Gereksinimler)
    });
  }
  return out;
}
async function saveStaffs(list) {
  await GUILD_SETTINGS.updateOne({ guildID: guildID() }, { $set: { "Ayarlar._staffs": normalizeStaffs(list) } }, { upsert: true });
}

function channelTypesFor(ctype) {
  switch ((ctype || "").toUpperCase()) {
    case "TEXT": return [ChannelType.GuildText, ChannelType.GuildAnnouncement];
    case "VOICE": return [ChannelType.GuildVoice, ChannelType.GuildStageVoice];
    case "CATEGORY": return [ChannelType.GuildCategory];
    default: return [ChannelType.GuildText, ChannelType.GuildVoice, ChannelType.GuildCategory];
  }
}

/* ---- mevcut değer gösterimi ---- */
function showValue(guild, field, val) {
  const t = field.type;
  if (val === undefined || val === null || (Array.isArray(val) && !val.length) || val === "") return "`Ayarlı değil`";
  if (t === "rol") return `<@&${val}>`;
  if (t === "kanal") return `<#${val}>`;
  if (t === "roller") return val.map(r => `<@&${r}>`).join(", ") || "`Ayarlı değil`";
  if (t === "kanallar") return val.map(c => `<#${c}>`).join(", ") || "`Ayarlı değil`";
  if (t === "acmali" || t === "type") return val ? "🟢 Açık" : "🔴 Kapalı";
  if (t === "cogul") return (Array.isArray(val) ? val : [val]).map(x => `\`${x}\``).join(", ") || "`Ayarlı değil`";
  return `\`${val}\``;
}

/* ---- panel bileşenleri ---- */
function categoryRow(guild) {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder().setCustomId("ysetup_cat").setPlaceholder("Bir ayar kategorisi seç")
      .addOptions(CATEGORIES.map(c => ({ label: c.label, value: c.id, emoji: emo(guild, c.ek), description: c.desc.slice(0, 100) })))
  );
}
async function mainEmbed(guild) {
  const ayarlar = await getAyarlar();
  const staffs = normalizeStaffs(ayarlar._staffs);
  return new genEmbed().setTitle(`${emoTxt(guild, "staff")}Yetki Kurulum Paneli`).setColor("Blurple")
    .setDescription([
      `**Aktif Yetki Sistemi:** ${SYSTEM_LABEL[aktifSistem(ayarlar)]}`,
      `**Kayıtlı Yetkili Rol:** ${staffs.length} adet`,
      "",
      "Aşağıdaki menüden bir kategori seç; ayarları tamamen menülerden yap."
    ].join("\n"));
}
function reqModal(customId, title, prefill = {}) {
  return new ModalBuilder().setCustomId(customId).setTitle(title.slice(0, 45)).addComponents(
    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("Puan").setLabel("Puan (0 = kapalı)").setStyle(TextInputStyle.Short).setRequired(false).setValue(String(prefill.Puan ?? 0))),
    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("Ses").setLabel("Ses gereksinimi (saat)").setStyle(TextInputStyle.Short).setRequired(false).setValue(String(prefill.Ses ?? 0))),
    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("Yayın").setLabel("Yayın gereksinimi (saat)").setStyle(TextInputStyle.Short).setRequired(false).setValue(String(prefill.Yayın ?? 0))),
    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("DavetMesaj").setLabel("Davet,Mesaj (virgülle)").setStyle(TextInputStyle.Short).setRequired(false).setValue(`${prefill.Davet ?? 0},${prefill.Mesaj ?? 0}`)),
    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("Gün").setLabel("Gün gereksinimi").setStyle(TextInputStyle.Short).setRequired(false).setValue(String(prefill.Gün ?? 0)))
  );
}
function parseReqModal(i, Puan) {
  const dm = (i.fields.getTextInputValue("DavetMesaj") || "0,0").split(",");
  return {
    Puan: parseIntInRange(Puan, 0, 10000000) || 0,
    Gereksinimler: reqBucket({ Ses: i.fields.getTextInputValue("Ses"), Yayın: i.fields.getTextInputValue("Yayın"), Davet: dm[0], Mesaj: dm[1], Gün: i.fields.getTextInputValue("Gün") })
  };
}
/* ---- hiyerarşide 1 üstteki rolü bul (@everyone ve bot/entegrasyon rolleri hariç) ---- */
function nextRoleUp(guild, pos) {
  let best = null;
  guild.roles.cache.forEach(r => {
    if (r.id === guild.id || r.managed) return;
    if (r.position > pos && (!best || r.position < best.position)) best = r;
  });
  return best;
}
/* ---- merdiven sihirbazı UI (tek mesaj, i.update ile) ---- */
function ladderUI(guild, draft) {
  const rol = guild.roles.cache.get(draft.cur);
  const alt = [...draft.alt];
  const content = [
    `${emoTxt(guild, "staff")}**Yetki Merdiveni** — şu anki rol: ${rol ? `**${rol.name}**` : draft.cur} _(sıra: ${rol ? rol.position : "?"})_`,
    `Bu rolün altyetkileri: ${alt.map(r => `<@&${r}>`).join(", ") || "yok"}`,
    "",
    "-# Her rol **sadece kendi** altyetkilerini verir (bu role yükselince: bu rol + bu altyetkiler).",
    "-# **Kaydet & Üste Çık**: bu rolü kaydeder, 1 üste geçer; altyetkiler **taşınır** (değiştirmezsen aynı kalır).",
    "-# **Atla**: bu rolü atlar, 1 üste geçer (kaydetmez, altyetkiler taşınır).",
    "-# Altyetki menüsü = seçtiklerin **tam listedir** (değiştirmek için istediğin roller neyse onları seç) • **Bitir** ile çıkarsın."
  ].join("\n");
  const components = [
    new ActionRowBuilder().addComponents(new RoleSelectMenuBuilder().setCustomId("ysetup_ladder_alt").setPlaceholder("Altyetkileri değiştir").setMinValues(0).setMaxValues(25)),
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("ysetup_ladder_next").setLabel("Kaydet & Üste Çık").setStyle(ButtonStyle.Success).setEmoji(emo(guild, "Onay")),
      new ButtonBuilder().setCustomId("ysetup_ladder_skip").setLabel("Atla (1 üste)").setStyle(ButtonStyle.Secondary).setEmoji(emo(guild, "AsagiOk")),
      new ButtonBuilder().setCustomId("ysetup_ladder_done").setLabel("Bitir").setStyle(ButtonStyle.Danger).setEmoji(emo(guild, "Iptal"))
    )
  ];
  return { content, components };
}

/* ---- toplu puan modalı (sayfa başına 5 rol) ---- */
function puanModal(guild, staffs, page) {
  const dilim = staffs.slice(page, page + 5);
  const toplamSayfa = Math.ceil(staffs.length / 5);
  const modal = new ModalBuilder().setCustomId(`ysetup_points_modal:${page}`).setTitle(`Puan Düzenle (${Math.floor(page / 5) + 1}/${toplamSayfa})`.slice(0, 45));
  for (const s of dilim) {
    const rol = guild.roles.cache.get(s.rol);
    modal.addComponents(new ActionRowBuilder().addComponents(
      new TextInputBuilder().setCustomId(`p_${s.rol}`).setLabel(`${s.No}. ${(rol ? rol.name : s.rol)}`.slice(0, 45)).setStyle(TextInputStyle.Short).setRequired(false).setValue(String(s.Puan ?? 0))
    ));
  }
  return modal;
}

module.exports = {
  Isim: "ysetup",
  Komut: ["ysetup", "yetkikurulum", "yetkisetup"],
  Kullanim: "ysetup",
  Aciklama: "Yetki alanına ait tüm ayarları menülerden yapılandırır.",
  Kategori: "Yönetim",
  Extend: true,

  onLoad: function (client) {
    client.on("interactionCreate", async (i) => {
      try {
        if (!i.customId || !i.customId.startsWith("ysetup_")) return;
        if (!i.guild) return;
        const member = i.guild.members.cache.get(i.user.id) || await i.guild.members.fetch(i.user.id).catch(() => null);
        if (!yetkili(member)) return i.reply({ content: "Bu paneli kullanmak için yetkin yok.", flags: MessageFlags.Ephemeral }).catch(() => {});

        const [tag, arg] = i.customId.split(":");

        /* ===== kategori seçimi ===== */
        if (i.isStringSelectMenu() && tag === "ysetup_cat") {
          const cat = CATEGORIES.find(c => c.id === i.values[0]);
          if (!cat) return;
          if (cat.special) {
            return i.reply({
              content: `${emoTxt(i.guild, "staff")}**Yetkili Rol Kurulumu** — bir işlem seç:`,
              components: [new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder().setCustomId("ysetup_staff_act").setPlaceholder("İşlem seç").addOptions([
                  { label: "Yetki Merdiveni Kur (sıralı)", value: "ladder", emoji: emo(i.guild, "AsagiOk") },
                  { label: "Yetkili Rol Ekle / Güncelle (tekil)", value: "add", emoji: emo(i.guild, "plus") },
                  { label: "Yetkili Rolleri Listele", value: "list", emoji: emo(i.guild, "AsagiList") },
                  { label: "Yetkili Rol Sil", value: "del", emoji: emo(i.guild, "eksi") },
                  { label: "Toplu Yetkili Rol Sil", value: "bulkdel", emoji: emo(i.guild, "eksi") },
                  { label: "Tüm Yetkili Rolleri Sıfırla", value: "reset", emoji: emo(i.guild, "Iptal") },
                  { label: "Tier Gereksinim Varsayılanları", value: "def", emoji: emo(i.guild, "Stat") },
                  { label: "Yetki Sistemi (Görev/Rozet/Puan)", value: "system", emoji: emo(i.guild, "reply") },
                  { label: "Puanları Düzenle", value: "points", emoji: emo(i.guild, "Stat") },
                  { label: "Rozet Ayarları", value: "rozet", emoji: emo(i.guild, "Tag") }
                ])
              )],
              flags: MessageFlags.Ephemeral
            });
          }
          const ayarlar = await getAyarlar();
          const opts = cat.fields.filter(n => FIELD_MAP[n]).map(n => {
            const f = FIELD_MAP[n];
            return { label: (f.display || n).slice(0, 100), value: n, description: showValueShort(i.guild, f, ayarlar[n]) };
          });
          return i.reply({
            content: `${emoTxt(i.guild, cat.ek)}**${cat.label}** — düzenlemek istediğin ayarı seç:`,
            components: [new ActionRowBuilder().addComponents(
              new StringSelectMenuBuilder().setCustomId("ysetup_field").setPlaceholder("Ayar seç").addOptions(opts)
            )],
            flags: MessageFlags.Ephemeral
          });
        }

        /* ===== alan seçimi -> uygun editör ===== */
        if (i.isStringSelectMenu() && tag === "ysetup_field") {
          const name = i.values[0];
          const f = FIELD_MAP[name];
          if (!f) return i.reply({ content: "Alan bulunamadı.", flags: MessageFlags.Ephemeral });
          const ayarlar = await getAyarlar();
          const cur = showValue(i.guild, f, ayarlar[name]);

          if (f.type === "rol" || f.type === "roller") {
            return i.reply({
              content: `**${f.display || name}**\n${f.description || ""}\nMevcut: ${cur}\n\nRol(ler)i seç:`,
              components: [new ActionRowBuilder().addComponents(
                new RoleSelectMenuBuilder().setCustomId(`ysetup_edrole:${name}`).setPlaceholder("Rol seç").setMinValues(0).setMaxValues(f.type === "rol" ? 1 : 25)
              )],
              flags: MessageFlags.Ephemeral
            });
          }
          if (f.type === "kanal" || f.type === "kanallar") {
            return i.reply({
              content: `**${f.display || name}**\n${f.description || ""}\nMevcut: ${cur}\n\nKanal(lar) seç:`,
              components: [new ActionRowBuilder().addComponents(
                new ChannelSelectMenuBuilder().setCustomId(`ysetup_edchan:${name}`).setPlaceholder("Kanal seç").setChannelTypes(channelTypesFor(f.ctype)).setMinValues(0).setMaxValues(f.type === "kanal" ? 1 : 25)
              )],
              flags: MessageFlags.Ephemeral
            });
          }
          if (f.type === "acmali" || f.type === "type") {
            const yeni = !(ayarlar[name] === true);
            await setField(name, yeni);
            return i.reply({ content: `**${f.display || name}** artık ${yeni ? "🟢 Açık" : "🔴 Kapalı"}.`, flags: MessageFlags.Ephemeral });
          }
          // tekil / puan / sayı / cogul -> modal
          const prefillVal = Array.isArray(ayarlar[name]) ? ayarlar[name].join(", ") : (ayarlar[name] ?? "");
          const modal = new ModalBuilder().setCustomId(`ysetup_edmodal:${name}`).setTitle((f.display || name).slice(0, 45)).addComponents(
            new ActionRowBuilder().addComponents(
              new TextInputBuilder().setCustomId("val").setLabel(f.type === "cogul" ? "Değerler (virgülle)" : "Değer").setStyle(f.type === "cogul" ? TextInputStyle.Paragraph : TextInputStyle.Short).setRequired(false).setValue(String(prefillVal).slice(0, 4000))
            )
          );
          return i.showModal(modal);
        }

        /* ===== editör: rol ===== */
        if (i.isRoleSelectMenu() && tag === "ysetup_edrole") {
          const f = FIELD_MAP[arg];
          const value = f.type === "rol" ? (i.values[0] || null) : i.values;
          await setField(arg, value);
          return i.reply({ content: `${emoTxt(i.guild, "Onay")}**${f.display || arg}** güncellendi: ${showValue(i.guild, f, value)}`, flags: MessageFlags.Ephemeral });
        }
        /* ===== editör: kanal ===== */
        if (i.isChannelSelectMenu() && tag === "ysetup_edchan") {
          const f = FIELD_MAP[arg];
          const value = f.type === "kanal" ? (i.values[0] || null) : i.values;
          await setField(arg, value);
          return i.reply({ content: `${emoTxt(i.guild, "Onay")}**${f.display || arg}** güncellendi: ${showValue(i.guild, f, value)}`, flags: MessageFlags.Ephemeral });
        }
        /* ===== editör: modal (tekil/cogul) ===== */
        if (i.isModalSubmit() && tag === "ysetup_edmodal") {
          const f = FIELD_MAP[arg];
          const raw = (i.fields.getTextInputValue("val") || "").trim();
          const value = f.type === "cogul" ? [...new Set(raw.split(/[\s,;]+/).map(x => x.trim()).filter(Boolean))] : raw;
          await setField(arg, value);
          return i.reply({ content: `${emoTxt(i.guild, "Onay")}**${f.display || arg}** güncellendi: ${showValue(i.guild, f, value)}`, flags: MessageFlags.Ephemeral });
        }

        /* ===== STAFF: işlem menüsü ===== */
        if (i.isStringSelectMenu() && tag === "ysetup_staff_act") {
          const act = i.values[0];
          const ayarlar = await getAyarlar();
          if (act === "ladder") {
            return i.reply({
              content: `${emoTxt(i.guild, "AsagiOk")}**Yetki Merdiveni** — başlangıç (en alt) yetki rolünü seç. Sonra 1 üstteki role doğru tırmanacağız.`,
              components: [new ActionRowBuilder().addComponents(new RoleSelectMenuBuilder().setCustomId("ysetup_ladder_start").setPlaceholder("Başlangıç yetki rolü").setMinValues(1).setMaxValues(1))],
              flags: MessageFlags.Ephemeral
            });
          }
          if (act === "add") {
            return i.reply({
              content: "Eklenecek/güncellenecek **yetki rolünü** seç:",
              components: [new ActionRowBuilder().addComponents(new RoleSelectMenuBuilder().setCustomId("ysetup_staff_rol").setPlaceholder("Yetki rolü").setMinValues(1).setMaxValues(1))],
              flags: MessageFlags.Ephemeral
            });
          }
          if (act === "list") {
            const staffs = normalizeStaffs(ayarlar._staffs);
            const sistem = aktifSistem(ayarlar);
            if (!staffs.length) return i.reply({ content: "Kayıtlı yetkili rol yok.", flags: MessageFlags.Ephemeral });
            const lines = staffs.map(s => {
              const rol = i.guild.roles.cache.get(s.rol); const g = s.Gereksinimler;
              const d = sistem === "puan" ? `Puan: ${s.Puan}` : sistem === "rozet" ? `Rozet sistemi` : `Ses:${g.Ses} Yayın:${g.Yayın} Davet:${g.Davet} Mesaj:${g.Mesaj} Gün:${g.Gün}`;
              return `**${s.No}.** ${rol ? rol.name : s.rol} — ${d}${s.exrol.length ? ` • altyetki: ${s.exrol.map(r => `<@&${r}>`).join(", ")}` : ""}`;
            });
            return i.reply({ embeds: [new genEmbed().setTitle("Kayıtlı Yetkili Roller").setColor("Blurple").setDescription(lines.join("\n").slice(0, 4000))], flags: MessageFlags.Ephemeral });
          }
          if (act === "del") {
            const staffs = normalizeStaffs(ayarlar._staffs);
            if (!staffs.length) return i.reply({ content: "Silinecek yetkili rol yok.", flags: MessageFlags.Ephemeral });
            return i.reply({
              content: "Silinecek yetkili rolü seç:",
              components: [new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId("ysetup_staff_del").setPlaceholder("Sil").addOptions(
                staffs.slice(0, 25).map(s => ({ label: (i.guild.roles.cache.get(s.rol)?.name || s.rol).slice(0, 100), value: s.rol }))
              ))],
              flags: MessageFlags.Ephemeral
            });
          }
          if (act === "bulkdel") {
            const staffs = normalizeStaffs(ayarlar._staffs);
            if (!staffs.length) return i.reply({ content: "Silinecek yetkili rol yok.", flags: MessageFlags.Ephemeral });
            const secili = bulkDelSecili(i.user.id);
            secili.clear();
            return i.reply({ ...bulkDelPayload(i.guild, staffs, secili), flags: MessageFlags.Ephemeral });
          }
          if (act === "def") {
            return i.reply({
              content: "Varsayılanını düzenleyeceğin tier'i seç:",
              components: [new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId("ysetup_staff_def").setPlaceholder("Tier").addOptions(TIERS.map(t => ({ label: TIER_LABEL[t], value: t }))))],
              flags: MessageFlags.Ephemeral
            });
          }
          if (act === "system") {
            const aktif = aktifSistem(ayarlar);
            return i.reply({
              content: `Aktif yetki sistemi: **${SYSTEM_LABEL[aktif]}**\nDeğiştirmek için seç:`,
              components: [new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder().setCustomId("ysetup_staff_system").setPlaceholder("Yetki sistemi seç")
                  .addOptions(SYSTEMS.map(s => ({ label: s.label, value: s.id, emoji: emo(i.guild, s.ek), description: s.desc.slice(0, 100), default: s.id === aktif })))
              )],
              flags: MessageFlags.Ephemeral
            });
          }
          if (act === "points") {
            const staffs = normalizeStaffs(ayarlar._staffs);
            if (!staffs.length) return i.reply({ content: "Önce yetkili rol ekle, sonra puan düzenleyebilirsin.", flags: MessageFlags.Ephemeral });
            return i.showModal(puanModal(i.guild, staffs, 0));
          }
          if (act === "reset") {
            const staffs = normalizeStaffs(ayarlar._staffs);
            return i.reply({
              content: `${emoTxt(i.guild, "Iptal")}**${staffs.length}** kayıtlı yetkili rolün **tamamı** silinecek. Emin misin?`,
              components: [new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("ysetup_staff_reset_ok").setLabel("Evet, hepsini sil").setStyle(ButtonStyle.Danger).setEmoji(emo(i.guild, "Iptal")),
                new ButtonBuilder().setCustomId("ysetup_staff_reset_no").setLabel("Vazgeç").setStyle(ButtonStyle.Secondary)
              )],
              flags: MessageFlags.Ephemeral
            });
          }
          if (act === "rozet") {
            return i.reply({
              content: `${emoTxt(i.guild, "Tag")}**Rozet Ayarları** — ne yapmak istiyorsun?`,
              components: [new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder().setCustomId("ysetup_rozet_menu").setPlaceholder("İşlem seç").addOptions([
                  { label: "Rozet Rollerini Eşle", value: "rolmap", description: "Her sorumluluk/denetleyici için sunucudaki rolü seç", emoji: emo(i.guild, "staff") },
                  { label: "Rozet Görev Hedefleri", value: "gorev", description: "Haftalık mesaj / ses / kayıt vb. hedefleri", emoji: emo(i.guild, "Stat") },
                  { label: "Bildirim Kanalı", value: "kanal", description: "Rozet tamamlanınca bildirimin gideceği kanal", emoji: emo(i.guild, "mesaj") },
                  { label: "Bildirimde Etiketlenecek Roller", value: "etiket", description: "Rozet bildiriminde etiketlenecek roller", emoji: emo(i.guild, "info") },
                  { label: "Mevcut Ayarları Göster", value: "ozet", description: "Tüm rozet rolleri, hedefler ve bildirim ayarları", emoji: emo(i.guild, "AsagiList") }
                ])
              )],
              flags: MessageFlags.Ephemeral
            });
          }
        }

        /* ===== ROZET: ayarlar menüsü ===== */
        if (i.isStringSelectMenu() && tag === "ysetup_rozet_menu") {
          const act = i.values[0];
          const ayarlar = await getAyarlar();
          if (act === "rolmap" || act === "gorev") {
            const opts = Object.entries(ROZET_SLOTLARI).map(([slot, d]) => {
              const rolId = slotRolId(slot, ayarlar);
              const rol = rolId ? i.guild.roles.cache.get(rolId) : null;
              const desc = act === "rolmap"
                ? (rol ? `Bağlı rol: @${rol.name}` : rolId ? "Bağlı rol sunucuda bulunamadı" : "Rol bağlanmamış")
                : `Hedefler: ${Object.entries(mergeGorev(slot, ayarlar.rozetGorevler, rolId)).map(([k, v]) => `${(GOREV_TIPLERI[k] || {}).label || k} ${v}`).join(", ")}`;
              return { label: `${d.icon} ${d.isim}`.slice(0, 100), value: slot, description: desc.slice(0, 100) };
            });
            return i.reply({
              content: act === "rolmap"
                ? `${emoTxt(i.guild, "staff")}**Rozet Rollerini Eşle** — rolünü bağlamak istediğin rozeti seç:`
                : `${emoTxt(i.guild, "Stat")}**Rozet Görev Hedefleri** — hedeflerini düzenlemek istediğin rozeti seç:`,
              components: [new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder().setCustomId(act === "rolmap" ? "ysetup_rozet_slot" : "ysetup_rozet_sel").setPlaceholder("Rozet seç").addOptions(opts)
              )],
              flags: MessageFlags.Ephemeral
            });
          }
          if (act === "kanal") {
            const mevcut = bildirimKanali(ayarlar);
            return i.reply({
              content: `**Rozet Bildirim Kanalı**\nMevcut: ${i.guild.channels.cache.has(mevcut) ? `<#${mevcut}>` : "`Ayarlanmamış / bulunamadı`"}\n\nKanal seç:`,
              components: [new ActionRowBuilder().addComponents(
                new ChannelSelectMenuBuilder().setCustomId("ysetup_rozet_kanal").setPlaceholder("Kanal seç").setChannelTypes([ChannelType.GuildText]).setMinValues(1).setMaxValues(1)
              )],
              flags: MessageFlags.Ephemeral
            });
          }
          if (act === "etiket") {
            const mevcut = bildirimRolleri(ayarlar).filter(r => i.guild.roles.cache.has(r));
            return i.reply({
              content: `**Bildirimde Etiketlenecek Roller**\nMevcut: ${mevcut.length ? mevcut.map(r => `<@&${r}>`).join(", ") : "`Yok`"}\n\nRolleri seç (hiç seçmezsen etiket atılmaz):`,
              components: [new ActionRowBuilder().addComponents(
                new RoleSelectMenuBuilder().setCustomId("ysetup_rozet_etiket").setPlaceholder("Rol seç").setMinValues(0).setMaxValues(10)
              )],
              flags: MessageFlags.Ephemeral
            });
          }
          if (act === "ozet") {
            const satirlar = Object.entries(ROZET_SLOTLARI).map(([slot, d]) => {
              const rolId = slotRolId(slot, ayarlar);
              const rolStr = rolId && i.guild.roles.cache.has(rolId) ? `<@&${rolId}>` : "`Bağlı değil`";
              const hedef = Object.entries(mergeGorev(slot, ayarlar.rozetGorevler, rolId)).map(([k, v]) => `${(GOREV_TIPLERI[k] || {}).label || k}: ${v}`).join(" • ");
              return `${d.icon} **${d.isim}** → ${rolStr}\n-# ${hedef}`;
            });
            const kanal = bildirimKanali(ayarlar);
            const etiket = bildirimRolleri(ayarlar).filter(r => i.guild.roles.cache.has(r));
            satirlar.push("", `**Bildirim Kanalı:** ${i.guild.channels.cache.has(kanal) ? `<#${kanal}>` : "`Ayarlanmamış`"}`, `**Etiketlenecek Roller:** ${etiket.length ? etiket.map(r => `<@&${r}>`).join(", ") : "`Yok`"}`);
            return i.reply({ embeds: [new genEmbed().setTitle("Rozet Ayarları").setColor("Blurple").setDescription(satirlar.join("\n").slice(0, 4000))], flags: MessageFlags.Ephemeral });
          }
        }

        /* ===== ROZET: rol eşleme ===== */
        if (i.isStringSelectMenu() && tag === "ysetup_rozet_slot") {
          const slot = i.values[0];
          const d = ROZET_SLOTLARI[slot];
          if (!d) return i.reply({ content: "Rozet bulunamadı.", flags: MessageFlags.Ephemeral });
          const rolId = slotRolId(slot, await getAyarlar());
          return i.reply({
            content: `**${d.icon} ${d.isim}**\nMevcut: ${rolId && i.guild.roles.cache.has(rolId) ? `<@&${rolId}>` : "`Bağlı değil`"}\n\nBu rozete bağlanacak rolü seç (hiç seçmezsen bu rozet kapatılır):`,
            components: [new ActionRowBuilder().addComponents(
              new RoleSelectMenuBuilder().setCustomId(`ysetup_rozet_rol:${slot}`).setPlaceholder("Rol seç").setMinValues(0).setMaxValues(1)
            )],
            flags: MessageFlags.Ephemeral
          });
        }
        if (i.isRoleSelectMenu() && tag === "ysetup_rozet_rol") {
          const d = ROZET_SLOTLARI[arg];
          if (!d) return i.reply({ content: "Rozet bulunamadı.", flags: MessageFlags.Ephemeral });
          const rolId = i.values[0] || "";
          if (rolId) {
            const ayarlar = await getAyarlar();
            const cakisan = Object.keys(ROZET_SLOTLARI).find(s => s !== arg && slotRolId(s, ayarlar) === rolId);
            if (cakisan) return i.reply({ content: `${emoTxt(i.guild, "Iptal")}<@&${rolId}> zaten **${ROZET_SLOTLARI[cakisan].isim}** rozetine bağlı. Bir rol yalnızca bir rozete bağlanabilir.`, flags: MessageFlags.Ephemeral });
          }
          await GUILD_SETTINGS.updateOne({ guildID: guildID() }, { $set: { [`Ayarlar.rozetRolleri.${arg}`]: rolId } }, { upsert: true });
          return i.reply({ content: `${emoTxt(i.guild, "Onay")}**${d.isim}** ${rolId ? `artık <@&${rolId}> rolüne bağlı.` : "kapatıldı (rol bağlı değil)."}\n-# Değişiklik en geç 1 dakika içinde tüm botlarda geçerli olur.`, flags: MessageFlags.Ephemeral });
        }

        /* ===== ROZET: bildirim kanalı / etiket rolleri ===== */
        if (i.isChannelSelectMenu() && tag === "ysetup_rozet_kanal") {
          const kanal = i.values[0];
          await setField("rozetBildirimKanali", kanal);
          return i.reply({ content: `${emoTxt(i.guild, "Onay")}Rozet bildirimleri artık <#${kanal}> kanalına gidecek.`, flags: MessageFlags.Ephemeral });
        }
        if (i.isRoleSelectMenu() && tag === "ysetup_rozet_etiket") {
          await setField("rozetBildirimRolleri", i.values);
          return i.reply({ content: `${emoTxt(i.guild, "Onay")}Rozet bildiriminde etiketlenecek roller: ${i.values.length ? i.values.map(r => `<@&${r}>`).join(", ") : "`Yok`"}`, flags: MessageFlags.Ephemeral });
        }

        /* ===== ROZET: rozet seçildi -> görev modalı ===== */
        if (i.isStringSelectMenu() && tag === "ysetup_rozet_sel") {
          const slot = i.values[0];
          const d = ROZET_SLOTLARI[slot];
          if (!d) return i.reply({ content: "Rozet bulunamadı.", flags: MessageFlags.Ephemeral });
          const ayarlar = await getAyarlar();
          const merged = mergeGorev(slot, ayarlar.rozetGorevler, slotRolId(slot, ayarlar));
          const keys = Object.keys(d.gorevDefault || {}).slice(0, 5);
          const modal = new ModalBuilder().setCustomId(`ysetup_rozet_modal:${slot}`).setTitle(`${d.isim} Görevleri`.slice(0, 45));
          for (const k of keys) {
            const g = GOREV_TIPLERI[k] || {};
            modal.addComponents(new ActionRowBuilder().addComponents(
              new TextInputBuilder().setCustomId(`g_${k}`).setLabel(`${g.label || k}${g.birim ? ` (${g.birim})` : ""}`.slice(0, 45)).setStyle(TextInputStyle.Short).setRequired(false).setValue(String(merged[k] ?? 0))
            ));
          }
          return i.showModal(modal);
        }
        /* ===== ROZET: görev modalı submit ===== */
        if (i.isModalSubmit() && tag === "ysetup_rozet_modal") {
          const slot = arg;
          const d = ROZET_SLOTLARI[slot];
          if (!d) return i.reply({ content: "Rozet bulunamadı.", flags: MessageFlags.Ephemeral });
          const keys = Object.keys(d.gorevDefault || {});
          const yeni = {};
          const özet = [];
          for (const k of keys) {
            let v; try { v = i.fields.getTextInputValue(`g_${k}`); } catch (_) { continue; }
            const g = GOREV_TIPLERI[k] || {};
            const n = parseIntInRange(v, g.min != null ? g.min : 0, g.max != null ? g.max : 1000000);
            if (n != null) { yeni[k] = n; özet.push(`${g.label || k}: ${n}`); }
          }
          await GUILD_SETTINGS.updateOne({ guildID: guildID() }, { $set: { [`Ayarlar.rozetGorevler.${slot}`]: yeni } }, { upsert: true });
          return i.reply({ content: `${emoTxt(i.guild, "Onay")}**${d.isim}** görevleri güncellendi.\n${özet.join(" • ") || "(değer girilmedi)"}\n-# Değişiklik en geç 1 dakika içinde tüm botlarda geçerli olur.`, flags: MessageFlags.Ephemeral });
        }

        /* ===== STAFF: tümünü sıfırla onay ===== */
        if (i.isButton() && tag === "ysetup_staff_reset_ok") {
          await saveStaffs([]);
          return i.update({ content: `${emoTxt(i.guild, "Onay")}Tüm yetkili roller sıfırlandı. Artık temiz başlayabilirsin.`, components: [] });
        }
        if (i.isButton() && tag === "ysetup_staff_reset_no") {
          return i.update({ content: "İptal edildi, hiçbir şey silinmedi.", components: [] });
        }

        /* ===== MERDİVEN: başlangıç rolü seçildi ===== */
        if (i.isRoleSelectMenu() && tag === "ysetup_ladder_start") {
          const rol = i.values[0];
          const mevcut = normalizeStaffs((await getAyarlar())._staffs).find(s => s.rol === rol);
          const d = setDraft(i.user.id, { cur: rol, alt: new Set(mevcut?.exrol || []) });
          return i.update(ladderUI(i.guild, d));
        }
        /* ===== MERDİVEN: altyetkileri değiştir (üzerine yazar) ===== */
        if (i.isRoleSelectMenu() && tag === "ysetup_ladder_alt") {
          const d = staffDraft.get(i.user.id);
          if (!d || !d.cur) return i.reply({ content: "Merdiven oturumu bitti, baştan başla.", flags: MessageFlags.Ephemeral });
          d.alt = new Set(i.values.filter(x => x !== d.cur));
          setDraft(i.user.id, { alt: d.alt });
          return i.update(ladderUI(i.guild, d));
        }
        /* ===== MERDİVEN: kaydet & üste çık ===== */
        if (i.isButton() && tag === "ysetup_ladder_next") {
          const d = staffDraft.get(i.user.id);
          if (!d || !d.cur) return i.reply({ content: "Merdiven oturumu bitti, baştan başla.", flags: MessageFlags.Ephemeral });
          // mevcut rolü kaydet (puan/gereksinim korunur)
          const list = normalizeStaffs((await getAyarlar())._staffs);
          const idx = list.findIndex(s => s.rol === d.cur);
          if (idx === -1) list.push({ rol: d.cur, exrol: [...d.alt], Puan: 0, Atlama: false, Gereksinimler: reqBucket({}) });
          else list[idx] = { ...list[idx], exrol: [...d.alt] };
          await saveStaffs(list);
          const curRol = i.guild.roles.cache.get(d.cur);
          const up = curRol ? nextRoleUp(i.guild, curRol.position) : null;
          if (!up) {
            staffDraft.delete(i.user.id);
            return i.update({ content: `${emoTxt(i.guild, "Onay")}**${curRol ? curRol.name : d.cur}** kaydedildi. En üst role ulaşıldı, merdiven tamamlandı. ${emoTxt(i.guild, "staff")}`, components: [] });
          }
          // Altyetkiler ÜST role TAŞINIR (değiştirmezsen aynı kalır, istersen değiştirirsin)
          const d2 = setDraft(i.user.id, { cur: up.id, alt: new Set(d.alt) });
          return i.update(ladderUI(i.guild, d2));
        }
        /* ===== MERDİVEN: atla (kaydetmeden 1 üste) ===== */
        if (i.isButton() && tag === "ysetup_ladder_skip") {
          const d = staffDraft.get(i.user.id);
          if (!d || !d.cur) return i.reply({ content: "Merdiven oturumu bitti, baştan başla.", flags: MessageFlags.Ephemeral });
          const curRol = i.guild.roles.cache.get(d.cur);
          const up = curRol ? nextRoleUp(i.guild, curRol.position) : null;
          if (!up) {
            staffDraft.delete(i.user.id);
            return i.update({ content: `${emoTxt(i.guild, "Iptal")}Daha üstte rol yok, merdiven bitti.`, components: [] });
          }
          const d2 = setDraft(i.user.id, { cur: up.id });
          return i.update(ladderUI(i.guild, d2));
        }
        /* ===== MERDİVEN: bitir ===== */
        if (i.isButton() && tag === "ysetup_ladder_done") {
          staffDraft.delete(i.user.id);
          return i.update({ content: `${emoTxt(i.guild, "Onay")}Yetki merdiveni tamamlandı.`, components: [] });
        }

        /* ===== STAFF: yetki sistemi seçildi ===== */
        if (i.isStringSelectMenu() && tag === "ysetup_staff_system") {
          const mode = i.values[0];
          if (!SYSTEM_LABEL[mode]) return;
          await setSistem(mode);
          return i.reply({ content: `${emoTxt(i.guild, "Onay")}Aktif yetki sistemi artık **${SYSTEM_LABEL[mode]}**.${mode === "rozet" ? "\n-# Rozet rolleri ve görev hedefleri bu panelde \"Rozet Ayarları\" menüsünden yapılır." : mode === "gorev" ? "\n-# Görev ayarları `.görevsistemi` komutundan / tier gereksinimlerinden yapılır." : "\n-# Puanları bu panelden \"Puanları Düzenle\" ile ayarlayabilirsin."}`, flags: MessageFlags.Ephemeral });
        }

        /* ===== STAFF: puan düzenleme modalı submit ===== */
        if (i.isModalSubmit() && tag === "ysetup_points_modal") {
          const page = Number(arg) || 0;
          const ayarlar = await getAyarlar();
          const list = normalizeStaffs(ayarlar._staffs);
          let değişen = 0;
          for (const s of list) {
            let v; try { v = i.fields.getTextInputValue(`p_${s.rol}`); } catch (_) { continue; }
            const n = parseIntInRange(v, 0, 10000000);
            if (n != null && n !== s.Puan) { s.Puan = n; değişen++; }
          }
          await saveStaffs(list);
          const kalan = list.length - (page + 5);
          const comps = kalan > 0 ? [new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`ysetup_points_more:${page + 5}`).setLabel(`Sonraki ${Math.min(kalan, 5)} rol`).setStyle(ButtonStyle.Primary).setEmoji(emo(i.guild, "AsagiOk"))
          )] : [];
          return i.reply({ content: `${emoTxt(i.guild, "Onay")}Puanlar güncellendi (${değişen} rol).${kalan > 0 ? `\nKalan ${kalan} rol için butona bas.` : ""}`, components: comps, flags: MessageFlags.Ephemeral });
        }
        /* ===== STAFF: puan düzenleme sonraki sayfa ===== */
        if (i.isButton() && tag === "ysetup_points_more") {
          const page = Number(arg) || 0;
          const staffs = normalizeStaffs((await getAyarlar())._staffs);
          if (page >= staffs.length) return i.reply({ content: "Başka rol yok.", flags: MessageFlags.Ephemeral });
          return i.showModal(puanModal(i.guild, staffs, page));
        }

        /* ===== STAFF: yetki rolü seçildi -> altyetki + sıra butonu ===== */
        if (i.isRoleSelectMenu() && tag === "ysetup_staff_rol") {
          const rol = i.values[0];
          const ayarlar = await getAyarlar();
          const mevcut = normalizeStaffs(ayarlar._staffs).find(s => s.rol === rol);
          setDraft(i.user.id, { rol, alt: new Set(mevcut?.exrol || []) });
          const rolObj = i.guild.roles.cache.get(rol);
          return i.reply({
            content: `Seçilen yetki rolü: **${rolObj ? rolObj.name : rol}**\nBu role yükselince verilecek **altyetkileri** seç (seçtiklerin tam listedir, üzerine yazar).\n**Hızlı Kaydet** → rol + altyetki. **Kaydet** → puan/gereksinim de gir (opsiyonel).${mevcut ? `\n_Mevcut altyetki: ${mevcut.exrol.length} rol_` : ""}`,
            components: [
              new ActionRowBuilder().addComponents(new RoleSelectMenuBuilder().setCustomId("ysetup_staff_alt").setPlaceholder("Altyetkileri seç").setMinValues(0).setMaxValues(25)),
              new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("ysetup_staff_quicksave").setLabel("Hızlı Kaydet").setStyle(ButtonStyle.Primary).setEmoji(emo(i.guild, "plus")),
                new ButtonBuilder().setCustomId("ysetup_staff_save").setLabel("Kaydet (puan/gereksinim)").setStyle(ButtonStyle.Success).setEmoji(emo(i.guild, "Onay"))
              )
            ],
            flags: MessageFlags.Ephemeral
          });
        }

        /* ===== STAFF: altyetki seçildi (üzerine yazar) ===== */
        if (i.isRoleSelectMenu() && tag === "ysetup_staff_alt") {
          const d = staffDraft.get(i.user.id);
          if (!d) return i.reply({ content: "Önce yetki rolü seç.", flags: MessageFlags.Ephemeral });
          d.alt = new Set(i.values.filter(x => x !== d.rol));
          setDraft(i.user.id, { alt: d.alt });
          return i.reply({ content: `Bu rolün altyetkileri: ${[...d.alt].map(r => `<@&${r}>`).join(", ") || "yok"}\n-# (seçtiklerin tam listedir • yalnızca bunlar verilir)\nŞimdi **Kaydet** / **Hızlı Kaydet**'e bas.`, flags: MessageFlags.Ephemeral });
        }

        /* ===== STAFF: rol sırasına göre otomatik altyetki ===== */
        if (i.isButton() && tag === "ysetup_staff_auto") {
          const d = staffDraft.get(i.user.id);
          if (!d) return i.reply({ content: "Önce yetki rolü seç.", flags: MessageFlags.Ephemeral });
          const ayarlar = await getAyarlar();
          const selRole = i.guild.roles.cache.get(d.rol);
          if (!selRole) return i.reply({ content: "Rol bulunamadı.", flags: MessageFlags.Ephemeral });
          // aday roller: tanımlı kademeler + başlangıç + mevcut staff + sağda görünenler
          // + Discord'da AYRI GÖSTERİLEN (hoisted) tüm roller (yetki merdiveni genelde hoisted'tır)
          const aday = new Set();
          for (const key of ["kurucuRolleri", "üstYönetimRolleri", "yönetimRolleri", "altYönetimRolleri", "Yetkiler", "rolPanelRolleri"]) {
            (Array.isArray(ayarlar[key]) ? ayarlar[key] : []).forEach(r => aday.add(r));
          }
          for (const key of ["başlangıçYetki", "altilkyetki"]) if (ayarlar[key]) aday.add(ayarlar[key]);
          normalizeStaffs(ayarlar._staffs).forEach(s => aday.add(s.rol));
          i.guild.roles.cache.forEach(r => { if (r.hoist) aday.add(r.id); });
          // seçilen rolün ALTINDA kalan (position < seçilen) adayları ekle (@everyone ve bot/entegrasyon rolleri hariç)
          let eklenen = 0;
          for (const rid of aday) {
            if (rid === d.rol || rid === i.guild.id) continue;
            const r = i.guild.roles.cache.get(rid);
            if (r && !r.managed && r.position < selRole.position && !d.alt.has(rid)) { d.alt.add(rid); eklenen++; }
          }
          setDraft(i.user.id, { alt: d.alt });
          if (!eklenen) return i.reply({ content: `${emoTxt(i.guild, "Iptal")}Seçilen rolün (**${selRole.name}**) altında eklenecek uygun rol bulunamadı.\n-# İpucu: yetki rollerin Discord'da **ayrı gösterilen (hoisted)** olmalı ya da bu rolün sırası yukarıda olmalı. Altyetkileri elle de seçebilirsin.`, flags: MessageFlags.Ephemeral });
          return i.reply({ content: `${emoTxt(i.guild, "AsagiOk")}Rol sırasına göre alttaki **${eklenen}** rol eklendi.\nToplam altyetki: ${[...d.alt].map(r => `<@&${r}>`).join(", ") || "yok"}\nŞimdi **Kaydet**'e bas.`, flags: MessageFlags.Ephemeral });
        }

        /* ===== STAFF: kaydet -> puan/gereksinim modalı ===== */
        if (i.isButton() && tag === "ysetup_staff_save") {
          const d = staffDraft.get(i.user.id);
          if (!d || !d.rol) return i.reply({ content: "Önce yetki rolü seç.", flags: MessageFlags.Ephemeral });
          const ayarlar = await getAyarlar();
          const mevcut = normalizeStaffs(ayarlar._staffs).find(s => s.rol === d.rol);
          return i.showModal(reqModal("ysetup_staff_modal", "Puan ve Gereksinimler", mevcut || {}));
        }

        /* ===== STAFF: hızlı kaydet (modalsız) -> sadece rol + altyetki ===== */
        if (i.isButton() && tag === "ysetup_staff_quicksave") {
          const d = staffDraft.get(i.user.id);
          if (!d || !d.rol) return i.reply({ content: "Önce yetki rolü seç.", flags: MessageFlags.Ephemeral });
          const ayarlar = await getAyarlar();
          const list = normalizeStaffs(ayarlar._staffs);
          const idx = list.findIndex(s => s.rol === d.rol);
          if (idx === -1) list.push({ rol: d.rol, exrol: [...d.alt], Puan: 0, Atlama: false, Gereksinimler: reqBucket({}) });
          else list[idx] = { ...list[idx], exrol: [...d.alt] };
          await saveStaffs(list);
          setDraft(i.user.id, { rol: d.rol, alt: d.alt });
          const rol = i.guild.roles.cache.get(d.rol);
          return i.reply({ content: `${emoTxt(i.guild, "Onay")}**${rol ? rol.name : d.rol}** kaydedildi (puansız).\nAltyetki: ${[...d.alt].map(r => `<@&${r}>`).join(", ") || "yok"}\n-# Puanı daha sonra \"Puanları Düzenle\" kısmından ayarlayabilirsin.`, flags: MessageFlags.Ephemeral });
        }

        /* ===== STAFF: modal submit -> _staffs kaydet ===== */
        if (i.isModalSubmit() && tag === "ysetup_staff_modal") {
          const d = staffDraft.get(i.user.id);
          if (!d || !d.rol) return i.reply({ content: "Oturum doldu, baştan başla.", flags: MessageFlags.Ephemeral });
          const parsed = parseReqModal(i, i.fields.getTextInputValue("Puan"));
          const ayarlar = await getAyarlar();
          const list = normalizeStaffs(ayarlar._staffs);
          const entry = { rol: d.rol, exrol: [...d.alt], Puan: parsed.Puan, Atlama: false, Gereksinimler: parsed.Gereksinimler };
          const idx = list.findIndex(s => s.rol === d.rol);
          if (idx === -1) list.push(entry); else list[idx] = { ...list[idx], ...entry };
          await saveStaffs(list);
          setDraft(i.user.id, { rol: d.rol, alt: d.alt }); // draft'ı koru: tekrar Kaydet'e basmak hata vermesin
          const rol = i.guild.roles.cache.get(entry.rol); const g = entry.Gereksinimler;
          return i.reply({ content: `${emoTxt(i.guild, "Onay")}**${rol ? rol.name : entry.rol}** kaydedildi.\nAltyetki: ${entry.exrol.map(r => `<@&${r}>`).join(", ") || "yok"}\nPuan: ${entry.Puan} • Ses:${g.Ses} Yayın:${g.Yayın} Davet:${g.Davet} Mesaj:${g.Mesaj} Gün:${g.Gün}`, flags: MessageFlags.Ephemeral });
        }

        /* ===== STAFF: sil ===== */
        if (i.isStringSelectMenu() && tag === "ysetup_staff_del") {
          const rol = i.values[0];
          const ayarlar = await getAyarlar();
          await saveStaffs(normalizeStaffs(ayarlar._staffs).filter(s => s.rol !== rol));
          const r = i.guild.roles.cache.get(rol);
          return i.reply({ content: `${emoTxt(i.guild, "Iptal")}**${r ? r.name : rol}** silindi.`, flags: MessageFlags.Ephemeral });
        }

        /* ===== STAFF: toplu silme ===== */
        if (i.isStringSelectMenu() && tag === "ysetup_staff_bulksel") {
          const sayfa = Number(arg) || 0;
          const staffs = normalizeStaffs((await getAyarlar())._staffs);
          const secili = bulkDelSecili(i.user.id);
          // bu sayfadaki eski seçimleri kaldır, yenilerini ekle
          for (const s of staffs.slice(sayfa * 25, sayfa * 25 + 25)) secili.delete(s.rol);
          for (const v of i.values) secili.add(v);
          return i.update(bulkDelPayload(i.guild, staffs, secili));
        }
        if (i.isButton() && tag === "ysetup_staff_bulkok") {
          const secili = bulkDelSecili(i.user.id);
          if (!secili.size) return i.reply({ content: "Hiç rol seçmedin.", flags: MessageFlags.Ephemeral });
          const staffs = normalizeStaffs((await getAyarlar())._staffs);
          const silinenler = staffs.filter(s => secili.has(s.rol));
          await saveStaffs(staffs.filter(s => !secili.has(s.rol)));
          bulkDelDraft.delete(i.user.id);
          const isimler = silinenler.map(s => `• ${i.guild.roles.cache.get(s.rol)?.name || s.rol}`).join("\n");
          return i.update({ content: `${emoTxt(i.guild, "Onay")}**${silinenler.length}** yetki rolü yetki sisteminden silindi:\n${isimler}`.slice(0, 2000), components: [] });
        }
        if (i.isButton() && tag === "ysetup_staff_bulkno") {
          bulkDelDraft.delete(i.user.id);
          return i.update({ content: "İptal edildi, hiçbir şey silinmedi.", components: [] });
        }

        /* ===== STAFF: tier varsayılanı seç -> modal ===== */
        if (i.isStringSelectMenu() && tag === "ysetup_staff_def") {
          const tier = i.values[0];
          if (!TIERS.includes(tier)) return;
          const defs = defaultBuckets(await getAyarlar());
          return i.showModal(reqModal(`ysetup_staff_defmodal:${tier}`, `${TIER_LABEL[tier]} Varsayılanları`, { Puan: 0, ...defs[tier] }));
        }
        /* ===== STAFF: tier varsayılanı kaydet ===== */
        if (i.isModalSubmit() && tag === "ysetup_staff_defmodal") {
          if (!TIERS.includes(arg)) return;
          const defs = defaultBuckets(await getAyarlar());
          const dm = (i.fields.getTextInputValue("DavetMesaj") || "0,0").split(",");
          defs[arg] = reqBucket({ Ses: i.fields.getTextInputValue("Ses"), Yayın: i.fields.getTextInputValue("Yayın"), Davet: dm[0], Mesaj: dm[1], Gün: i.fields.getTextInputValue("Gün") });
          await setField("yetkiYonetimDefaults", defs);
          const g = defs[arg];
          return i.reply({ content: `${emoTxt(i.guild, "Onay")}**${TIER_LABEL[arg]}** varsayılanları güncellendi. (Ses:${g.Ses} Yayın:${g.Yayın} Davet:${g.Davet} Mesaj:${g.Mesaj} Gün:${g.Gün})`, flags: MessageFlags.Ephemeral });
        }
      } catch (err) {
        console.error("[ysetup] interaction hatası:", err);
        if (i && i.isRepliable && i.isRepliable() && !i.replied && !i.deferred) i.reply({ content: "Bir hata oluştu, tekrar dene.", flags: MessageFlags.Ephemeral }).catch(() => {});
      }
    });
  },

  onRequest: async function (client, message, args) {
    if (!yetkili(message.member)) return message.reply({ content: "Bu komutu kullanmak için yetkin yok." }).then(x => setTimeout(() => x.delete().catch(() => {}), 5000));
    if (!guildID()) return message.reply({ content: "Sistem sunucusu tanımlı değil." });
    await message.channel.send({ embeds: [await mainEmbed(message.guild)], components: [categoryRow(message.guild)] });
  }
};

/* kısa değer (select description, maks 100) */
function showValueShort(guild, field, val) {
  const t = field.type;
  if (val === undefined || val === null || (Array.isArray(val) && !val.length) || val === "") return "Ayarlı değil";
  if (t === "acmali" || t === "type") return val ? "Açık" : "Kapalı";
  if (t === "rol") return guild.roles.cache.get(val)?.name || "1 rol";
  if (t === "kanal") return guild.channels.cache.get(val)?.name || "1 kanal";
  if (t === "roller") return `${val.length} rol`;
  if (t === "kanallar") return `${val.length} kanal`;
  if (t === "cogul") return (Array.isArray(val) ? val : [val]).join(", ").slice(0, 90);
  return String(val).slice(0, 90);
}
