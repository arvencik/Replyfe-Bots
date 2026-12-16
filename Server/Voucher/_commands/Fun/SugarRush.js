const {
    AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
    StringSelectMenuBuilder, MessageFlags
} = require("discord.js");
const { createCanvas } = require('canvas');
const GIFEncoder = require('gifencoder');
const cmdLuck = require('../../../../Global/Databases/Schemas/Others/Users.Command.Luck');
const cmdBlock = require('../../../../Global/Databases/Schemas/Others/Users.Command.Blocks');
const BPUser = require('../../../../Global/Databases/Schemas/Plugins/BattlePass.Users');
const SR = require('./Helpers/SugarRushEngine');
const SRC = require('./Helpers/SugarRushCanvas');
const { replyCard, editCard, stripControls } = require('./Helpers/CV2Card');

const activeSrUsers = new Set();
const MULTI_SPIN_EMOJI = "restore"; // uygulama emojisi
const MAX_RENDER_STEPS = 8;

const SYMBOL_TR = {
    Bear: "Ayıcık", Heart: "Kalp", Star: "Yıldız", Wrapped: "Sargılı Şeker",
    Gumdrop: "Jöle", Bean: "Jelibon", Button: "Draje", Scatter: "Scatter"
};

function getSrEmoji(client) {
    const e = client?.emojiGöster?.(global.emojiler?.SugarRush);
    return { obj: e ? { id: e.id } : { name: "🍭" }, str: e ? `<${e.animated ? "a" : ""}:${e.name}:${e.id}>` : "🍭" };
}

function getSpinBetPackets(client, spins) {
    let currentEmoji = client.emojiGöster(global.emojiler?.Görev?.Para);
    let emojiObj = currentEmoji ? { id: currentEmoji.id, name: currentEmoji.name } : { name: "🍬" };
    const maxValue = spins * 100;
    const multipliers = [0.10, 0.25, 0.50, 0.75, 1.0];
    return multipliers.map(ratio => {
        const bet = Math.floor(maxValue * ratio);
        return { label: `${bet.toLocaleString()} Coin Seç`, description: `Kasanızdan ${bet.toLocaleString()} coin eksilir.`, value: `${bet}`, emoji: emojiObj };
    });
}

function getLuckPackets(client) {
    let noLuckEmoji = client.emojiGöster(global.emojiler?.wortex_Iptal);
    let luckEmoji = client.emojiGöster(global.emojiler?.Görev?.Para);
    let megaEmoji = client.emojiGöster(global.emojiler?.Görev?.golds) || luckEmoji;
    let noLuckObj = noLuckEmoji ? { id: noLuckEmoji.id } : { name: "❌" };
    let luckObj = luckEmoji ? { id: luckEmoji.id } : { name: "🍀" };
    let megaObj = megaEmoji ? { id: megaEmoji.id } : { name: "⭐" };
    return [
        { label: "Şans İstemiyorum", description: "Ekstra Maliyet Yok", value: "0:0", emoji: noLuckObj },
        { label: "%25 Ekstra Şans Satın Al", description: "Maliyet: 1,100,000 Coin", value: "0.25:1100000", emoji: luckObj },
        { label: "%35 Ekstra Şans Satın Al", description: "Maliyet: 2,750,000 Coin", value: "0.35:2750000", emoji: luckObj },
        { label: "%50 Ekstra Şans Satın Al", description: "Maliyet: 5,500,000 Coin", value: "0.50:5500000", emoji: luckObj },
        { label: "%100 MEGA Şans Satın Al", description: "Maliyet: 55,000,000 Coin", value: "1.00:55000000", emoji: megaObj }
    ];
}

function getSpeedPackets() {
    return [
        { label: "Orta Spin Hızı", description: "Standart Sugar Rush Akışı", value: "2500", emoji: { name: "1️⃣" } },
        { label: "Hızlı Spin", description: "Akıcı ve seri dönüş", value: "1000", emoji: { name: "2️⃣" } },
        { label: "Turbo Spin", description: "Aşırı hızlı anında sonuç", value: "250", emoji: { name: "3️⃣" } }
    ];
}

function findRawValue(packet, customId) {
    const search = (comps) => {
        for (const c of comps) {
            if (c.custom_id === customId) return c.value || (c.values ? c.values[0] : null);
            if (c.components) { const f = search(c.components); if (f) return f; }
            if (c.component) { const f = search([c.component]); if (f) return f; }
        }
    };
    return search(packet.data?.components || []);
}

function buildSrControls(userId, client, bet) {
    const { obj } = getSrEmoji(client);
    const singleRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`sr_single_${userId}`)
            .setLabel("Hızlı Tekli Spin")
            .setEmoji(obj)
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`sr_buy_${userId}`)
            .setLabel(`Bonus Satın Al (${(bet * SR.BUY_BONUS_X).toLocaleString()})`)
            .setEmoji({ name: "🍬" })
            .setStyle(ButtonStyle.Primary)
    );
    const packRow = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(`sr_pack_${userId}`)
            .setPlaceholder("Çoklu Spin Paketi Seç")
            .addOptions(
                [10, 20, 30, 40, 50, 75, 100].map(n => ({
                    label: `${n} Spin Oyna`, description: `Oyun peş peşe ${n} kere dönecektir.`, value: `${n}`, emoji: MULTI_SPIN_EMOJI
                }))
            )
    );
    return [singleRow, packRow];
}

module.exports = {
    Isim: "sugarrush",
    Komut: ["sr", "sugar", "şeker", "seker"],
    Kullanim: "sugarrush <bahis>",
    Aciklama: "Sugar Rush slot oyunu. 5+ bitişik şeker kazandırır, çarpan noktaları x128'e kadar katlanır, 3+ Scatter bedava spin verir!",
    Kategori: "eco",
    Extend: true,

    onRequest: async function (client, message, args) {
        let blockCheck = await cmdBlock.findById(message.author.id);
        if (blockCheck && blockCheck.lastData && blockCheck.lastData.type === "economy") {
            if (Date.now() < blockCheck.lastData.finish) {
                return message.reply({
                    content: `${message.guild.emojiGöster(global.emojiler?.wortex_Iptal || 'x')} Ekonomi oyunlarından yasaklısınız!\nKalan Süre: <t:${Math.floor(blockCheck.lastData.finish / 1000)}:R>\nSebep: \`${blockCheck.lastData.reason}\``
                });
            } else {
                await cmdBlock.findByIdAndDelete(message.author.id);
            }
        }

        let balance = await client.Economy.viewBalance(message.author.id, 1);
        let betInput = parseInt(args[0]);
        const ekonomiCarpan = (global.ayarlar && typeof global.ayarlar.ekonomiCarpan === "number") ? global.ayarlar.ekonomiCarpan : 100;
        const minSpinBet = Math.max(10, Math.floor(ekonomiCarpan * 0.1));
        const maxSpinBet = Math.max(minSpinBet, Math.floor(ekonomiCarpan * 50));

        if (isNaN(betInput) || betInput < minSpinBet || betInput > maxSpinBet) {
            return message.reply(`Lütfen geçerli bir bahis miktarı belirtin. Mevcut ekonomi çarpanı (**%${ekonomiCarpan}**) ile tekli bahis aralığı **${minSpinBet} - ${maxSpinBet.toLocaleString()}** olmalıdır.`)
                .then(s => setTimeout(() => s.delete().catch(() => { }), 6000));
        }

        if (balance < betInput) {
            return message.reply(`Yetersiz bakiye! Bakiyeniz: \`${balance.toLocaleString()}\``)
                .then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        }

        const serverName = global.ayarlar?.serverName || 'Coin';
        const { str: srEmojiStr } = getSrEmoji(client);

        let initialMsg = await replyCard(message, {
            title: `${srEmojiStr} Sugar Rush`,
            body: [
                `**Bahis:** \`${betInput.toLocaleString()}\` ${serverName}`,
                `**Bakiyeniz:** \`${balance.toLocaleString()}\` ${serverName}`,
                '',
                '**Oyun Kuralları:**',
                '- Yatay/dikey **bitişik 5+ aynı şeker** kazandırır, kazanan şekerler patlar ve yenileri düşer.',
                '- Şeker patlayan kare **işaretlenir**; aynı karede tekrar patlarsa **x2** olur, her seferinde ikiye katlanır (**x128**\'e kadar).',
                '- **3+ Scatter** → 10 / 12 / 15 / 20 / 30 Bedava Spin. Bedava spinlerde çarpanlar **sıfırlanmaz**!',
                `- **Bonus Satın Al:** Bahsin ${SR.BUY_BONUS_X} katına doğrudan bedava spin.`,
                `- Maksimum kazanç bahsin **${SR.MAX_WIN_X.toLocaleString()}x** katıdır.`
            ],
            color: 0xFF5FB4,
            footer: 'Tekli spin veya bonus için butona, çoklu spin için menüden paket seçin.',
            controls: buildSrControls(message.author.id, client, betInput)
        });

        const collector = initialMsg.createMessageComponentCollector({
            filter: i => i.user.id === message.author.id,
            idle: 30000,
            time: 1800000
        });

        collector.on('collect', async interaction => {
            if (activeSrUsers.has(interaction.user.id)) {
                return interaction.reply({ content: "Şu anda bir spin işlemi devam ediyor, lütfen bekleyin.", flags: MessageFlags.Ephemeral }).catch(() => { });
            }

            if (interaction.customId.startsWith("sr_pack_")) {
                const selectedSpins = parseInt(interaction.values[0]);
                const betOptionsList = getSpinBetPackets(interaction.client, selectedSpins);

                await interaction.client.rest.post(`/interactions/${interaction.id}/${interaction.token}/callback`, {
                    body: {
                        type: 9,
                        data: {
                            title: `${selectedSpins} Spin İçin Seçenekler`,
                            custom_id: `sr_spin_modal_${selectedSpins}`,
                            components: [
                                { type: 18, label: "Spin Başı Maliyet Seçimi", component: { type: 3, custom_id: "spin_bet", options: betOptionsList } },
                                { type: 18, label: "Şans Faktörü Seçimi", component: { type: 3, custom_id: "luck_pack", options: getLuckPackets(interaction.client) } },
                                { type: 18, label: "Oyun Hızı", component: { type: 3, custom_id: "spin_speed", options: getSpeedPackets() } }
                            ]
                        }
                    }
                }).catch(() => { });

                let modalRes;
                const promise = new Promise(resolve => { modalRes = resolve; });
                const raw = (p) => {
                    const uid = p.d?.member?.user?.id || p.d?.user?.id;
                    if (p.t === "INTERACTION_CREATE" && p.d.type === 5 && uid === interaction.user.id && p.d.data.custom_id === `sr_spin_modal_${selectedSpins}`) {
                        modalRes(p.d);
                        client.off("raw", raw);
                    }
                };
                client.on("raw", raw);
                const timeout = setTimeout(() => { client.off("raw", raw); modalRes(null); }, 60000);
                const data = await promise;
                clearTimeout(timeout);
                if (!data) return;

                const spinBetRaw = findRawValue(data, "spin_bet");
                const luckPackRaw = findRawValue(data, "luck_pack") || "0:0";
                const spinSpeedRaw = findRawValue(data, "spin_speed") || "2500";

                if (!spinBetRaw) {
                    await client.rest.post(`/interactions/${data.id}/${data.token}/callback`, {
                        body: { type: 4, data: { content: `Geçersiz bir bütçe paketi seçtiniz.`, flags: 64 } }
                    }).catch(() => { });
                    return;
                }

                const spins = selectedSpins;
                const perSpinBet = parseInt(spinBetRaw);
                const [luckChanceStr, luckCostStr] = luckPackRaw.split(":");
                const luckChance = parseFloat(luckChanceStr);
                const luckCost = parseInt(luckCostStr);
                const spinSpeed = parseInt(spinSpeedRaw);
                const totalBudget = (perSpinBet * spins) + luckCost;
                const currentBalance = await client.Economy.viewBalance(interaction.user.id, 1);

                if (currentBalance < totalBudget) {
                    await client.rest.post(`/interactions/${data.id}/${data.token}/callback`, {
                        body: { type: 4, data: { content: `Toplam maliyet (\`${totalBudget.toLocaleString()}\`) için yetersiz bakiye!`, flags: 64 } }
                    }).catch(() => { });
                    return;
                }

                await client.rest.post(`/interactions/${data.id}/${data.token}/callback`, { body: { type: 6 } }).catch(() => { });

                collector.resetTimer({ idle: 86400000 });
                activeSrUsers.add(interaction.user.id);
                try {
                    if (luckCost > 0) await client.Economy.updateBalance(interaction.user.id, luckCost, "remove", 1, true);
                    await startGame(client, interaction, initialMsg, perSpinBet, spins, {
                        useUpfrontBudget: true, upfrontBudget: perSpinBet * spins,
                        boughtLuckChance: luckChance, luckCost, delayMS: spinSpeed, controlsBet: betInput
                    });
                } finally {
                    activeSrUsers.delete(interaction.user.id);
                    collector.resetTimer({ idle: 30000 });
                }
                return;
            }

            if (interaction.customId.startsWith("sr_single_") || interaction.customId.startsWith("sr_buy_")) {
                const isBuy = interaction.customId.startsWith("sr_buy_");
                if (isBuy) {
                    const buyCost = betInput * SR.BUY_BONUS_X;
                    const bal = await client.Economy.viewBalance(interaction.user.id, 1);
                    if (bal < buyCost) {
                        return interaction.reply({ content: `Bonus için \`${buyCost.toLocaleString()}\` ${serverName} gerekiyor. Bakiyeniz: \`${bal.toLocaleString()}\``, flags: MessageFlags.Ephemeral }).catch(() => { });
                    }
                }
                activeSrUsers.add(interaction.user.id);
                await interaction.deferUpdate().catch(() => { });
                collector.resetTimer({ idle: 86400000 });
                try {
                    await startGame(client, interaction, initialMsg, betInput, 1, { buyBonus: isBuy, controlsBet: betInput });
                } finally {
                    activeSrUsers.delete(interaction.user.id);
                    collector.resetTimer({ idle: 30000 });
                }
            }
        });

        collector.on('end', () => {
            stripControls(initialMsg).catch(() => { });
        });
    }
};

function bigWinTitle(winX) {
    if (winX >= 100) return "SUGAR RUSH!";
    if (winX >= 50) return "MEGA KAZANÇ";
    if (winX >= 25) return "SÜPER KAZANÇ";
    if (winX >= 10) return "BÜYÜK KAZANÇ";
    return null;
}

async function renderSpinGif(result, bet, spinWin, frameInfo) {
    const { W, H, drawFrame, cellPos } = SRC;
    const encoder = new GIFEncoder(W, H);
    const gifStream = encoder.createReadStream();
    const chunks = [];
    gifStream.on('data', c => chunks.push(c));
    const done = new Promise(r => gifStream.on('end', r));
    encoder.start();
    encoder.setRepeat(-1);
    encoder.setQuality(30);

    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');
    const base = { header: frameInfo.header, info: frameInfo.info };
    const frame = (delay, opts) => { encoder.setDelay(delay); drawFrame(ctx, { ...base, ...opts }); encoder.addFrame(ctx); };

    // 1) Düşüş
    for (const p of [0.4, 0.75, 1]) frame(p === 1 ? 120 : 70, { grid: result.initialGrid, spots: result.initialSpots, dropProgress: p });

    // 2) Patlamalar (çok uzun zincirlerde ilk adımlar gösterilir, sonra son duruma atlanır)
    const steps = result.steps.slice(0, MAX_RENDER_STEPS);
    for (const st of steps) {
        const labels = st.clusters.map(cl => {
            const mid = cl.cells.reduce((best, c) => {
                const p = cellPos(c);
                const d = Math.abs(p.x - cl.cells.reduce((a, k) => a + cellPos(k).x, 0) / cl.size) + Math.abs(p.y - cl.cells.reduce((a, k) => a + cellPos(k).y, 0) / cl.size);
                return d < best.d ? { c, d } : best;
            }, { c: cl.cells[0], d: Infinity }).c;
            const amount = Math.max(1, Math.floor(cl.winX * bet)).toLocaleString();
            return { idx: mid, text: cl.mult > 1 ? `${amount} x${cl.mult}` : amount };
        });
        frame(280, { grid: st.grid, spots: st.spotsBefore, highlight: st.exploded, labels });
        frame(170, { grid: st.grid.map((s, i) => st.exploded.has(i) ? null : s), spots: st.spotsAfter });
    }

    // 3) Scatter parlaması
    if (result.freeSpins > 0) {
        for (let i = 0; i < 2; i++) frame(220, { grid: result.finalGrid, spots: result.finalSpots, scatterFlash: i === 0 });
    }

    // 4) Son kare
    const title = bigWinTitle(spinWin / bet);
    frame(2000, { grid: result.finalGrid, spots: result.finalSpots, banner: title ? { title, amount: Math.floor(spinWin).toLocaleString() } : null });

    encoder.finish();
    await done;
    return Buffer.concat(chunks);
}

async function startGame(client, interaction, gameMessage, bet, spins, options = {}) {
    const userId = interaction.user.id;
    const useUpfrontBudget = !!options.useUpfrontBudget;
    const upfrontBudget = Number.isFinite(options.upfrontBudget) ? Math.floor(options.upfrontBudget) : 0;
    const luckCost = options.luckCost || 0;
    const boughtLuckChance = options.boughtLuckChance || 0;
    const isMega = boughtLuckChance >= 1;
    const controlsBet = options.controlsBet || bet;
    const delayMS = options.delayMS || 2500;
    const serverName = global.ayarlar?.serverName || 'Coin';
    const { str: srEmojiStr } = getSrEmoji(client);
    const paraEmoji = client.emojiGöster(global.emojiler?.Görev?.Para);
    const paraEmojiStr = paraEmoji ? `<${paraEmoji.animated ? "a" : ""}:${paraEmoji.name}:${paraEmoji.id}>` : '💰';

    let totalWin = 0;
    let totalSpent = luckCost;
    let upfrontDeducted = false;
    const maxRoundWin = bet * SR.MAX_WIN_X;

    const stopWith = async (text) => {
        await editCard(gameMessage, {
            title: `${srEmojiStr} Sugar Rush`, body: text, color: 0xFF6B6B,
            controls: buildSrControls(userId, client, controlsBet)
        });
    };

    for (let paid = 1; paid <= spins; paid++) {
        // ── Ödeme ──
        if (options.buyBonus) {
            const cost = bet * SR.BUY_BONUS_X;
            const bal = await client.Economy.viewBalance(userId, 1);
            if (bal < cost) return stopWith(`Bonus satın alınamadı: Yetersiz bakiye!\nMevcut bakiye: \`${bal.toLocaleString()}\` ${serverName}`);
            await client.Economy.updateBalance(userId, cost, "remove", 1, true);
            totalSpent += cost;
        } else if (useUpfrontBudget) {
            if (!upfrontDeducted) {
                const bal = await client.Economy.viewBalance(userId, 1);
                if (bal < upfrontBudget) return stopWith(`Spin durduruldu: Yetersiz bakiye!\nMevcut bakiye: \`${bal.toLocaleString()}\` ${serverName}`);
                await client.Economy.updateBalance(userId, upfrontBudget, "remove", 1, true);
                totalSpent += upfrontBudget;
                upfrontDeducted = true;
            }
        } else {
            const bpUserDoc = await BPUser.findOne({ userID: userId, isPremium: true }).catch(() => null);
            if (bpUserDoc && (bpUserDoc.premiumFreespins || 0) > 0) {
                await BPUser.findOneAndUpdate({ userID: userId }, { $inc: { premiumFreespins: -1 } });
            } else {
                const bal = await client.Economy.viewBalance(userId, 1);
                if (bal < bet) return stopWith(`Spin durduruldu: Yetersiz bakiye!\nMevcut bakiye: \`${bal.toLocaleString()}\` ${serverName}`);
                await client.Economy.updateBalance(userId, bet, "remove", 1, true);
                totalSpent += bet;
            }
        }

        // ── Ana spin ──
        const isLucky = !options.buyBonus && (!!(await cmdLuck.findById(userId).catch(() => null)) || (boughtLuckChance > 0 && Math.random() < boughtLuckChance));
        const baseResult = SR.playSpin({
            spots: SR.newSpots(),
            lucky: isLucky,
            forceScatters: options.buyBonus ? SR.rollBuyScatterCount(Math.random) : 0,
        });

        let roundWin = 0;
        const payout = (winX) => {
            const raw = winX > 0 ? Math.max(1, Math.floor(winX * bet)) : 0;
            const capped = Math.min(raw, Math.max(0, maxRoundWin - roundWin));
            roundWin += capped;
            return capped;
        };

        let spinWin = payout(baseResult.winX);
        const notes = [];
        if (isLucky) notes.push("🍀 Şanslı spin!");

        // MEGA şans: paket maliyeti spinlere yayılarak geri ödenir (ızgara kazancından bağımsız)
        let megaBonus = 0;
        if (isMega) {
            const amort = luckCost / spins;
            const r = Math.random();
            if (r < 0.20) megaBonus = 0;
            else if (r < 0.85) megaBonus = Math.floor(amort * (0.98 + Math.random() * 0.04));
            else megaBonus = Math.floor(amort + 110000 + Math.random() * 110000);
            if (megaBonus > 0) notes.push(`${appEmoji("sariYildiz") || "⭐"} MEGA ŞANS BONUSU: +${megaBonus.toLocaleString()}`);
        }

        let freeSpinsLeft = baseResult.freeSpins;
        const fsTotal = { n: freeSpinsLeft };
        const maxHit = () => roundWin >= maxRoundWin;
        if (maxHit()) { freeSpinsLeft = 0; notes.push(`${appEmoji("kupa1") || "🏆"} MAKSİMUM KAZANÇ (${SR.MAX_WIN_X}x)!`); }

        await publishSpin({
            result: baseResult, spinWin, extraWin: megaBonus, notes,
            header: options.buyBonus ? "BONUS SATIN ALINDI" : null,
            spinLabel: spins > 1 ? `Spin: ${paid}/${spins}` : `Spin`,
            fsTriggered: freeSpinsLeft > 0 ? baseResult.freeSpins : 0, fsLeft: freeSpinsLeft,
            showControls: spins === paid && freeSpinsLeft === 0,
        });

        // ── Bedava spinler: çarpan noktaları tur boyunca korunur ──
        if (freeSpinsLeft > 0) {
            await sleep(delayMS);
            const fsSpots = SR.newSpots();
            let fsIndex = 0;
            let bonusWin = 0;
            while (freeSpinsLeft > 0) {
                freeSpinsLeft--;
                fsIndex++;
                const res = SR.playSpin({ spots: fsSpots, inFreeSpins: true });
                const win = payout(res.winX);
                bonusWin += win;
                const fsNotes = [];
                if (res.freeSpins > 0) { freeSpinsLeft += res.freeSpins; fsTotal.n += res.freeSpins; fsNotes.push(`🍭 +${res.freeSpins} Bedava Spin!`); }
                if (maxHit()) { freeSpinsLeft = 0; fsNotes.push(`${appEmoji("kupa1") || "🏆"} MAKSİMUM KAZANÇ (${SR.MAX_WIN_X}x)!`); }
                if (freeSpinsLeft === 0) fsNotes.push(`**Bonus Toplamı:** \`${bonusWin.toLocaleString()}\` ${serverName}`);
                await publishSpin({
                    result: res, spinWin: win, extraWin: 0, notes: fsNotes,
                    header: `BEDAVA SPİN ${fsIndex}/${fsTotal.n}`,
                    spinLabel: `Bedava: ${fsIndex}/${fsTotal.n}`,
                    fsTriggered: 0, fsRetrigger: res.freeSpins, fsLeft: freeSpinsLeft,
                    showControls: spins === paid && freeSpinsLeft === 0,
                });
                if (freeSpinsLeft > 0) await sleep(delayMS);
            }
        }

        if (paid < spins) await sleep(delayMS);
    }

    async function publishSpin({ result, spinWin, extraWin, notes, header, spinLabel, fsTriggered, fsRetrigger = 0, fsLeft, showControls }) {
        const credited = spinWin + extraWin;
        const projectedTotal = totalWin + credited;
        const net = projectedTotal - totalSpent;
        const netStr = `${net >= 0 ? "+" : "-"}${Math.abs(Math.floor(net)).toLocaleString()}`;

        const gif = await renderSpinGif(result, bet, spinWin, {
            header,
            info: {
                left1: `Bahis: ${bet.toLocaleString()} | ${spinLabel}`,
                left2: `Net: ${netStr} $`,
                right1: `Spin: ${Math.floor(credited).toLocaleString()}`,
                right2: `Toplam: ${Math.floor(projectedTotal).toLocaleString()}`,
                netPositive: net >= 0,
                spinWin: credited > 0,
            }
        });

        if (credited > 0) {
            totalWin += credited;
            await client.Economy.updateBalance(userId, credited, "add", 1, true);
        }

        const desc = [];
        if (spinWin > 0) {
            desc.push(`${paraEmojiStr} **Bu Spin Kazancı:** \`${spinWin.toLocaleString()}\` ${serverName}`);
            const parts = [];
            for (const st of result.steps) for (const cl of st.clusters) {
                parts.push(`${SYMBOL_TR[cl.sym.name]} x${cl.size}${cl.mult > 1 ? ` (Çarpan x${cl.mult})` : ""}`);
            }
            const shown = parts.slice(0, 12);
            if (parts.length > shown.length) shown.push(`+${parts.length - shown.length} küme daha`);
            desc.push(`\`\`\`${shown.join(', ')}\`\`\``);
        } else {
            desc.push(`Bu spin kazanç vermedi.`);
        }
        const bestSpot = Math.max(...result.finalSpots);
        if (bestSpot >= 2) desc.push(`🍬 **En yüksek çarpan noktası:** x${bestSpot}`);
        desc.push(...notes);
        if (fsTriggered > 0) desc.push(`\n**${result.scatters} Scatter geldi — ${fsTriggered} Bedava Spin başlıyor!**`);
        if (fsRetrigger > 0 || (fsLeft > 0 && !fsTriggered)) desc.push(`Kalan Bedava Spin: **${fsLeft}**`);

        const attachmentName = `sr_${Date.now()}.gif`;
        await editCard(gameMessage, {
            title: `${srEmojiStr} Sugar Rush`,
            body: desc,
            color: credited > 0 ? 0xFFD700 : 0xFF5FB4,
            footer: `${spinLabel} | Net: ${netStr} $`,
            controls: showControls ? buildSrControls(userId, client, controlsBet) : []
        }, new AttachmentBuilder(gif, { name: attachmentName }));
    }
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
