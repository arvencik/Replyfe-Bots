const { Client, Message, MessageFlags, ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder } = require("discord.js");
const { checkProfanity, trainNew, getStats, debugCheck, setThreshold } = require('../../../../Global/Functions/ProfanityAI');
const TrainingData = require('../../../../Global/Databases/Schemas/Guards/AI.Training.Data');

module.exports = {
    Isim: "küfürai",
    Komut: ["küfürai", "kufurai", "profanityai", "aiküfür"],
    Kullanim: "küfürai <ekle|temiz|kontrol|istatistik|sil|eşik> [metin]",
    Aciklama: "Küfür yapay zekasını yönetir ve eğitir.",
    Kategori: "Yönetim",
    Extend: false,

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        // Sadece yöneticiler kullanabilir
        if (!message.member.permissions.has(0x8n)) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu komutu kullanmak için **Yönetici** yetkisine sahip olmalısınız.`, flags: MessageFlags.Ephemeral });
        }

        const alt = (args[0] || '').toLowerCase();
        const metin = args.slice(1).join(' ').trim();

        // ─── .küfürai ekle <metin> ────────────────────────────────────────
        if (alt === 'ekle') {
            if (!metin) return message.reply({ content: `**Kullanım:** \`.küfürai ekle <küfürlü metin>\`` });

            await trainNew(metin, 'profane', message.author.id, message.guild.id);

            return message.reply({
                content: [
                    `${message.guild.emojiGöster(emojiler.Onay)} **Küfür örneği eklendi ve model güncellendi.**`,
                    `> **Metin:** \`${metin}\``,
                    `> **Etiket:** KÜFÜR`,
                    `> **Ekleyen:** <@${message.author.id}>`,
                ].join('\n')
            });
        }

        // ─── .küfürai temiz <metin> ───────────────────────────────────────
        if (alt === 'temiz') {
            if (!metin) return message.reply({ content: `**Kullanım:** \`.küfürai temiz <temiz metin>\`` });

            await trainNew(metin, 'clean', message.author.id, message.guild.id);

            return message.reply({
                content: [
                    `${message.guild.emojiGöster(emojiler.Onay)} **Temiz örnek eklendi ve model güncellendi.**`,
                    `> **Metin:** \`${metin}\``,
                    `> **Etiket:** TEMİZ`,
                    `> **Ekleyen:** <@${message.author.id}>`,
                ].join('\n')
            });
        }

        // ─── .küfürai kontrol <metin> ─────────────────────────────────────
        if (alt === 'kontrol') {
            if (!metin) return message.reply({ content: `**Kullanım:** \`.küfürai kontrol <metin>\`` });

            const sonuc = await debugCheck(metin);
            const bar = Math.round(sonuc.confidence * 20);
            const dolubos = '█'.repeat(bar) + '░'.repeat(20 - bar);

            return message.reply({
                content: [
                    `**Küfür AI Kontrol Sonucu**`,
                    `> **Metin:** \`${metin}\``,
                    `> **Normalize:** \`${sonuc.normalized}\``,
                    `> **Sonuç:** ${sonuc.isProfane ? '🔴 **KÜFÜR**' : '🟢 **TEMİZ**'}`,
                    `> **Güven:** \`${(sonuc.confidence * 100).toFixed(1)}%\` — \`[${dolubos}]\``,
                    `> **Eşik:** %${(sonuc.threshold * 100).toFixed(0)} (bu değerin üstü küfür sayılır)`,
                ].join('\n')
            });
        }

        // ─── .küfürai istatistik ──────────────────────────────────────────
        if (alt === 'istatistik' || alt === 'stats' || alt === 'stat') {
            const s = getStats();
            const dbSayisi = await TrainingData.countDocuments({});
            const kufurKatkisi = await TrainingData.countDocuments({ label: 'profane' });
            const temizKatkisi = await TrainingData.countDocuments({ label: 'clean' });

            return message.reply({
                content: [
                    `**Küfür AI İstatistikleri**`,
                    `> **Durum:** ${s.ready ? '🟢 Hazır' : '🔴 Hazır Değil'}`,
                    ``,
                    `**Eğitim Verisi**`,
                    `> **Seed Küfür:** \`${s.trainDocs.profane - kufurKatkisi}\` örnek`,
                    `> **Seed Temiz:** \`${s.trainDocs.clean - temizKatkisi}\` örnek`,
                    `> **Staff Katkısı (Küfür):** \`${kufurKatkisi}\` örnek`,
                    `> **Staff Katkısı (Temiz):** \`${temizKatkisi}\` örnek`,
                    `> **Toplam DB Katkısı:** \`${dbSayisi}\` örnek`,
                    ``,
                    `**Model Bilgisi**`,
                    `> **Sözlük Boyutu:** \`${s.vocabSize}\` özellik`,
                    `> **Küfür Eşiği:** \`%${(s.threshold * 100).toFixed(0)}\``,
                    `> **Cache:** \`${s.cache.size}/${s.cache.maxSize}\` giriş`,
                    ``,
                    `**Komutlar:** \`.küfürai ekle\` · \`.küfürai temiz\` · \`.küfürai kontrol\` · \`.küfürai sil\` · \`.küfürai eşik\``,
                ].join('\n')
            });
        }

        // ─── .küfürai sil <metin> ─────────────────────────────────────────
        if (alt === 'sil') {
            if (!metin) return message.reply({ content: `**Kullanım:** \`.küfürai sil <metin>\`` });

            const silinen = await TrainingData.deleteOne({ text: metin });

            if (silinen.deletedCount === 0) {
                return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu metin eğitim veritabanında bulunamadı.` });
            }

            return message.reply({
                content: `${message.guild.emojiGöster(emojiler.Onay)} **Örnek silindi.** — \`${metin}\`\n> Not: Bu değişikliğin etkili olması için botun yeniden başlatılması gerekebilir.`
            });
        }

        // ─── .küfürai liste [sayfa] ───────────────────────────────────────
        if (alt === 'liste') {
            const sayfa = Math.max(1, parseInt(args[1]) || 1);
            const limit = 10;
            const toplam = await TrainingData.countDocuments({});
            const satirlar = await TrainingData.find({})
                .sort({ addedAt: -1 })
                .skip((sayfa - 1) * limit)
                .limit(limit)
                .lean();

            if (satirlar.length === 0) return message.reply({ content: `Eğitim veritabanı boş.` });

            const liste = satirlar.map((r, i) =>
                `\`${(sayfa - 1) * limit + i + 1}.\` ${r.label === 'profane' ? '🔴' : '🟢'} \`${r.text}\``
            ).join('\n');

            return message.reply({
                content: [
                    `**Staff Eğitim Örnekleri** — Sayfa ${sayfa}/${Math.ceil(toplam / limit)} (Toplam: ${toplam})`,
                    liste,
                ].join('\n')
            });
        }

        // ─── .küfürai eşik <0.50-0.99> ───────────────────────────────────
        if (alt === 'eşik' || alt === 'esik' || alt === 'threshold') {
            const deger = parseFloat(args[1]);
            if (isNaN(deger) || deger < 0.5 || deger > 0.99) {
                return message.reply({ content: `**Kullanım:** \`.küfürai eşik <0.50-0.99>\`\nÖrnek: \`.küfürai eşik 0.72\`` });
            }
            setThreshold(deger);
            return message.reply({
                content: `${message.guild.emojiGöster(emojiler.Onay)} **Küfür eşiği güncellendi:** \`%${(deger * 100).toFixed(0)}\`\n> Not: Bu değişiklik yalnızca bot yeniden başlatılana kadar geçerlidir. Kalıcı ayar için \`floodConfig\` kullanın.`
            });
        }

        // ─── Yardım / bilinmeyen alt komut ───────────────────────────────
        return message.reply({
            content: [
                `**Küfür AI Komutları**`,
                `\`\`\``,
                `.küfürai ekle <metin>         → Küfür örneği ekle`,
                `.küfürai temiz <metin>        → Temiz örnek ekle`,
                `.küfürai kontrol <metin>      → Metni test et`,
                `.küfürai istatistik           → Model istatistikleri`,
                `.küfürai liste [sayfa]        → DB örneklerini listele`,
                `.küfürai sil <metin>          → DB örneği sil`,
                `.küfürai eşik <0.50-0.99>     → Küfür eşiğini ayarla`,
                `\`\`\``,
            ].join('\n')
        });
    }
};
