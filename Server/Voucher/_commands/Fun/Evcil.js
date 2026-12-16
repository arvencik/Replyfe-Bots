const { Client, Message, ButtonBuilder, ButtonStyle, ActionRowBuilder, AttachmentBuilder, MessageFlags } = require("discord.js");
const Marriage = require('../../../../Global/Databases/Schemas/Others/Marriage');
const Pet = require('../../../../Global/Databases/Schemas/Others/Pet');
const { createPetCard, computeLiveStats, getLevelFromExp } = require('../../../../Global/Functions/PetCard');
const { genEmbed } = require("../../../../Global/Init/Embed");
const sendLog = require('../../../../Global/Functions/Logger.Helper');

/* ─── Food effect definitions (mirrors PetShop catalogue) ─── */
const FOOD_EFFECTS = {
    basic: { stat: 'hunger', amount: 25, exp: 5 },
    premium: { stat: 'hunger', amount: 50, exp: 10 },
    candy: { stat: 'happiness', amount: 20, exp: 8 },
    toy: { stat: 'happiness', amount: 35, exp: 15 },
    medicine: { stat: 'health', amount: 50, exp: 3 },
};

const FOOD_NAMES = {
    basic: '🥫 Temel Mama',
    premium: '🍖 Premium Mama',
    candy: '🍬 Şeker',
    toy: '🧸 Oyuncak',
    medicine: '💊 İlaç',
};

/* ─── Helpers ─────────────────────────────────────────────── */
function cooldownKey(petId, action) { return `pet_${petId}_${action}`; }
const CD = new Map(); // in-memory cooldown (resets on restart, which is fine)
const COOLDOWNS = { hunger: 5 * 60 * 1000, happiness: 5 * 60 * 1000, health: 10 * 60 * 1000 };

function checkCd(key, ms) {
    const last = CD.get(key) || 0;
    const remaining = ms - (Date.now() - last);
    if (remaining > 0) return Math.ceil(remaining / 1000);
    return 0;
}
function setCd(key) { CD.set(key, Date.now()); }

async function getMarriageAndPet(guildId, userId) {
    const marriage = await Marriage.findOne({
        $or: [{ userID: userId }, { partnerID: userId }],
        guildID: guildId,
    });
    if (!marriage) return { marriage: null, pet: null, partnerId: null };

    const partnerId = marriage.userID === userId ? marriage.partnerID : marriage.userID;
    const pet = await Pet.findOne({
        $or: [{ ownerID: userId }, { partnerID: userId }],
        guildID: guildId,
    });
    return { marriage, pet, partnerId };
}

/* ─── Command ─────────────────────────────────────────────── */
module.exports = {
    Isim: "evcil",
    Komut: ["evcil", "pet", "hayvan"],
    Kullanim: "evcil [besle|oyna|veteriner|isim <ad>|bırak]",
    Aciklama: "Evcil hayvanınızı görüntüler ve bakımını yapar.",
    Kategori: "fun",
    Extend: true,

    onLoad: function (client) { },

    /**
    * @param {Client} client
    * @param {Message} message
    * @param {Array<String>} args
    */
    onRequest: async function (client, message, args) {
        const sub = (args[0] || '').toLowerCase();

        const { marriage, pet, partnerId } = await getMarriageAndPet(message.guild.id, message.author.id);

        if (!marriage) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu komutu kullanmak için **evli olmanız** gerekiyor!` })
                .then(x => setTimeout(() => x.delete(), 6000));
        }

        /* ════════════════════════════════════════════
           DEFAULT — show canvas card
           ════════════════════════════════════════════ */
        if (!sub || sub === 'bak' || sub === 'profil') {
            if (!pet) {
                return message.reply({
                    content: [
                        `${message.guild.emojiGöster(emojiler.Iptal)} Henüz bir evcil hayvanınız yok!`,
                        `\`.petshop\` komutunu kullanarak bir hayvan sahiplenebilirsiniz.`,
                    ].join('\n'),
                }).then(x => setTimeout(() => x.delete(), 8000));
            }

            const live = computeLiveStats(pet);
            const owner = message.member;
            const partner = message.guild.members.cache.get(partnerId);

            // Force PNG for Canvas (WebP not supported)
            const toPNG = (url) => url
                ? url.replace(/\.webp(\?|$)/gi, '.png$1').replace(/format=webp/gi, 'format=png')
                : null;

            // Kart ikonları botun uygulama emojilerinin CDN görsellerinden alınır
            const getEmojiURL = (name) => {
                const e = message.guild.emojiGöster(name);
                return e && e.id ? `https://cdn.discordapp.com/emojis/${e.id}.png?size=64` : null;
            };

            const emojiURLs = {
                hunger: getEmojiURL('gift'),
                happiness: getEmojiURL('Heart'),
                health: getEmojiURL('rubyBit'),
                basic: getEmojiURL('gift'),
                premium: getEmojiURL('sariYildiz'),
                candy: getEmojiURL('a_coins'),
                toy: getEmojiURL('miniicon'),
                medicine: getEmojiURL('tamamlandi'),
                heart: getEmojiURL('Heart'),
            };

            // Build action buttons
            const hasFood = (pet.food.basic > 0 || pet.food.premium > 0);
            const hasPlay = (pet.food.candy > 0 || pet.food.toy > 0);
            const hasMedicine = pet.food.medicine > 0;

            const btnRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('pet_feed').setLabel('Besle').setStyle(ButtonStyle.Success).setDisabled(!hasFood),
                new ButtonBuilder().setCustomId('pet_play').setLabel('Oyna').setStyle(ButtonStyle.Primary).setDisabled(!hasPlay),
                new ButtonBuilder().setCustomId('pet_vet').setLabel('Vet').setStyle(ButtonStyle.Secondary).setDisabled(!hasMedicine),
                new ButtonBuilder().setCustomId('pet_inv').setLabel('Envanter').setStyle(ButtonStyle.Secondary),
            );

            const cardBuffer = await createPetCard({
                ownerUsername: owner?.displayName || 'Sahip',
                ownerAvatarURL: toPNG(owner?.displayAvatarURL({ size: 256, forceStatic: true })) || toPNG(message.author.displayAvatarURL({ size: 256, forceStatic: true })),
                partnerUsername: partner?.displayName || 'Eş',
                partnerAvatarURL: toPNG(partner?.displayAvatarURL({ size: 256, forceStatic: true })) || 'https://cdn.discordapp.com/embed/avatars/1.png',
                petName: pet.name,
                petType: pet.type,
                exp: pet.exp,
                hunger: live.hunger,
                happiness: live.happiness,
                health: live.health,
                food: pet.food,
                adoptedAt: pet.adoptedAt,
                emojiURLs,
            });

            const attach = new AttachmentBuilder(cardBuffer, { name: 'pet_card.png' });

            // Warning if any stat critically low
            const warnings = [];
            if (live.hunger <= 15) warnings.push('⚠️ Hayvancığınız **çok aç!**');
            if (live.happiness <= 15) warnings.push('⚠️ Hayvancığınız **çok mutsuz!**');
            if (live.health <= 15) warnings.push('⚠️ Hayvancığınız **çok hasta!**');

            const sent = await message.channel.send({
                content: warnings.length ? warnings.join(' ') : null,
                files: [attach],
                components: [btnRow],
            });

            // Button collector (only the command sender)
            const filter = (i) => i.user.id === message.author.id;
            const collector = sent.createMessageComponentCollector({ filter, time: 60000 });
            collector.on('end', () => { sent.edit({ components: [] }).catch(() => { }); });

            collector.on('collect', async (i) => {
                try {
                    if (i.customId === 'pet_inv') {
                        await i.reply({
                            content: [
                                `**${appEmoji("sandik") || "📦"} ${pet.name} - Envanter**`,
                                `🥫 Temel Mama: ${pet.food.basic}`,
                                `🍖 Premium Mama: ${pet.food.premium}`,
                                `🍬 Şeker: ${pet.food.candy}`,
                                `🧸 Oyuncak: ${pet.food.toy}`,
                                `💊 İlaç: ${pet.food.medicine}`,
                                ``,
                                `Malzeme almak için \`.petshop\` kullanın.`,
                            ].join('\n'),
                            flags: MessageFlags.Ephemeral,
                        });
                        return;
                    }

                    // Re-fetch pet for accuracy
                    const freshPet = await Pet.findOne({ _id: pet._id });
                    if (!freshPet) { await i.reply({ content: 'Hayvanınız artık yok.', flags: MessageFlags.Ephemeral }); return; }
                    const freshLive = computeLiveStats(freshPet);

                    if (i.customId === 'pet_feed') {
                        const foodKey = freshPet.food.premium > 0 ? 'premium' : 'basic';
                        if (!freshPet.food[foodKey] || freshPet.food[foodKey] <= 0) {
                            await i.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Mama stoğunuz bitti! \`.petshop\` ile alabilirsiniz.`, flags: MessageFlags.Ephemeral });
                            return;
                        }
                        const cdKey = cooldownKey(freshPet._id, 'feed');
                        const remaining = checkCd(cdKey, COOLDOWNS.hunger);
                        if (remaining) {
                            await i.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Çok sık besliyorsunuz! **${remaining} saniye** bekleyin.`, flags: MessageFlags.Ephemeral });
                            return;
                        }
                        const fx = FOOD_EFFECTS[foodKey];
                        const newHunger = Math.min(100, freshLive.hunger + fx.amount);
                        await Pet.updateOne({ _id: freshPet._id }, {
                            $set: { hunger: newHunger, happiness: freshLive.happiness, health: freshLive.health, lastFed: new Date() },
                            $inc: { exp: fx.exp, [`food.${foodKey}`]: -1 },
                        });
                        setCd(cdKey);
                        await i.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} ${freshPet.name} beslendi! Açlık: **${newHunger}/100** (+${fx.amount})`, flags: MessageFlags.Ephemeral });
                        return;
                    }

                    if (i.customId === 'pet_play') {
                        const playKey = freshPet.food.toy > 0 ? 'toy' : 'candy';
                        if (!freshPet.food[playKey] || freshPet.food[playKey] <= 0) {
                            await i.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Oyuncak/Şeker stoğunuz bitti! \`.petshop\` ile alabilirsiniz.`, flags: MessageFlags.Ephemeral });
                            return;
                        }
                        const cdKey = cooldownKey(freshPet._id, 'play');
                        const remaining = checkCd(cdKey, COOLDOWNS.happiness);
                        if (remaining) {
                            await i.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Çok sık oynuyorsunuz! **${remaining} saniye** bekleyin.`, flags: MessageFlags.Ephemeral });
                            return;
                        }
                        const fx = FOOD_EFFECTS[playKey];
                        const newHappy = Math.min(100, freshLive.happiness + fx.amount);
                        await Pet.updateOne({ _id: freshPet._id }, {
                            $set: { hunger: freshLive.hunger, happiness: newHappy, health: freshLive.health, lastPlayed: new Date() },
                            $inc: { exp: fx.exp, [`food.${playKey}`]: -1 },
                        });
                        setCd(cdKey);
                        await i.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} ${freshPet.name} ile oynadınız! Mutluluk: **${newHappy}/100** (+${fx.amount})`, flags: MessageFlags.Ephemeral });
                        return;
                    }

                    if (i.customId === 'pet_vet') {
                        if (!freshPet.food.medicine || freshPet.food.medicine <= 0) {
                            await i.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} İlaç stoğunuz bitti! \`.petshop\` ile alabilirsiniz.`, flags: MessageFlags.Ephemeral });
                            return;
                        }
                        const cdKey = cooldownKey(freshPet._id, 'vet');
                        const remaining = checkCd(cdKey, COOLDOWNS.health);
                        if (remaining) {
                            await i.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Çok sık ilaç veriyorsunuz! **${remaining} saniye** bekleyin.`, flags: MessageFlags.Ephemeral });
                            return;
                        }
                        const fx = FOOD_EFFECTS.medicine;
                        const newHealth = Math.min(100, freshLive.health + fx.amount);
                        await Pet.updateOne({ _id: freshPet._id }, {
                            $set: { hunger: freshLive.hunger, happiness: freshLive.happiness, health: newHealth, lastVet: new Date() },
                            $inc: { exp: fx.exp, 'food.medicine': -1 },
                        });
                        setCd(cdKey);
                        await i.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} ${freshPet.name}'a ilaç verildi! Sağlık: **${newHealth}/100** (+${fx.amount})`, flags: MessageFlags.Ephemeral });
                        return;
                    }
                } catch (err) {
                    console.error('[EVCIL_BTN]', err);
                    if (!i.replied && !i.deferred) {
                        i.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bir hata oluştu.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    }
                }
            });
            return;
        }

        /* ════════════════════════════════════════════
           besle
           ════════════════════════════════════════════ */
        if (sub === 'besle') {
            if (!pet) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Evcil hayvanınız yok!` }).then(x => setTimeout(() => x.delete(), 5000));

            const foodKey = (args[1]?.toLowerCase() === 'premium' && pet.food.premium > 0) ? 'premium'
                : (pet.food.basic > 0) ? 'basic'
                    : (pet.food.premium > 0) ? 'premium' : null;

            if (!foodKey) {
                return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Mama stoğunuz yok! \`.petshop\` ile satın alın.` })
                    .then(x => setTimeout(() => x.delete(), 6000));
            }

            const cdKey = cooldownKey(pet._id, 'feed');
            const remaining = checkCd(cdKey, COOLDOWNS.hunger);
            if (remaining) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} **${remaining} saniye** sonra tekrar besleyebilirsiniz.` }).then(x => setTimeout(() => x.delete(), 5000));

            const live = computeLiveStats(pet);
            const fx = FOOD_EFFECTS[foodKey];
            const newHunger = Math.min(100, live.hunger + fx.amount);
            await Pet.updateOne({ _id: pet._id }, {
                $set: { hunger: newHunger, happiness: live.happiness, health: live.health, lastFed: new Date() },
                $inc: { exp: fx.exp, [`food.${foodKey}`]: -1 },
            });
            setCd(cdKey);

            const levelAfter = getLevelFromExp(pet.exp + fx.exp);
            const levelMsg = levelAfter > getLevelFromExp(pet.exp) ? ` ${appEmoji("KonfetiGif") || "🎉"} **Seviye atladı! → Lv${levelAfter}**` : '';
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} **${pet.name}** beslendi! Açlık: **${newHunger}/100** (+${fx.amount})${levelMsg}` });
        }

        /* ════════════════════════════════════════════
           oyna
           ════════════════════════════════════════════ */
        if (sub === 'oyna') {
            if (!pet) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Evcil hayvanınız yok!` }).then(x => setTimeout(() => x.delete(), 5000));

            const playKey = (args[1]?.toLowerCase() === 'oyuncak' && pet.food.toy > 0) ? 'toy'
                : (pet.food.candy > 0) ? 'candy'
                    : (pet.food.toy > 0) ? 'toy' : null;

            if (!playKey) {
                return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Oyuncak/Şeker stoğunuz yok! \`.petshop\` ile satın alın.` })
                    .then(x => setTimeout(() => x.delete(), 6000));
            }

            const cdKey = cooldownKey(pet._id, 'play');
            const remaining = checkCd(cdKey, COOLDOWNS.happiness);
            if (remaining) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} **${remaining} saniye** sonra tekrar oynayabilirsiniz.` }).then(x => setTimeout(() => x.delete(), 5000));

            const live = computeLiveStats(pet);
            const fx = FOOD_EFFECTS[playKey];
            const newHappy = Math.min(100, live.happiness + fx.amount);
            await Pet.updateOne({ _id: pet._id }, {
                $set: { hunger: live.hunger, happiness: newHappy, health: live.health, lastPlayed: new Date() },
                $inc: { exp: fx.exp, [`food.${playKey}`]: -1 },
            });
            setCd(cdKey);

            const levelAfter = getLevelFromExp(pet.exp + fx.exp);
            const levelMsg = levelAfter > getLevelFromExp(pet.exp) ? ` ${appEmoji("KonfetiGif") || "🎉"} **Seviye atladı! → Lv${levelAfter}**` : '';
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} **${pet.name}** ile oynadınız! Mutluluk: **${newHappy}/100** (+${fx.amount})${levelMsg}` });
        }

        /* ════════════════════════════════════════════
           veteriner / vet
           ════════════════════════════════════════════ */
        if (sub === 'veteriner' || sub === 'vet' || sub === 'doktor') {
            if (!pet) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Evcil hayvanınız yok!` }).then(x => setTimeout(() => x.delete(), 5000));

            if (!pet.food.medicine || pet.food.medicine <= 0) {
                return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} İlaç stoğunuz yok! \`.petshop\` ile satın alın.` })
                    .then(x => setTimeout(() => x.delete(), 6000));
            }

            const cdKey = cooldownKey(pet._id, 'vet');
            const remaining = checkCd(cdKey, COOLDOWNS.health);
            if (remaining) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} **${remaining} saniye** sonra tekrar ilaç verebilirsiniz.` }).then(x => setTimeout(() => x.delete(), 5000));

            const live = computeLiveStats(pet);
            const fx = FOOD_EFFECTS.medicine;
            const newHealth = Math.min(100, live.health + fx.amount);
            await Pet.updateOne({ _id: pet._id }, {
                $set: { hunger: live.hunger, happiness: live.happiness, health: newHealth, lastVet: new Date() },
                $inc: { exp: fx.exp, 'food.medicine': -1 },
            });
            setCd(cdKey);

            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} **${pet.name}'a** ilaç verildi! Sağlık: **${newHealth}/100** (+${fx.amount})` });
        }

        /* ════════════════════════════════════════════
           isim <yeni isim>
           ════════════════════════════════════════════ */
        if (sub === 'isim' || sub === 'isimdeğiştir') {
            if (!pet) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Evcil hayvanınız yok!` }).then(x => setTimeout(() => x.delete(), 5000));

            const newName = args.slice(1).join(' ').trim();
            if (!newName) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Yeni isim girin. Örnek: \`.evcil isim Pamuk\`` }).then(x => setTimeout(() => x.delete(), 5000));
            if (newName.length > 24) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} İsim en fazla 24 karakter olabilir.` }).then(x => setTimeout(() => x.delete(), 5000));

            const oldName = pet.name;
            await Pet.updateOne({ _id: pet._id }, { $set: { name: newName } });
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Hayvanınızın ismi **${oldName}** → **${newName}** olarak değiştirildi!` });
        }

        /* ════════════════════════════════════════════
           bırak
           ════════════════════════════════════════════ */
        if (sub === 'bırak' || sub === 'birak' || sub === 'bıraak') {
            if (!pet) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Evcil hayvanınız yok!` }).then(x => setTimeout(() => x.delete(), 5000));

            const confirmRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('pet_release_yes').setLabel('Evet, Bırak').setStyle(ButtonStyle.Danger),
                new ButtonBuilder().setCustomId('pet_release_no').setLabel('Hayır, İptal').setStyle(ButtonStyle.Secondary),
            );

            const confirmMsg = await message.reply({
                content: `${message.guild.emojiGöster(emojiler.Iptal)} **${pet.name}** isimli hayvanınızı gerçekten bırakmak istiyor musunuz? Bu işlem geri alınamaz.`,
                components: [confirmRow],
            });

            const filter = (i) => i.user.id === message.author.id;
            try {
                const interaction = await confirmMsg.awaitMessageComponent({ filter, time: 30000 });
                await interaction.deferUpdate();
                if (interaction.customId === 'pet_release_yes') {
                    const partnerMember = message.guild.members.cache.get(partnerId);
                    // Ask partner too if online
                    if (partnerMember) {
                        const partnerRow = new ActionRowBuilder().addComponents(
                            new ButtonBuilder().setCustomId('pet_partner_yes').setLabel('Onaylıyorum').setStyle(ButtonStyle.Danger),
                            new ButtonBuilder().setCustomId('pet_partner_no').setLabel('Hayır').setStyle(ButtonStyle.Secondary),
                        );
                        await confirmMsg.edit({
                            content: `${partnerMember} eşiniz **${pet.name}**'ı bırakmak istiyor, onaylıyor musunuz?`,
                            components: [partnerRow],
                        });
                        try {
                            const partnerI = await confirmMsg.awaitMessageComponent({
                                filter: (pi) => pi.user.id === partnerId,
                                time: 30000,
                            });
                            await partnerI.deferUpdate();
                            if (partnerI.customId === 'pet_partner_no') {
                                await confirmMsg.edit({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Eşiniz bırakmayı reddetti.`, components: [] });
                                setTimeout(() => confirmMsg.delete().catch(() => { }), 5000);
                                return;
                            }
                        } catch (_) {
                            // Partner didn't respond = proceed anyway
                        }
                    }
                    await Pet.deleteOne({ _id: pet._id });
                    sendLog({ guildID: message.guild.id, channelName: 'magaza-log', content: `:broken_heart: ${message.member} **${pet.name}** (${pet.type}) hayvanını bıraktı.`, type: 'text' }).catch(() => { });
                    await confirmMsg.edit({ content: `${message.guild.emojiGöster(emojiler.Onay)} **${pet.name}** bırakıldı. Umarım tekrar bir dostunuz olur!`, components: [] });
                    setTimeout(() => confirmMsg.delete().catch(() => { }), 8000);
                } else {
                    await confirmMsg.edit({ content: `${message.guild.emojiGöster(emojiler.Iptal)} İptal edildi.`, components: [] });
                    setTimeout(() => confirmMsg.delete().catch(() => { }), 4000);
                }
            } catch (_) {
                await confirmMsg.edit({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Süre doldu, iptal edildi.`, components: [] }).catch(() => { });
                setTimeout(() => confirmMsg.delete().catch(() => { }), 4000);
            }
            return;
        }

        /* ════════════════════════════════════════════
           Unknown subcommand → help
           ════════════════════════════════════════════ */
        const helpEmbed = new genEmbed()
            .setTitle('🐾 Evcil Hayvan Komutları')
            .setDescription([
                '`.evcil` — Hayvanınızın kartını görüntüler',
                '`.evcil besle [premium]` — Hayvanı besler',
                '`.evcil oyna [oyuncak]` — Hayvanla oynar',
                '`.evcil veteriner` — İlaç verir',
                '`.evcil isim <ad>` — Hayvanın ismini değiştirir',
                '`.evcil bırak` — Hayvanı bırakır',
                '',
                '**Malzeme almak için:** `.petshop`',
            ].join('\n'));
        return message.reply({ embeds: [helpEmbed] }).then(x => setTimeout(() => x.delete(), 15000));
    },
};
