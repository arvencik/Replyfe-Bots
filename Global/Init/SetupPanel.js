const {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, RoleSelectMenuBuilder,
  ChannelSelectMenuBuilder, ChannelType, MessageFlags, ContainerBuilder, TextDisplayBuilder,
  SeparatorBuilder, SeparatorSpacingSize, ModalBuilder, TextInputBuilder, TextInputStyle,
  PermissionFlagsBits,
} = require('discord.js');
const GUILD_SETTINGS = require('../Databases/Schemas/Global.Guild.Settings');
const tanımlar = require('../Settings/_settings');
const emojiler = require('../Settings/_emojis.json');

// _emojis.json'daki emojileri çözer (yoksa undefined → emojisiz)
function emo(guild, key) {
  try {
    const name = (emojiler && emojiler[key]) || key;
    const e = guild && guild.emojiGöster ? guild.emojiGöster(name) : null;
    if (e && e.id) return { id: e.id, name: e.name, animated: !!e.animated };
  } catch (_) {}
  return undefined;
}

// .setup ayar paneli. Panelin durumu (kategori, ayar, sayfa) düğme kimliklerinde taşınır;
// bu yüzden zaman aşımı yoktur ve bot yeniden başlasa da panel çalışmaya devam eder.
const PREFIX = 'scfg';

const KATEGORİLER = [
  { key: 'guild', label: 'Sunucu', ek: 'home' },
  { key: 'register', label: 'Kayıt', ek: 'Tag' },
  { key: 'channel', label: 'Kanallar', ek: 'mesaj' },
  { key: 'role', label: 'Roller', ek: 'staff' },
  { key: 'punitives', label: 'Cezalar', ek: 'Cezalandırıldı' },
  { key: 'limit', label: 'Limitler', ek: 'saat' },
  { key: 'stat', label: 'İstatistik', ek: 'Stat' },
  { key: 'upstaff', label: 'Yükseltim & Puan', ek: 'Arrow' },
];

// Yetki sıralaması (_staffs) ayrı bir yapıda olduğu için burada düzenlenmez
const AYARLAR = [
  ...(tanımlar.değişkenler || []),
  ...(tanımlar.statdeğişken || []).filter(x => x.name !== '_staffs').map(x => ({ ...x, category: x.category || 'upstaff' })),
].filter(x => x && x.name);

const SAYISAL = new Set(['minYaş', 'yükseltimSınırı', 'cezaEsigiUye', 'cezaEsigiYetkili', 'ekonomiCarpan', 'davetPuan', 'reklamLimit']);
const TÜR_ADI = {
  acmali: 'Aç / Kapat', type: 'Taglı / Tagsız', rol: 'Tek rol', roller: 'Çoklu rol', kanal: 'Tek kanal',
  kanallar: 'Çoklu kanal', kategori: 'Kategori listesi', tekil: 'Değer', cogul: 'Liste', puan: 'Puan (sayı)',
};

const ayarBul = (name) => AYARLAR.find(x => x.name === name) || null;
const kategoriAyarları = (cat) => AYARLAR.filter(x => x.category === cat);
const kategoriAdı = (cat) => KATEGORİLER.find(c => c.key === cat)?.label || cat;
const sayısalMı = (ayar) => ayar.type === 'puan' || ayar.category === 'limit' || SAYISAL.has(ayar.name) || typeof ayar.default === 'number';
const boşMu = (val) => val === undefined || val === null || val === '' || (Array.isArray(val) && !val.length);
const kırp = (str, n) => (str.length > n ? str.slice(0, n - 1) + '…' : str);

function yetkiliMi(member) {
  if (!member) return false;
  const ay = global.ayarlar || {};
  return (Array.isArray(global.sistem?.OWNERS) && global.sistem.OWNERS.includes(member.id))
    || (Array.isArray(ay.staff) && ay.staff.includes(member.id))
    || member.guild.ownerId === member.id;
}

async function ayarlarıGetir(guild) {
  try {
    const db = await GUILD_SETTINGS.findOne({ guildID: guild.id }).lean().maxTimeMS(2500);
    if (db?.Ayarlar) return db.Ayarlar;
  } catch (err) {
    console.error('[SETUP] Ayarlar okunamadı, önbellek kullanılıyor:', err.message);
  }
  return global.ayarlar || {};
}

async function ayarKaydet(guild, name, value) {
  const update = value === undefined ? { $unset: { [`Ayarlar.${name}`]: 1 } } : { $set: { [`Ayarlar.${name}`]: value } };
  await GUILD_SETTINGS.updateOne({ guildID: guild.id }, update, { upsert: true });
  // Bu süreçte hemen geçerli olsun; diğer botlar canlı senkronizasyonla alır
  if (global.ayarlar) {
    if (value === undefined) delete global.ayarlar[name];
    else global.ayarlar[name] = value;
  }
}

// Ayardaki rol/kanal kimliklerini çıkarır
function kimlikler(ayar, val) {
  if (boşMu(val)) return [];
  if (ayar.type === 'kategori') return (Array.isArray(val) ? val : []).map(x => x?.id).filter(Boolean);
  return (Array.isArray(val) ? val : [val]).map(String);
}

const rolTürü = (ayar) => ayar.type === 'rol' || ayar.type === 'roller';
const kanalTürü = (ayar) => ['kanal', 'kanallar', 'kategori'].includes(ayar.type);

function silinmişler(guild, ayar, val) {
  if (rolTürü(ayar)) return kimlikler(ayar, val).filter(id => !guild.roles.cache.has(id));
  if (kanalTürü(ayar)) return kimlikler(ayar, val).filter(id => !guild.channels.cache.has(id));
  return [];
}

function durum(guild, ayar, val) {
  if (ayar.type === 'acmali') return val === true ? 'Açık' : 'Kapalı';
  if (ayar.type === 'type') return val === true ? 'Taglı' : 'Tagsız';
  if (boşMu(val)) return 'Ayarsız';
  if (silinmişler(guild, ayar, val).length) return '⚠️ Silinmiş';
  return Array.isArray(val) ? `Ayarlı (${val.length})` : 'Ayarlı';
}

function değerGöster(guild, ayar, val) {
  if (ayar.type === 'acmali') return val === true ? '`Açık`' : '`Kapalı`';
  if (ayar.type === 'type') return val === true ? '`Taglı`' : '`Tagsız`';
  if (boşMu(val)) return '`Ayarlı değil`';
  let parçalar;
  if (rolTürü(ayar)) parçalar = kimlikler(ayar, val).map(id => guild.roles.cache.has(id) ? `<@&${id}>` : `~~${id}~~ *(silinmiş rol)*`);
  else if (kanalTürü(ayar)) parçalar = kimlikler(ayar, val).map(id => guild.channels.cache.has(id) ? `<#${id}>` : `~~${id}~~ *(silinmiş kanal)*`);
  else if (Array.isArray(val)) parçalar = val.map(x => `\`${String(x)}\``);
  else return `\`${kırp(String(val), 300)}\``;
  return kırp(parçalar.join(', '), 1200);
}

function geçerliKimlikler(guild, ayar, val) {
  const cache = rolTürü(ayar) ? guild.roles.cache : guild.channels.cache;
  return kimlikler(ayar, val).filter(id => cache.has(id)).slice(0, 25);
}

/**
 * Paneli oluşturur.
 * @param {import('discord.js').Guild} guild
 * @param {{ cat?: string, key?: string, ara?: string, not?: string }} durumu
 */
async function panelOluştur(guild, { cat = 'guild', key = null, ara = null, not = null } = {}) {
  const ay = await ayarlarıGetir(guild);
  const seçili = key ? ayarBul(key) : null;
  if (seçili) cat = seçili.category;

  const liste = ara
    ? AYARLAR.filter(x => `${x.name} ${x.display || ''} ${x.description || ''}`.toLocaleLowerCase('tr').includes(ara.toLocaleLowerCase('tr')))
    : kategoriAyarları(cat);

  const container = new ContainerBuilder();
  let metin = `## ${appEmoji("ayarlar") || "⚙️"} Setup — Ayar Düzenle\n`;

  if (seçili) {
    const val = ay[seçili.name];
    const silinen = silinmişler(guild, seçili, val);
    metin += `### ${seçili.display || seçili.name}\n`
      + `-# \`${seçili.name}\` • ${kategoriAdı(seçili.category)} • ${TÜR_ADI[seçili.type] || seçili.type}\n\n`
      + `**Mevcut değer:** ${değerGöster(guild, seçili, val)}\n`
      + (silinen.length ? `${appEmoji("unlam") || "⚠️"} **${silinen.length}** rol/kanal sunucuda bulunamadı. Yeniden seçerek düzeltebilirsin.\n` : '')
      + (seçili.default !== undefined && seçili.default !== null ? `**Varsayılan:** \`${seçili.default}\`\n` : '')
      + (seçili.description ? `\n> ${seçili.description}` : '');
  } else if (ara) {
    metin += `${(guild.emojiGöster && guild.emojiGöster(emojiler.info)) || ''} **"${kırp(ara, 40)}"** araması için **${liste.length}** ayar bulundu.${liste.length ? ' Aşağıdan birini seç.' : ''}`;
  } else {
    const ayarsız = liste.filter(x => !['acmali', 'type'].includes(x.type) && boşMu(ay[x.name]));
    const bozuk = liste.filter(x => silinmişler(guild, x, ay[x.name]).length);
    metin += `**${KATEGORİLER.find(c => c.key === cat)?.emoji || ''} ${kategoriAdı(cat)}** kategorisinde **${liste.length}** ayar var.\n`
      + `-# ${appEmoji("wortex_Onay") || "✅"} ${liste.length - ayarsız.length} ayarlı • ⬜ ${ayarsız.length} ayarsız • ${appEmoji("unlam") || "⚠️"} ${bozuk.length} silinmiş rol/kanal içeriyor\n`;
    if (bozuk.length) metin += `\n**Düzeltilmesi gerekenler:**\n${bozuk.slice(0, 8).map(x => `- ${x.display || x.name} (\`${x.name}\`)`).join('\n')}${bozuk.length > 8 ? `\n-# ...ve ${bozuk.length - 8} tane daha` : ''}\n`;
    if (ayarsız.length) metin += `\n**Ayarsız olanlar:** ${kırp(ayarsız.map(x => x.display || x.name).join(', '), 600)}\n`;
    metin += `\nDüzenlemek için aşağıdan bir ayar seç.`;
  }
  if (not) metin += `\n\n${not}`;

  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(kırp(metin, 3800)));
  container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

  // Kategori seçimi
  container.addActionRowComponents(new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`${PREFIX}|cat`)
      .setPlaceholder('Kategori seç…')
      .addOptions(KATEGORİLER.map(c => {
        const ayarlar = kategoriAyarları(c.key);
        const eksik = ayarlar.filter(x => !['acmali', 'type'].includes(x.type) && boşMu(ay[x.name])).length;
        return { label: c.label, value: c.key, emoji: emo(guild, c.ek), description: `${ayarlar.length} ayar • ${eksik} ayarsız`, default: !ara && c.key === cat };
      }))
  ));

  // Ayar seçimi (25'erli sayfalar)
  if (liste.length) {
    const sayfaSayısı = Math.min(Math.ceil(liste.length / 25), 4);
    for (let sayfa = 0; sayfa < sayfaSayısı; sayfa++) {
      container.addActionRowComponents(new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`${PREFIX}|key|${sayfa}`)
          .setPlaceholder(`${ara ? 'Sonuçlardan' : kategoriAdı(cat)} ayar seç…${sayfaSayısı > 1 ? ` (${sayfa + 1}/${sayfaSayısı})` : ''}`)
          .addOptions(liste.slice(sayfa * 25, sayfa * 25 + 25).map(x => ({
            label: kırp(`${x.display || x.name} • ${durum(guild, x, ay[x.name])}`, 100),
            value: x.name,
            description: kırp(x.description || x.name, 100),
            default: seçili?.name === x.name,
          })))
      ));
    }
  }

  // Seçili ayarın düzenleme araçları
  if (seçili) {
    const val = ay[seçili.name];
    const temizle = new ButtonBuilder().setCustomId(`${PREFIX}|clr|${seçili.name}`).setLabel('Temizle').setEmoji(emo(guild, 'eksi')).setStyle(ButtonStyle.Secondary).setDisabled(boşMu(val) && !['acmali', 'type'].includes(seçili.type));

    if (seçili.type === 'acmali' || seçili.type === 'type') {
      const açık = val === true;
      const [açEtiket, kapatEtiket] = seçili.type === 'type' ? ['Taglı Yap', 'Tagsız Yap'] : ['Aç', 'Kapat'];
      container.addActionRowComponents(new ActionRowBuilder().addComponents(
        açık
          ? new ButtonBuilder().setCustomId(`${PREFIX}|off|${seçili.name}`).setLabel(kapatEtiket).setEmoji(emo(guild, 'Iptal')).setStyle(ButtonStyle.Danger)
          : new ButtonBuilder().setCustomId(`${PREFIX}|on|${seçili.name}`).setLabel(açEtiket).setEmoji(emo(guild, 'Onay')).setStyle(ButtonStyle.Success),
        temizle,
      ));
    } else if (seçili.name === 'oryantasyonZorunluRoller') {
      const mevcut = Array.isArray(val) ? val : [];
      container.addActionRowComponents(new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`${PREFIX}|ory|${seçili.name}`)
          .setPlaceholder('Zorunlu rol gruplarını seç…')
          .setMinValues(0)
          .setMaxValues(3)
          .addOptions([
            { label: 'Alt Yönetim Rolleri', value: 'altYönetimRolleri', default: mevcut.includes('altYönetimRolleri') },
            { label: 'Yönetim Rolleri', value: 'yönetimRolleri', default: mevcut.includes('yönetimRolleri') },
            { label: 'Üst Yönetim Rolleri', value: 'üstYönetimRolleri', default: mevcut.includes('üstYönetimRolleri') },
          ])
      ));
      container.addActionRowComponents(new ActionRowBuilder().addComponents(temizle));
    } else if (rolTürü(seçili)) {
      const çoklu = seçili.type === 'roller';
      const menü = new RoleSelectMenuBuilder()
        .setCustomId(`${PREFIX}|role|${seçili.name}`)
        .setPlaceholder(çoklu ? 'Rolleri seç… (seçimi kaldırmak da kaydedilir)' : 'Rol seç…')
        .setMinValues(çoklu ? 0 : 1)
        .setMaxValues(çoklu ? 25 : 1);
      const varsayılan = geçerliKimlikler(guild, seçili, val).slice(0, çoklu ? 25 : 1);
      if (varsayılan.length) menü.setDefaultRoles(...varsayılan);
      container.addActionRowComponents(new ActionRowBuilder().addComponents(menü));
      container.addActionRowComponents(new ActionRowBuilder().addComponents(temizle));
    } else if (kanalTürü(seçili)) {
      const çoklu = seçili.type !== 'kanal';
      const ctype = seçili.type === 'kategori' ? 'CATEGORY' : (seçili.ctype || 'ALL');
      const türler = ctype === 'VOICE' ? [ChannelType.GuildVoice, ChannelType.GuildStageVoice]
        : ctype === 'TEXT' ? [ChannelType.GuildText, ChannelType.GuildAnnouncement]
          : ctype === 'CATEGORY' ? [ChannelType.GuildCategory]
            : [ChannelType.GuildText, ChannelType.GuildVoice, ChannelType.GuildCategory, ChannelType.GuildAnnouncement, ChannelType.GuildStageVoice, ChannelType.GuildForum];
      const menü = new ChannelSelectMenuBuilder()
        .setCustomId(`${PREFIX}|chan|${seçili.name}`)
        .setPlaceholder(çoklu ? 'Kanalları seç… (seçimi kaldırmak da kaydedilir)' : 'Kanal seç…')
        .setChannelTypes(...türler)
        .setMinValues(çoklu ? 0 : 1)
        .setMaxValues(çoklu ? 25 : 1);
      const varsayılan = geçerliKimlikler(guild, seçili, val).slice(0, çoklu ? 25 : 1);
      if (varsayılan.length) menü.setDefaultChannels(...varsayılan);
      container.addActionRowComponents(new ActionRowBuilder().addComponents(menü));
      container.addActionRowComponents(new ActionRowBuilder().addComponents(temizle));
    } else {
      container.addActionRowComponents(new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`${PREFIX}|txt|${seçili.name}`).setLabel('Değer Gir').setEmoji(emo(guild, 'plus')).setStyle(ButtonStyle.Primary),
        temizle,
      ));
    }
  }

  // Gezinme
  const gezinme = new ActionRowBuilder();
  if (seçili || ara) gezinme.addComponents(new ButtonBuilder().setCustomId(`${PREFIX}|back|${seçili ? seçili.category : cat}`).setLabel(seçili ? `${kategoriAdı(seçili.category)} Listesine Dön` : 'Kategoriye Dön').setEmoji(emo(guild, 'geri')).setStyle(ButtonStyle.Secondary));
  gezinme.addComponents(
    new ButtonBuilder().setCustomId(`${PREFIX}|search`).setLabel('Ayar Ara').setEmoji(emo(guild, 'info')).setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`${PREFIX}|close`).setLabel('Kapat').setEmoji(emo(guild, 'Iptal')).setStyle(ButtonStyle.Danger),
  );
  container.addActionRowComponents(gezinme);

  return { components: [container], flags: MessageFlags.IsComponentsV2 };
}

// Rol seçimini kontrol eder: @everyone ve bot rolleri kaydedilmez, botun veremeyeceği roller için uyarır
function rolKontrol(guild, ids) {
  const geçerli = [], reddedilen = [], uyarı = [];
  const botRol = guild.members.me?.roles.highest;
  for (const id of ids) {
    const rol = guild.roles.cache.get(id);
    if (!rol || rol.id === guild.id) { reddedilen.push(rol ? '@everyone' : id); continue; }
    // Bot ve entegrasyon rolleri bir ayara bağlanamaz; booster rolü gibi Discord'un yönettiği roller kabul edilir
    if (rol.tags?.botId || rol.tags?.integrationId) { reddedilen.push(`${rol.name} (bot/entegrasyon rolü)`); continue; }
    if (!rol.managed && botRol && rol.comparePositionTo(botRol) >= 0) uyarı.push(rol.name);
    geçerli.push(id);
  }
  return { geçerli, reddedilen, uyarı };
}

function metinDeğeriniÇöz(ayar, ham) {
  const raw = ham.trim();
  if (!raw) return { hata: 'Boş değer girilemez. Silmek için **Temizle** düğmesini kullan.' };
  if (ayar.type === 'cogul') {
    const liste = [...new Set(raw.split(/[,|\n]/).map(x => x.trim()).filter(Boolean))];
    return liste.length ? { değer: liste } : { hata: 'En az bir değer girmelisin.' };
  }
  if (sayısalMı(ayar)) {
    const sayı = Number(raw.replace(',', '.'));
    if (!Number.isFinite(sayı) || sayı < 0) return { hata: `\`${kırp(raw, 50)}\` geçerli bir sayı değil. Örnek: \`5\` veya \`0.5\`` };
    return { değer: sayı };
  }
  if (raw.length > 200) return { hata: 'Değer en fazla 200 karakter olabilir.' };
  return { değer: raw };
}

async function güvenliCevap(interaction, içerik) {
  const payload = { content: içerik, flags: MessageFlags.Ephemeral };
  try {
    if (interaction.deferred || interaction.replied) await interaction.followUp(payload);
    else await interaction.reply(payload);
  } catch (_) { }
}

/** Panelin tüm etkileşimlerini karşılar. */
async function etkileşim(interaction) {
  if (!interaction.customId?.startsWith(`${PREFIX}|`) || !interaction.guild) return;
  if (!yetkiliMi(interaction.member)) return güvenliCevap(interaction, global.cevaplar?.noyt || 'Bu paneli kullanma yetkin yok.');

  const [, işlem, a] = interaction.customId.split('|');
  const guild = interaction.guild;

  try {
    // Modal açan düğmeler: ilk cevap modal olmak zorunda
    if (interaction.isButton() && işlem === 'search') {
      return await interaction.showModal(new ModalBuilder().setCustomId(`${PREFIX}|msearch`).setTitle('Ayar Ara').addComponents(
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('q').setLabel('Ayar adı veya açıklamadan bir kelime').setStyle(TextInputStyle.Short).setMaxLength(40).setRequired(true))
      ));
    }
    if (interaction.isButton() && işlem === 'txt') {
      const ayar = ayarBul(a);
      if (!ayar) return güvenliCevap(interaction, 'Bu ayar artık mevcut değil.');
      const mevcut = (await ayarlarıGetir(guild))[ayar.name];
      const girdi = new TextInputBuilder()
        .setCustomId('val')
        .setLabel(kırp(ayar.type === 'cogul' ? 'Değerler (virgül veya alt satırla ayır)' : sayısalMı(ayar) ? 'Sayı' : 'Değer', 45))
        .setStyle(ayar.type === 'cogul' ? TextInputStyle.Paragraph : TextInputStyle.Short)
        .setRequired(true);
      if (!boşMu(mevcut)) girdi.setValue(kırp(Array.isArray(mevcut) ? mevcut.join(', ') : String(mevcut), 4000));
      return await interaction.showModal(new ModalBuilder().setCustomId(`${PREFIX}|mtxt|${ayar.name}`).setTitle(kırp(ayar.display || ayar.name, 45)).addComponents(new ActionRowBuilder().addComponents(girdi)));
    }

    // Diğer her şey: önce onayla (3 saniye sınırına takılmamak için), sonra işle
    await interaction.deferUpdate();
    const güncelle = async (durumu) => interaction.editReply(await panelOluştur(guild, durumu));

    if (işlem === 'close') {
      return await interaction.editReply({ components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('Setup paneli kapatıldı.'))], flags: MessageFlags.IsComponentsV2 });
    }
    if (işlem === 'cat') return await güncelle({ cat: interaction.values[0] });
    if (işlem === 'back') return await güncelle({ cat: a });
    if (işlem === 'key') return await güncelle({ key: interaction.values[0] });
    if (işlem === 'msearch') {
      const q = interaction.fields.getTextInputValue('q').trim();
      const sonuç = AYARLAR.filter(x => `${x.name} ${x.display || ''} ${x.description || ''}`.toLocaleLowerCase('tr').includes(q.toLocaleLowerCase('tr')));
      return await güncelle(sonuç.length === 1 ? { key: sonuç[0].name } : { ara: q });
    }

    const ayar = ayarBul(a);
    if (!ayar) return await güncelle({ not: '⚠️ Bu ayar artık mevcut değil.' });
    const durumu = { key: ayar.name };

    if (işlem === 'clr') {
      const boş = ['roller', 'kanallar', 'kategori', 'cogul'].includes(ayar.type) || ayar.name === 'oryantasyonZorunluRoller' ? [] : ['acmali', 'type'].includes(ayar.type) ? false : null;
      await ayarKaydet(guild, ayar.name, boş);
      return await güncelle({ ...durumu, not: `${(guild.emojiGöster && guild.emojiGöster(emojiler.eksi)) || ''} Ayar temizlendi.` });
    }
    if (işlem === 'on' || işlem === 'off') {
      await ayarKaydet(guild, ayar.name, işlem === 'on');
      return await güncelle({ ...durumu, not: '✅ Güncellendi.' });
    }
    if (işlem === 'ory') {
      await ayarKaydet(guild, ayar.name, interaction.values);
      return await güncelle({ ...durumu, not: '✅ Güncellendi.' });
    }
    if (işlem === 'role') {
      const { geçerli, reddedilen, uyarı } = rolKontrol(guild, interaction.values);
      if (!geçerli.length && interaction.values.length) return await güncelle({ ...durumu, not: `${appEmoji("wortex_Iptal") || "❌"} Kaydedilmedi. Bu roller ayarlanamaz: ${reddedilen.join(', ')}` });
      await ayarKaydet(guild, ayar.name, ayar.type === 'roller' ? geçerli : geçerli[0]);
      let not = '✅ Güncellendi.';
      if (reddedilen.length) not += `\n${appEmoji("unlam") || "⚠️"} Şu roller atlandı: ${reddedilen.join(', ')}`;
      if (uyarı.length) not += `\n${appEmoji("unlam") || "⚠️"} Bot şu rolleri veremez, çünkü botun rolünden yukarıda: **${kırp(uyarı.join(', '), 300)}**. Botun rolünü yukarı taşıman gerekiyor.`;
      return await güncelle({ ...durumu, not });
    }
    if (işlem === 'chan') {
      let değer;
      if (ayar.type === 'kategori') değer = interaction.values.map(id => ({ id, isim: guild.channels.cache.get(id)?.name || id }));
      else değer = ayar.type === 'kanal' ? interaction.values[0] : interaction.values;
      await ayarKaydet(guild, ayar.name, değer);
      return await güncelle({ ...durumu, not: '✅ Güncellendi.' });
    }
    if (işlem === 'mtxt') {
      const { değer, hata } = metinDeğeriniÇöz(ayar, interaction.fields.getTextInputValue('val') || '');
      if (hata) return await güncelle({ ...durumu, not: `${appEmoji("wortex_Iptal") || "❌"} Kaydedilmedi. ${hata}` });
      await ayarKaydet(guild, ayar.name, değer);
      return await güncelle({ ...durumu, not: '✅ Güncellendi.' });
    }

    return await güncelle(durumu);
  } catch (err) {
    console.error('[SETUP] Etkileşim hatası:', err);
    return güvenliCevap(interaction, `${appEmoji("wortex_Iptal") || "❌"} İşlem tamamlanamadı: \`${kırp(String(err?.message || err), 300)}\``);
  }
}

module.exports = { PREFIX, panelOluştur, etkileşim, yetkiliMi };
