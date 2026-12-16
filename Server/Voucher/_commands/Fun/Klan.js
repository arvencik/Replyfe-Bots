const { Client, Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType, MessageFlags } = require("discord.js");
const Clan = require('../../../../Global/Databases/Schemas/Others/Clan');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Stats = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats');
const tm = require('../../../../Global/Plugins/Stats/Time.Manager');
const { genEmbed } = require("../../../../Global/Init/Embed");

const KLAN_KURMA_UCRETI = 5000;
const MAX_UYE = 15;
const DAVET_SURESI = 5 * 60 * 1000; // 5 dakika

// Kullanıcının yetkili olup olmadığını kontrol et
function isStaff(member) {
    const enAltYetkiliRolü = member.guild.roles.cache.get(roller.başlangıçYetki);
    if (!enAltYetkiliRolü) return member.permissions.has(8n); // Administrator fallback
    return member.roles.highest.position >= enAltYetkiliRolü.position;
}

function hataGonder(message, metin) {
    return message.reply({ content: `${cevaplar.prefix} ${metin}`, allowedMentions: { parse: [] } }).then(x => {
        message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(() => {});
        setTimeout(() => x.delete().catch(() => {}), 7500);
    });
}

function klanKartiEmbed(clan, guild) {
    const owner = guild.members.cache.get(clan.ownerID);
    const tacEmoji = guild.emojiGöster(emojiler.tac);
    const uyeEmoji = guild.emojiGöster(emojiler.uye);
    const paraEmoji = guild.emojiGöster(emojiler.Görev.Para);
    const iptalEmoji = guild.emojiGöster(emojiler.Iptal);

    const uyeListesi = clan.members
        .slice(0, 10)
        .map((id, i) => {
            const m = guild.members.cache.get(id);
            const isim = m ? m.user.username : `${id}`;
            const liderTag = id === clan.ownerID ? ` ${tacEmoji}` : "";
            return `\`${i + 1}.\` ${isim}${liderTag}`;
        })
        .join("\n");

    const embed = new genEmbed()
        .setColor("#5865F2")
        .setTitle(`${tacEmoji} **[${clan.tag}] ${clan.name}**`)
        .setDescription(clan.description || "*Açıklama yok.*")
        .addFields(
            { name: `${tacEmoji} Lider`, value: owner ? `${owner}` : `<@${clan.ownerID}>`, inline: true },
            { name: `${uyeEmoji} Üyeler`, value: `${clan.members.length}/${MAX_UYE}`, inline: true },
            { name: `${paraEmoji} Klan Kasası`, value: `**${clan.treasury.toLocaleString()}** coin`, inline: true },
            { name: `${uyeEmoji} Üye Listesi${clan.members.length > 10 ? ` (${clan.members.length - 10} daha)` : ""}`, value: uyeListesi || "—", inline: false }
        )
        .setFooter({ text: `Kuruluş: ${new Date(clan.createdAt).toLocaleDateString("tr-TR")}` });

    return embed;
}

module.exports = {
    Isim: "klan",
    Komut: ["klan", "clan", "klanlar"],
    Kullanim: "klan <kur|davet|kabul|red|çık|at|bilgi|depozit|sil|klanlar>",
    Aciklama: "Klan sistemi — klan kur, yönet, klan kasasını büyüt!",
    Kategori: "fun",
    Extend: true,

    /**
     * @param {Client} client
     */
    onLoad: function (client) {
        // Süresi dolmuş davetleri temizle (her 10 dakikada bir)
        setInterval(async () => {
            try {
                const expireTime = new Date(Date.now() - DAVET_SURESI);
                await Clan.updateMany(
                    {},
                    { $pull: { pendingInvites: { createdAt: { $lt: expireTime } } } }
                );
            } catch {}
        }, 10 * 60 * 1000);
    },

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        const guild = message.guild;
        const uye = message.member;
        const userID = message.author.id;
        const guildID = guild.id;

        // .klanlar alias ile çağrıldığında args boş gelir, bunu yakala
        const prefix = sistem.botSettings.Prefixs.find(p => message.content.startsWith(p)) || "";
        const invokedWith = message.content.substring(prefix.length).trim().split(/\s+/)[0].toLowerCase();
        const alt = invokedWith === "klanlar" && args.length === 0 ? "klanlar" : (args[0] || "").toLowerCase();

        // ─── KLANLAR — tüm klanları listele ─────────────────────────────────
        if (alt === "klanlar" || alt === "liste") {
            const tumKlanlar = (await Clan.find({ guildID })).sort((a, b) => b.members.length - a.members.length);
            if (tumKlanlar.length === 0) {
                return hataGonder(message, "Bu sunucuda henüz hiç klan kurulmamış. İlk sen kur! `.klan kur <isim>`");
            }

            const tacEmoji = guild.emojiGöster(emojiler.tac);
            const uyeEmoji = guild.emojiGöster(emojiler.uye);
            const cups = [
                guild.emojiGöster(emojiler.kupaAltin),
                guild.emojiGöster(emojiler.kupaGumuş),
                guild.emojiGöster(emojiler.kupaBronz)
            ];
            const listeEmoji = guild.emojiGöster(emojiler.AsagiList);

            const satirlar = tumKlanlar.map((k, i) => {
                const owner = guild.members.cache.get(k.ownerID);
                const ownerIsim = owner ? owner.user.username : "Bilinmiyor";
                const icon = cups[i] || listeEmoji || `\`${i + 1}.\``;
                return `${icon} **[${k.tag}] ${k.name}** — ${uyeEmoji} ${k.members.length}/${MAX_UYE} • ${tacEmoji} ${ownerIsim}`;
            });

            const embed = new genEmbed()
                .setColor("#5865F2")
                .setTitle(`${guild.emojiGöster(emojiler.info)} ${guild.name} — Tüm Klanlar (${tumKlanlar.length})`)
                .setDescription(satirlar.join("\n"))
                .setFooter({ text: `.klan bilgi [klan adı] komutuyla detay görebilirsin.` });

            return message.reply({ embeds: [embed], allowedMentions: { parse: [] } });
        }

        // ─── SIRALAMA ─ haftalık klan aktiflik sıralaması ───────────────────────
        if (alt === "sıralama" || alt === "top" || alt === "rank") {
            const tumKlanlar = await Clan.find({ guildID });
            if (tumKlanlar.length === 0) return hataGonder(message, "Hiç klan bulunamadı.");

            const day = await tm.getDay(guildID);
            const weekStart = day - 7;
            const allStats = await Stats.find({ guildID }).lean();

            const userStatMap = {};
            for (const s of allStats) {
                let voiceMs = 0, msgCount = 0;
                if (s.allVoice) {
                    for (const d of Object.keys(s.allVoice)) {
                        if (Number(d) > weekStart) voiceMs += Object.values(s.allVoice[d]).reduce((a, b) => a + b, 0);
                    }
                }
                if (s.allMessage) {
                    for (const d of Object.keys(s.allMessage)) {
                        if (Number(d) > weekStart) msgCount += Object.values(s.allMessage[d]).reduce((a, b) => a + b, 0);
                    }
                }
                userStatMap[s.userID] = { voiceMs, msgCount };
            }

            const klanScores = tumKlanlar.map(k => {
                let totalVoice = 0, totalMsg = 0;
                for (const uid of k.members) {
                    const s = userStatMap[uid];
                    if (s) { totalVoice += s.voiceMs; totalMsg += s.msgCount; }
                }
                const score = totalMsg + Math.floor(totalVoice / 60000);
                return { klan: k, totalVoice, totalMsg, score };
            }).sort((a, b) => b.score - a.score);

            const tacEmoji = guild.emojiGöster(emojiler.tac);
            const cups = ["🥇", "🥈", "🥉"];
            const satirlar = klanScores.slice(0, 15).map((k, i) => {
                const icon = cups[i] || `\`${i + 1}.\``;
                const voiceStr = client.sureCevir ? client.sureCevir(k.totalVoice) : `${Math.floor(k.totalVoice / 60000)}dk`;
                return `${icon} **[${k.klan.tag}] ${k.klan.name}** — ${appEmoji("WortexMessage") || "💬"} ${k.totalMsg} mesaj • ${appEmoji("Mic") || "🔊"} ${voiceStr} • ${tacEmoji} Puan: **${k.score}**`;
            }).join("\n");

            const embed = new genEmbed()
                .setColor("#FFD700")
                .setTitle(`🏆 Haftalık Klan Sıralaması`)
                .setDescription(`Son 7 gündeki üye aktifliğine göre klan sıralaması:\n\n${satirlar || "Veri bulunamadı."}`)
                .setFooter({ text: `Puan = mesaj + (ses dakikası)` });

            return message.reply({ embeds: [embed], allowedMentions: { parse: [] } });
        }

        // ─── KUR ───────────────────────────────────────────────────────────────
        if (alt === "kur" || alt === "create") {
            // Yetkili kontrolü
            if (isStaff(uye)) {
                return hataGonder(message, "Yetkililer klan kuramaz ve klan üyesi olamaz. Bu kural taraflaşmayı önlemek için konulmuştur.");
            }

            // Zaten klana üye mi?
            const mevcutKlan = await Clan.findOne({ guildID, members: userID });
            if (mevcutKlan) {
                return hataGonder(message, `Zaten **[${mevcutKlan.tag}] ${mevcutKlan.name}** klanının üyesisin. Önce klandan çık: \`.klan çık\``);
            }

            const girilenIsim = args.slice(1).join(" ").trim();
            if (!girilenIsim) {
                return hataGonder(message, "Klan adı belirtmedin. Kullanım: `.klan kur <İsim> | <TAG>` (Tag opsiyonel, 2-5 harf)\nÖrn: `.klan kur Astenia` veya `.klan kur Astenia | AST`");
            }

            // İsim ve tag ayrıştır (| ile belirtilirse)
            let klanIsim, klanTag;
            if (girilenIsim.includes("|")) {
                const [isimKisim, tagKisim] = girilenIsim.split("|").map(s => s.trim());
                klanIsim = isimKisim;
                klanTag = tagKisim.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
            } else {
                klanIsim = girilenIsim;
                klanTag = girilenIsim.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 4) || "KLAN";
            }

            if (klanIsim.length < 2 || klanIsim.length > 30) {
                return hataGonder(message, "Klan adı 2-30 karakter arasında olmalıdır.");
            }
            if (klanTag.length < 2) {
                return hataGonder(message, "Klan tag'i en az 2 karakter olmalıdır.");
            }

            // İsim/tag çakışma kontrolü
            const isimCakisma = await Clan.findOne({ guildID, $or: [
                { name: { $regex: new RegExp(`^${klanIsim.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') } },
                { tag: klanTag }
            ]});
            if (isimCakisma) {
                return hataGonder(message, `**${klanIsim}** adlı veya **[${klanTag}]** tag'li bir klan zaten mevcut.`);
            }

            // Coin kontrolü
            const bakiye = await client.Economy.viewBalance(userID, 1);
            if (bakiye < KLAN_KURMA_UCRETI) {
                return hataGonder(message, `Klan kurmak için **${KLAN_KURMA_UCRETI.toLocaleString()} coin** gerekiyor. Mevcut bakiyen: **${bakiye.toLocaleString()} coin**.`);
            }

            // Onay butonu
            const onayEmbed = new genEmbed()
                .setColor("#FFA500")
                .setTitle("🏰 Klan Kurma Onayı")
                .setDescription(`**[${klanTag}] ${klanIsim}** adlı klanı **${KLAN_KURMA_UCRETI.toLocaleString()} coin** karşılığında kurmak istiyor musun?`)
                .setFooter({ text: "30 saniye içinde karar ver." });

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("klan_kur_onayla").setLabel("Onayla").setStyle(ButtonStyle.Success).setEmoji(guild.emojiGöster(emojiler.Onay) ?? "✅"),
                new ButtonBuilder().setCustomId("klan_kur_iptal").setLabel("İptal").setStyle(ButtonStyle.Danger).setEmoji(guild.emojiGöster(emojiler.Iptal) ?? "❌")
            );

            const onayMesaj = await message.reply({ embeds: [onayEmbed], components: [row], allowedMentions: { parse: [] } });

            const collector = onayMesaj.createMessageComponentCollector({
                componentType: ComponentType.Button,
                filter: i => i.user.id === userID,
                time: 30000,
                max: 1
            });

            collector.on("collect", async (i) => {
                if (i.customId === "klan_kur_iptal") {
                    await i.update({ embeds: [new genEmbed().setColor("Red").setDescription(`${guild.emojiGöster(emojiler.Iptal)} Klan kurma iptal edildi.`)], components: [] });
                    return;
                }

                // Tekrar kontrol (race condition önlemi)
                const tekrarKontrol = await Clan.findOne({ guildID, members: userID });
                if (tekrarKontrol) {
                    return i.update({ embeds: [new genEmbed().setColor("Red").setDescription(`${guild.emojiGöster(emojiler.Iptal)} Bu sırada başka bir klana katıldın.`)], components: [] });
                }

                await client.Economy.updateBalance(userID, KLAN_KURMA_UCRETI, "remove", 1);

                const yeniKlan = await Clan.create({
                    guildID,
                    name: klanIsim,
                    tag: klanTag,
                    ownerID: userID,
                    members: [userID],
                    treasury: 0,
                    createdAt: new Date()
                });

                const basariEmbed = klanKartiEmbed(yeniKlan, guild);
                basariEmbed.setTitle(`${guild.emojiGöster(emojiler.Onay)} Klan Kuruldu! ${basariEmbed.data.title}`);
                await i.update({ embeds: [basariEmbed], components: [] });
            });

            collector.on("end", (collected) => {
                if (collected.size === 0) {
                    onayMesaj.edit({ embeds: [new genEmbed().setColor("Grey").setDescription("" + (appEmoji("saat") || "⏱️") + " Süre doldu, klan kurma iptal edildi.")], components: [] }).catch(() => {});
                }
            });

            return;
        }

        // ─── DAVET ──────────────────────────────────────────────────────────
        if (alt === "davet" || alt === "invite") {
            const hedef = message.mentions.members.first() || guild.members.cache.get(args[1]);
            if (!hedef) return hataGonder(message, "Davet edilecek üyeyi belirt. Örn: `.klan davet @arven`");
            if (hedef.id === userID) return hataGonder(message, "Kendini davet edemezsin.");
            if (hedef.user.bot) return hataGonder(message, "Botları klana davet edemezsin.");

            // Hedef yetkili mi?
            if (isStaff(hedef)) {
                return hataGonder(message, `**${hedef.user.username}** bir yetkili olduğu için klana davet edilemez. Yetkililer taraflaşmayı önlemek amacıyla klan sisteminin dışındadır.`);
            }

            // Lider mi komut atan?
            const klan = await Clan.findOne({ guildID, ownerID: userID });
            if (!klan) return hataGonder(message, "Bir klanın lideri değilsin. Davet yalnızca lider tarafından gönderilebilir.");

            // Zaten üye mi?
            if (klan.members.includes(hedef.id)) return hataGonder(message, `**${hedef.user.username}** zaten klanının üyesi.`);

            // Max üye kontrolü
            if (klan.members.length >= MAX_UYE) return hataGonder(message, `Klanın maksimum üye sayısına (${MAX_UYE}) ulaştı.`);

            // Hedef başka klanda mı?
            const hedefKlan = await Clan.findOne({ guildID, members: hedef.id });
            if (hedefKlan) return hataGonder(message, `**${hedef.user.username}** zaten **[${hedefKlan.tag}] ${hedefKlan.name}** klanının üyesi.`);

            // Zaten bekleyen davet var mı?
            const bekleyenDavet = klan.pendingInvites.find(d => d.userID === hedef.id);
            if (bekleyenDavet) return hataGonder(message, `**${hedef.user.username}** için zaten bekleyen bir davet var.`);

            // Daveti kaydet
            await Clan.updateOne({ _id: klan._id }, {
                $push: { pendingInvites: { userID: hedef.id, invitedBy: userID, createdAt: new Date() } }
            });

            const onayE = guild.emojiGöster(emojiler.Onay);
            const iptalE = guild.emojiGöster(emojiler.Iptal);
            const tacE = guild.emojiGöster(emojiler.tac);
            const davetEmbed = new genEmbed()
                .setColor("#5865F2")
                .setTitle(`${tacE} Klan Daveti`)
                .setDescription(`**${uye.user.username}** seni **[${klan.tag}] ${klan.name}** klanına davet etti!\n\n${onayE} Kabul: \`.klan kabul\`\n${iptalE} Reddet: \`.klan red\``)
                .setFooter({ text: "Bu davet 5 dakika içinde geçersiz olacak." });

            // DM gönder, kanala da bildir
            hedef.send({ embeds: [davetEmbed] }).catch(() => {});
            return message.reply({ content: `${hedef} → **[${klan.tag}] ${klan.name}** klanına davet gönderildi! 5 dakikası var.`, allowedMentions: { users: [hedef.id] } });
        }

        // ─── KABUL ──────────────────────────────────────────────────────────
        if (alt === "kabul" || alt === "accept") {
            if (isStaff(uye)) return hataGonder(message, "Yetkililer klan sistemine katılamaz.");

            const mevcutKlan = await Clan.findOne({ guildID, members: userID });
            if (mevcutKlan) return hataGonder(message, `Zaten **[${mevcutKlan.tag}] ${mevcutKlan.name}** klanının üyesisin.`);

            const davetliKlan = await Clan.findOne({ guildID, "pendingInvites.userID": userID });
            if (!davetliKlan) return hataGonder(message, "Sana ait bekleyen bir klan daveti yok veya süresi doldu.");

            if (davetliKlan.members.length >= MAX_UYE) {
                await Clan.updateOne({ _id: davetliKlan._id }, { $pull: { pendingInvites: { userID } } });
                return hataGonder(message, `**[${davetliKlan.tag}] ${davetliKlan.name}** klanı artık dolu (${MAX_UYE}/${MAX_UYE}).`);
            }

            await Clan.updateOne({ _id: davetliKlan._id }, {
                $push: { members: userID },
                $pull: { pendingInvites: { userID } }
            });

            const onayE2 = guild.emojiGöster(emojiler.Onay);
            const uyeE2 = guild.emojiGöster(emojiler.uye);
            const embed = new genEmbed()
                .setColor("Green")
                .setDescription(`${onayE2} **[${davetliKlan.tag}] ${davetliKlan.name}** klanına katıldın! Hoş geldin.`);

            // Lideri bilgilendir
            const lider = guild.members.cache.get(davetliKlan.ownerID);
            if (lider) lider.send({ embeds: [new genEmbed().setColor("Green").setDescription(`${onayE2} **${uye.user.username}** klanına katıldı! ${uyeE2} Toplam üye: ${davetliKlan.members.length + 1}/${MAX_UYE}`)] }).catch(() => {});

            return message.reply({ embeds: [embed], allowedMentions: { parse: [] } });
        }

        // ─── RED ────────────────────────────────────────────────────────────
        if (alt === "red" || alt === "reject" || alt === "reddet") {
            const davetliKlan = await Clan.findOne({ guildID, "pendingInvites.userID": userID });
            if (!davetliKlan) return hataGonder(message, "Bekleyen bir davet yok.");

            await Clan.updateOne({ _id: davetliKlan._id }, { $pull: { pendingInvites: { userID } } });

            return message.reply({ embeds: [new genEmbed().setColor("Orange").setDescription(`${guild.emojiGöster(emojiler.Iptal)} **[${davetliKlan.tag}] ${davetliKlan.name}** klanının davetini reddedtin.`)], allowedMentions: { parse: [] } });
        }

        // ─── ÇIK ────────────────────────────────────────────────────────────
        if (alt === "çık" || alt === "cik" || alt === "leave") {
            const klan = await Clan.findOne({ guildID, members: userID });
            if (!klan) return hataGonder(message, "Herhangi bir klana üye değilsin.");

            if (klan.ownerID === userID) {
                return hataGonder(message, "Lider olarak klandan çıkamazsın. Önce liderliği devret (`.klan lider @arven`) veya klanı sil (`.klan sil`).");
            }

            await Clan.updateOne({ _id: klan._id }, { $pull: { members: userID } });

            return message.reply({ embeds: [new genEmbed().setColor("Orange").setDescription(`${guild.emojiGöster(emojiler.Iptal)} **[${klan.tag}] ${klan.name}** klanından ayrıldın.`)], allowedMentions: { parse: [] } });
        }

        // ─── AT (KICK) ───────────────────────────────────────────────────────
        if (alt === "at" || alt === "kick" || alt === "çıkar") {
            const klan = await Clan.findOne({ guildID, ownerID: userID });
            if (!klan) return hataGonder(message, "Bu komutu kullanmak için klan lideri olmalısın.");

            const hedef = message.mentions.members.first() || guild.members.cache.get(args[1]);
            if (!hedef) return hataGonder(message, "Çıkarılacak üyeyi belirt.");
            if (hedef.id === userID) return hataGonder(message, "Kendini kendi klanından atamazsın.");
            if (!klan.members.includes(hedef.id)) return hataGonder(message, `**${hedef.user.username}** senin klanının üyesi değil.`);

            await Clan.updateOne({ _id: klan._id }, { $pull: { members: hedef.id } });

            hedef.send({ embeds: [new genEmbed().setColor("Red").setDescription(`${guild.emojiGöster(emojiler.Iptal)} **[${klan.tag}] ${klan.name}** klanından çıkarıldın.`)] }).catch(() => {});
            return message.reply({ content: `${guild.emojiGöster(emojiler.Onay)} **${hedef.user.username}** klanından çıkarıldı.`, allowedMentions: { parse: [] } });
        }

        // ─── LİDER DEVRETMEi ─────────────────────────────────────────────────
        if (alt === "lider" || alt === "leader" || alt === "devret") {
            const klan = await Clan.findOne({ guildID, ownerID: userID });
            if (!klan) return hataGonder(message, "Bu komutu kullanmak için klan lideri olmalısın.");

            const hedef = message.mentions.members.first() || guild.members.cache.get(args[1]);
            if (!hedef) return hataGonder(message, "Liderliği devredeceğin üyeyi belirt.");
            if (hedef.id === userID) return hataGonder(message, "Liderliği zaten sendesin.");
            if (!klan.members.includes(hedef.id)) return hataGonder(message, `**${hedef.user.username}** klanının üyesi değil.`);

            await Clan.updateOne({ _id: klan._id }, { $set: { ownerID: hedef.id } });

            hedef.send({ embeds: [new genEmbed().setColor("Gold").setDescription(`${guild.emojiGöster(emojiler.tac)} **[${klan.tag}] ${klan.name}** klanının yeni lideri oldun!`)] }).catch(() => {});
            return message.reply({ content: `${guild.emojiGöster(emojiler.tac)} Liderlik **${hedef.user.username}**'a devredildi.`, allowedMentions: { parse: [] } });
        }

        // ─── DEPOZİT ────────────────────────────────────────────────────────
        if (alt === "depozit" || alt === "yatir" || alt === "yatır" || alt === "bağış") {
            const klan = await Clan.findOne({ guildID, members: userID });
            if (!klan) return hataGonder(message, "Bir klana üye değilsin.");

            const miktar = parseInt(args[1]);
            if (!miktar || miktar < 1 || isNaN(miktar)) return hataGonder(message, "Geçerli bir miktar gir. Örn: `.klan depozit 1000`");

            const bakiye = await client.Economy.viewBalance(userID, 1);
            if (bakiye < miktar) return hataGonder(message, `Yetersiz bakiye. Mevcut: **${bakiye.toLocaleString()} coin**, Gerekli: **${miktar.toLocaleString()} coin**.`);

            await client.Economy.updateBalance(userID, miktar, "remove", 1);
            await Clan.updateOne({ _id: klan._id }, { $inc: { treasury: miktar } });

            return message.reply({ embeds: [new genEmbed().setColor("Green").setDescription(`${guild.emojiGöster(emojiler.Görev.Para)} **[${klan.tag}] ${klan.name}** klan kasasına **${miktar.toLocaleString()} coin** yatırdın.\nYeni kasa: **${(klan.treasury + miktar).toLocaleString()} coin**`)], allowedMentions: { parse: [] } });
        }

        // ─── SİL ────────────────────────────────────────────────────────────
        if (alt === "sil" || alt === "delete" || alt === "disband") {
            const klan = await Clan.findOne({ guildID, ownerID: userID });
            if (!klan) return hataGonder(message, "Bu komutu kullanmak için klan lideri olmalısın.");

            const unlemEmoji = guild.emojiGöster(emojiler.unlem);
            const onayEmbed = new genEmbed()
                .setColor("Red")
                .setTitle(`${unlemEmoji} Klan Silme Onayı`)
                .setDescription(`**[${klan.tag}] ${klan.name}** klanını silmek istediğine emin misin?\n\n${unlemEmoji} Bu işlem geri alınamaz. Klan kasasındaki **${klan.treasury.toLocaleString()} coin** da silinecek.`);

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("klan_sil_onayla").setLabel("Evet, Sil").setStyle(ButtonStyle.Danger).setEmoji(guild.emojiGöster(emojiler.Iptal) ?? "🗑️"),
                new ButtonBuilder().setCustomId("klan_sil_iptal").setLabel("İptal").setStyle(ButtonStyle.Secondary)
            );

            const onayMesaj = await message.reply({ embeds: [onayEmbed], components: [row], allowedMentions: { parse: [] } });

            const collector = onayMesaj.createMessageComponentCollector({
                componentType: ComponentType.Button,
                filter: i => i.user.id === userID,
                time: 30000,
                max: 1
            });

            collector.on("collect", async (i) => {
                if (i.customId === "klan_sil_iptal") {
                    return i.update({ embeds: [new genEmbed().setColor("Grey").setDescription("İptal edildi.")], components: [] });
                }
                await Clan.deleteOne({ _id: klan._id });

                // Üyeleri bilgilendir
                for (const memberID of klan.members) {
                    if (memberID === userID) continue;
                    const m = guild.members.cache.get(memberID);
                    if (m) m.send({ embeds: [new genEmbed().setColor("Red").setDescription(`${guild.emojiGöster(emojiler.Iptal)} **[${klan.tag}] ${klan.name}** klanı lider tarafından feshedildi.`)] }).catch(() => {});
                }

                await i.update({ embeds: [new genEmbed().setColor("Red").setDescription(`${guild.emojiGöster(emojiler.Iptal)} **[${klan.tag}] ${klan.name}** klanı silindi.`)], components: [] });
            });

            collector.on("end", (collected) => {
                if (collected.size === 0) onayMesaj.edit({ components: [] }).catch(() => {});
            });

            return;
        }

        // ─── BİLGİ ──────────────────────────────────────────────────────────
        if (alt === "bilgi" || alt === "info") {
            let klan;
            const isimArg = args.slice(1).join(" ").trim();
            if (isimArg) {
                klan = await Clan.findOne({ guildID, $or: [
                    { name: { $regex: new RegExp(isimArg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') } },
                    { tag: isimArg.toUpperCase() }
                ]});
                if (!klan) return hataGonder(message, `**${isimArg}** adlı bir klan bulunamadı.`);
            } else {
                klan = await Clan.findOne({ guildID, members: userID });
                if (!klan) return hataGonder(message, "Bir klana üye değilsin. `.klan bilgi <klan adı>` ile bak.");
            }

            return message.reply({ embeds: [klanKartiEmbed(klan, guild)], allowedMentions: { parse: [] } });
        }

        // ─── YARDIM / VARSAYİLAN ────────────────────────────────────────────
        const klan = await Clan.findOne({ guildID, members: userID });

        if (klan) {
            return message.reply({ embeds: [klanKartiEmbed(klan, guild)], allowedMentions: { parse: [] } });
        }

        const tE = guild.emojiGöster(emojiler.tac);
        const uE = guild.emojiGöster(emojiler.uye);
        const pE = guild.emojiGöster(emojiler.Görev.Para);
        const iE = guild.emojiGöster(emojiler.info);
        const ipE = guild.emojiGöster(emojiler.Iptal);
        const stE = guild.emojiGöster(emojiler.staff);
        const yardimEmbed = new genEmbed()
            .setColor("#5865F2")
            .setTitle(`${tE} Klan Sistemi`)
            .setDescription(`${iE} Klanını kur, üye topla, klan kasanı büyüt!`)
            .addFields(
                { name: `${iE} Komutlar`, value: [
                    `\`${prefix}klan kur <İsim>\` — Klan kur (${pE} ${KLAN_KURMA_UCRETI.toLocaleString()} coin)`,
                    `\`${prefix}klan kur <İsim> | <TAG>\` — Tag ile kur`,
                    `\`${prefix}klan davet @arven\` — Üye davet et (lider)`,
                    `\`${prefix}klan kabul\` — Daveti kabul et`,
                    `\`${prefix}klan red\` — Daveti reddet`,
                    `\`${prefix}klan bilgi\` — Klan bilgisi`,
                    `\`${prefix}klan depozit <miktar>\` — Kasaya coin yatır`,
                    `\`${prefix}klan lider @arven\` — Lider devret (${tE})`,
                    `\`${prefix}klan at @arven\` — Üye at (lider)`,
                    `\`${prefix}klan çık\` — Klandan ayrıl`,
                    `\`${prefix}klan sil\` — Klanı feshet (lider)`,
                    `\`${prefix}klanlar\` — Tüm klanları listele`,
                    `\`${prefix}klan sıralama\` — Haftalık klan aktiflik sıralaması`,
                ].join("\n") },
                { name: `${uE} Kurallar`, value: `• Maks. **${MAX_UYE} üye** per klan\n${pE} Kuruluş ücreti: **${KLAN_KURMA_UCRETI.toLocaleString()} coin**\n${ipE} ${stE} Yetkililer klan kuramaz/katılamaz` }
            );

        return message.reply({ embeds: [yardimEmbed], allowedMentions: { parse: [] } });
    }
};
