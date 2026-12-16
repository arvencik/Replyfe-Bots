const {
    AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
    StringSelectMenuBuilder, MessageFlags
} = require("discord.js");
const { replyCard, editCard, stripControls } = require('./Helpers/CV2Card');
const { createCanvas, loadImage } = require('canvas');
const GIFEncoder = require('gifencoder');
const cmdLuck = require('../../../../Global/Databases/Schemas/Others/Users.Command.Luck');
const cmdBlock = require('../../../../Global/Databases/Schemas/Others/Users.Command.Blocks');
const BPUser = require('../../../../Global/Databases/Schemas/Plugins/BattlePass.Users');
const path = require('path');

const activeSbUsers = new Set();
const MULTI_SPIN_EMOJI = "restore"; // uygulama emojisi
const SPOIL_CHANCE = 0.6;

function spoilNearWinClusters(gridArr, syms, totalWeight, chance) {
    const idxByName = {};
    gridArr.forEach((s, idx) => {
        if (s && s.name !== "Scatter") {
            (idxByName[s.name] = idxByName[s.name] || []).push(idx);
        }
    });
    for (const name in idxByName) {
        const idxs = idxByName[name];
        if (idxs.length >= 8 && Math.random() < chance) {
            const pick = idxs[Math.floor(Math.random() * idxs.length)];
            let replacement;
            do {
                let r = Math.random() * totalWeight;
                let acc = 0;
                for (const sym of syms) {
                    acc += sym.weight;
                    if (r <= acc) { replacement = sym; break; }
                }
            } while (replacement.name === name || replacement.name === "Scatter");
            gridArr[pick] = replacement;
        }
    }
    return gridArr;
}

function getSpinBetPackets(client, spins) {
    let options = [];
    let currentEmoji = client.emojiGöster(global.emojiler?.Görev?.Para);
    let emojiObj = currentEmoji ? { id: currentEmoji.id } : { name: "🎰" };
    const maxValue = spins * 100;
    const multipliers = [0.10, 0.25, 0.50, 0.75, 1.0];
    for (let ratio of multipliers) {
        let bet = Math.floor(maxValue * ratio);
        options.push({
            label: `${bet.toLocaleString()} Coin Seç`,
            description: `Kasanızdan ${bet.toLocaleString()} coin eksilir.`,
            value: `${bet}`,
            emoji: emojiObj
        });
    }
    return options;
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
        { label: "%25 Ekstra Şans Satın Al", description: "Maliyet: 1,000,000 Coin", value: "0.25:1000000", emoji: luckObj },
        { label: "%35 Ekstra Şans Satın Al", description: "Maliyet: 2,500,000 Coin", value: "0.35:2500000", emoji: luckObj },
        { label: "%50 Ekstra Şans Satın Al", description: "Maliyet: 5,000,000 Coin", value: "0.50:5000000", emoji: luckObj },
        { label: "%100 MEGA Şans Satın Al", description: "Maliyet: 50,000,000 Coin", value: "1.00:50000000", emoji: megaObj }
    ];
}

function getSpeedPackets(client) {
    return [
        { label: "Orta Spin Hızı", description: "Standart Sweet Bonanza Akışı", value: "2500", emoji: { name: "1️⃣" } },
        { label: "Hızlı Spin", description: "Akıcı ve seri dönüş", value: "1000", emoji: { name: "2️⃣" } },
        { label: "Turbo Spin", description: "Aşırı hızlı anında sonuç (Çat Çat)", value: "250", emoji: { name: "3️⃣" } }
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

function buildSweetControls(userId, client) {
    const sbEmoji = client?.emojiGöster?.(global.emojiler?.SweetBonanza);
    const sbEmojiObj = sbEmoji ? { id: sbEmoji.id } : { name: "🎰" };
    const singleRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`sb_single_${userId}`)
            .setLabel("Hızlı Tekli Spin")
            .setEmoji(sbEmojiObj)
            .setStyle(ButtonStyle.Secondary)
    );
    const packRow = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(`sb_pack_${userId}`)
            .setPlaceholder("Çoklu Spin Paketi Seç")
            .addOptions(
                { label: "10 Spin Oyna", description: "Oyun peş peşe 10 kere dönecektir.", value: "10", emoji: MULTI_SPIN_EMOJI },
                { label: "20 Spin Oyna", description: "Oyun peş peşe 20 kere dönecektir.", value: "20", emoji: MULTI_SPIN_EMOJI },
                { label: "30 Spin Oyna", description: "Oyun peş peşe 30 kere dönecektir.", value: "30", emoji: MULTI_SPIN_EMOJI },
                { label: "40 Spin Oyna", description: "Oyun peş peşe 40 kere dönecektir.", value: "40", emoji: MULTI_SPIN_EMOJI },
                { label: "50 Spin Oyna", description: "Oyun peş peşe 50 kere dönecektir.", value: "50", emoji: MULTI_SPIN_EMOJI },
                { label: "75 Spin Oyna", description: "Oyun peş peşe 75 kere dönecektir.", value: "75", emoji: MULTI_SPIN_EMOJI },
                { label: "100 Spin Oyna", description: "Oyun peş peşe 100 kere dönecektir.", value: "100", emoji: MULTI_SPIN_EMOJI }
            )
    );
    return [singleRow, packRow];
}

module.exports = {
    Isim: "sweetbonanza",
    Komut: ["sb", "bonanza", "sweet"],
    Kullanim: "sweetbonanza <bahis>",
    Aciklama: "Sweet Bonanza slot oyunu. 8+ sembol kazandırır, 3+ Scatter 10 bedava spin verir!",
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
        const sbEmoji = client.emojiGöster(global.emojiler?.SweetBonanza);
        const sbEmojiStr = sbEmoji ? `<:${sbEmoji.name}:${sbEmoji.id}>` : '🎰';

        let initialMsg = await replyCard(message, {
            title: `${sbEmojiStr} Sweet Bonanza`,
            body: [
                `**Bahis:** \`${betInput.toLocaleString()}\` ${serverName}`,
                `**Bakiyeniz:** \`${balance.toLocaleString()}\` ${serverName}`,
                '',
                '**Oyun Kuralları:**',
                '- 8+ aynı sembol gelince kazanırsınız.',
                '- 3+ Scatter (Lolipop) gelirse 10 Bedava Spin başlar!',
                '- Çarpan simgeleri patlayarak kazancınızı katlayabilir!'
            ],
            color: 0xFF69B4,
            footer: 'Tekli spin için butona, çoklu spin için menüden paket seçin.',
            controls: buildSweetControls(message.author.id, client)
        });

        const collector = initialMsg.createMessageComponentCollector({
            filter: i => i.user.id === message.author.id,
            idle: 30000,
            time: 1800000
        });

        collector.on('collect', async interaction => {
            if (activeSbUsers.has(interaction.user.id)) {
                return interaction.reply({ content: "Şu anda bir spin işlemi devam ediyor, lütfen bekleyin.", flags: MessageFlags.Ephemeral }).catch(() => { });
            }

            if (interaction.customId.startsWith("sb_pack_")) {
                const selectedSpins = parseInt(interaction.values[0]);
                const betOptionsList = getSpinBetPackets(interaction.client, selectedSpins);

                if (betOptionsList.length === 0) {
                    return interaction.reply({ content: `Şu anki ekonomi çarpanıyla geçerli çoklu spin paketi bulunamadı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                }

                await interaction.client.rest.post(`/interactions/${interaction.id}/${interaction.token}/callback`, {
                    body: {
                        type: 9,
                        data: {
                            title: `${selectedSpins} Spin İçin Seçenekler`,
                            custom_id: `sb_spin_modal_${selectedSpins}`,
                            components: [
                                {
                                    type: 18,
                                    label: "Spin Başı Maliyet Seçimi",
                                    component: { type: 3, custom_id: "spin_bet", options: betOptionsList }
                                },
                                {
                                    type: 18,
                                    label: "Şans Faktörü Seçimi",
                                    component: { type: 3, custom_id: "luck_pack", options: getLuckPackets(interaction.client) }
                                },
                                {
                                    type: 18,
                                    label: "Oyun Hızı",
                                    component: { type: 3, custom_id: "spin_speed", options: getSpeedPackets(interaction.client) }
                                }
                            ]
                        }
                    }
                }).catch(() => { });

                let modalRes;
                const promise = new Promise(resolve => { modalRes = resolve; });
                const raw = (p) => {
                    const uid = p.d?.member?.user?.id || p.d?.user?.id;
                    if (p.t === "INTERACTION_CREATE" && p.d.type === 5 && uid === interaction.user.id && p.d.data.custom_id === `sb_spin_modal_${selectedSpins}`) {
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
                        body: { type: 4, data: { content: `Geçersiz bir bütçe paketi seçtiniz. Lütfen seçimlerinizi eksiksiz yapın.`, flags: 64 } }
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
                        body: {
                            type: 4,
                            data: {
                                content: `Toplam maliyet (\`${totalBudget.toLocaleString()}\`) için yetersiz bakiye!\nSeçilen Oyun Maliyeti: \`${(spins * perSpinBet).toLocaleString()}\`\nŞans Satın Alma Maliyeti: \`${luckCost.toLocaleString()}\``,
                                flags: 64
                            }
                        }
                    }).catch(() => { });
                    return;
                }

                await client.rest.post(`/interactions/${data.id}/${data.token}/callback`, { body: { type: 6 } }).catch(() => { });

                collector.resetTimer({ idle: 86400000 });
                activeSbUsers.add(interaction.user.id);
                try {
                    if (luckCost > 0) {
                        await client.Economy.updateBalance(interaction.user.id, luckCost, "remove", 1, true);
                    }
                    await startGame(client, interaction, initialMsg, perSpinBet, spins, false, {
                        useUpfrontBudget: true,
                        upfrontBudget: perSpinBet * spins,
                        boughtLuckChance: luckChance,
                        luckCost: luckCost,
                        delayMS: spinSpeed
                    });
                } finally {
                    activeSbUsers.delete(interaction.user.id);
                    collector.resetTimer({ idle: 30000 });
                }
                return;
            }

            if (interaction.customId.startsWith("sb_single_")) {
                activeSbUsers.add(interaction.user.id);
                await interaction.deferUpdate().catch(() => { });
                collector.resetTimer({ idle: 86400000 });
                try {
                    await startGame(client, interaction, initialMsg, betInput, 1, true);
                } finally {
                    activeSbUsers.delete(interaction.user.id);
                    collector.resetTimer({ idle: 30000 });
                }
            }
        });

        collector.on('end', () => {
            stripControls(initialMsg).catch(() => { });
        });
    }
};

async function startGame(client, interaction, gameMessage, bet, spins, showControls = false, options = {}) {
    const userId = interaction.user.id;
    const useUpfrontBudget = !!options.useUpfrontBudget;
    const upfrontBudget = Number.isFinite(options.upfrontBudget) ? Math.floor(options.upfrontBudget) : 0;
    const isMultiMode = spins > 1 || useUpfrontBudget;
    const sbEmoji = client.emojiGöster(global.emojiler?.SweetBonanza);
    const sbEmojiStr = sbEmoji ? `<:${sbEmoji.name}:${sbEmoji.id}>` : '🎰';
    const paraEmoji = client.emojiGöster(global.emojiler?.Görev?.Para);
    const paraEmojiStr = paraEmoji ? (paraEmoji.animated ? `<a:${paraEmoji.name}:${paraEmoji.id}>` : `<:${paraEmoji.name}:${paraEmoji.id}>`) : '💰';

    const syms = [
        { name: "Heart", weight: 5, multiplier: 1.8, sx: 0, sy: 0 },
        { name: "Magenta", weight: 10, multiplier: 1.4, sx: 1, sy: 0 },
        { name: "Green", weight: 15, multiplier: 1.1, sx: 2, sy: 0 },
        { name: "Blue", weight: 20, multiplier: 0.9, sx: 3, sy: 0 },
        { name: "Apple", weight: 25, multiplier: 0.75, sx: 4, sy: 0 },
        { name: "Orange", weight: 30, multiplier: 0.55, sx: 0, sy: 1 },
        { name: "Plum", weight: 35, multiplier: 0.45, sx: 1, sy: 1 },
        { name: "Grapes", weight: 40, multiplier: 0.35, sx: 2, sy: 1 },
        { name: "Banana", weight: 45, multiplier: 0.30, sx: 3, sy: 1 },
        { name: "Scatter", weight: 0.6, multiplier: 1.0, sx: 4, sy: 1 }
    ];

    const totalWeight = syms.reduce((acc, curr) => acc + curr.weight, 0);

    const bgImg = await loadImage(path.join(__dirname, "../../Assets/img/sb_bg.png")).catch(() => null);
    const sheetImg = await loadImage(path.join(__dirname, "../../Assets/img/sb_symbols.png")).catch(() => null);

    if (!bgImg || !sheetImg) {
        await editCard(gameMessage, { title: `${sbEmojiStr} Sweet Bonanza`, color: 0xFF0000, body: "❌ Oyun dosyaları yüklenemedi! `sb_bg.png` ve `sb_symbols.png` Assets/img/ klasörüne eklenmelidir." });
        return;
    }

    let freeSpins = 0;
    let currentSpin = 0;
    let totalWin = 0;
    let paidSpinCount = 0;
    let upfrontDeducted = false;
    const serverName = global.ayarlar?.serverName || 'Coin';

    while (currentSpin < spins || freeSpins > 0) {
        currentSpin++;
        const isFreeSpinRound = freeSpins > 0;
        if (isFreeSpinRound) {
            freeSpins--;
        } else {
            // Premium bedava spin kontrolü
            const bpUserDoc = await BPUser.findOne({ userID: userId, isPremium: true }).catch(() => null);
            if (bpUserDoc && (bpUserDoc.premiumFreespins || 0) > 0) {
                await BPUser.findOneAndUpdate({ userID: userId }, { $inc: { premiumFreespins: -1 } });
                // Bu spin bedava — para çekme
            } else {
                const currentBalance = await client.Economy.viewBalance(userId, 1);
                const costNow = useUpfrontBudget ? (upfrontDeducted ? 0 : upfrontBudget) : bet;
                if (currentBalance < costNow) {
                    await editCard(gameMessage, {
                        title: `${sbEmojiStr} Sweet Bonanza`, color: 0xFF6B6B,
                        body: `Spin durduruldu: Yetersiz bakiye!\nMevcut bakiye: \`${currentBalance.toLocaleString()}\` ${serverName}`,
                        controls: buildSweetControls(userId, client)
                    });
                    return;
                }
                if (costNow > 0) {
                    await client.Economy.updateBalance(userId, costNow, "remove", 1, true);
                }
                if (useUpfrontBudget) {
                    upfrontDeducted = true;
                    paidSpinCount = spins;
                } else {
                    paidSpinCount++;
                }
            }
        }
        let grid = [];
        const isLucky = await cmdLuck.findById(userId).catch(() => null);
        const boughtLuckChance = options.boughtLuckChance || 0;
        const applyLuck = isLucky || (boughtLuckChance > 0 && Math.random() < boughtLuckChance);

        if (applyLuck) {
            let guaranteedHearts = Math.floor(Math.random() * 3) + 10;
            for (let i = 0; i < guaranteedHearts; i++) grid.push(syms[0]);
            let addScatters = (freeSpins === 0 && Math.random() < 0.25) ? 4 : Math.floor(Math.random() * 2);
            for (let i = 0; i < addScatters; i++) grid.push(syms[9]);
            let remaining = 30 - guaranteedHearts - addScatters;
            for (let i = 0; i < remaining; i++) {
                let r = Math.random() * totalWeight;
                let accum = 0;
                for (const sym of syms) {
                    accum += sym.weight;
                    if (r <= accum) {
                        grid.push(sym.name === "Scatter" ? syms[1] : sym);
                        break;
                    }
                }
            }
            for (let i = grid.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [grid[i], grid[j]] = [grid[j], grid[i]];
            }
        } else {
            for (let i = 0; i < 30; i++) {
                let r = Math.random() * totalWeight;
                let accum = 0;
                for (const sym of syms) {
                    accum += sym.weight;
                    if (r <= accum) { grid.push(sym); break; }
                }
            }
        }

        grid = spoilNearWinClusters(grid, syms, totalWeight, SPOIL_CHANCE);

        // ---- Cascade (tumble) loop ----
        const initialSpinGrid = [...grid]; // save for GIF spin scroll frames
        let spinWin = 0;
        let winners = [];
        let freeSpinTriggered = false;
        const cascadeStates = []; // [{grid, winningNames}] per cascade for GIF
        let cascadeGrid = [...grid];
        let firstCascade = true;

        for (let cascadeDepth = 0; cascadeDepth < 10; cascadeDepth++) {
            const cCounts = {};
            cascadeGrid.forEach(s => s && (cCounts[s.name] = (cCounts[s.name] || 0) + 1));

            const cascadeWinNames = new Set();
            let cascadeWin = 0;

            for (const name in cCounts) {
                if (cCounts[name] >= 8) {
                    const sym = syms.find(x => x.name === name);
                    const baseHitScale = isMultiMode ? 0.26 : 0.20;
                    const stepHitScale = isMultiMode ? 0.035 : 0.03;
                    const hitScale = baseHitScale + ((cCounts[name] - 8) * stepHitScale);
                    cascadeWin += bet * sym.multiplier * Math.max(0.20, hitScale);
                    cascadeWinNames.add(name);
                    winners.push(`${name} x${cCounts[name]}`);
                }
            }

            // Scatter tetikler sadece ilk cascade'de
            if (firstCascade && (cCounts["Scatter"] || 0) >= 3) {
                if (isFreeSpinRound) {
                    freeSpins += 5;
                    winners.push(`SCATTER x${cCounts["Scatter"]} — +5 Bedava Spin Uzatma!`);
                } else {
                    freeSpins += 10;
                    cascadeWin += bet * (isMultiMode ? 0.62 : 0.45);
                    winners.push(`SCATTER x${cCounts["Scatter"]}`);
                }
                cascadeWinNames.add("Scatter");
                freeSpinTriggered = true;
            }

            if (cascadeWinNames.size === 0) break;

            // GIF için bu cascade state'i kaydet
            const COLS = 6, ROWS = 5;
            cascadeStates.push({ grid: [...cascadeGrid], winningNames: new Set(cascadeWinNames) });
            spinWin += cascadeWin;

            // Kazanan sembolleri kaldır, kolonları aşağı kaydır, tepeden yenileri ekle
            const nextGrid = cascadeGrid.map(s => (s && cascadeWinNames.has(s.name)) ? null : s);
            for (let col = 0; col < COLS; col++) {
                const remaining = [];
                for (let row = 0; row < ROWS; row++) {
                    const sym = nextGrid[row * COLS + col];
                    if (sym) remaining.push(sym);
                }
                while (remaining.length < ROWS) {
                    let r = Math.random() * totalWeight;
                    let acc = 0;
                    for (const s of syms) {
                        acc += s.weight;
                        if (r <= acc) { remaining.unshift(s); break; }
                    }
                }
                for (let row = 0; row < ROWS; row++) {
                    nextGrid[row * COLS + col] = remaining[row];
                }
            }
            cascadeGrid = spoilNearWinClusters(nextGrid, syms, totalWeight, SPOIL_CHANCE);
            firstCascade = false;
        }

        // grid'i final cascade sonucuna güncelle (GIF render için)
        grid = cascadeGrid;

        const betFactor = Math.max(0, Math.min(0.04, (bet / 5000) * 0.04));
        const targetWinChance = (isMultiMode ? 0.29 : 0.275) + betFactor;
        if (spinWin <= 0 && Math.random() < targetWinChance) {
            const consolationRate = isMultiMode ? (0.22 + (Math.random() * 0.48)) : (0.16 + (Math.random() * 0.34));
            spinWin = bet * consolationRate;
            winners.push(`BONUS x${consolationRate.toFixed(2)}`);
        }

        const multiplierIcons = [];
        let totalMultiplier = 0;
        let multiplierActivated = false;
        const baseMultiplierChance = isFreeSpinRound ? 0.32 : (isMultiMode ? 0.16 : 0.10);

        const rollRandomMultiplier = () => {
            const r = Math.random();
            if (r < 0.40) return 2;
            if (r < 0.65) return 3;
            if (r < 0.83) return 5;
            if (r < 0.91) return 10;
            if (r < 0.95) return 15;
            if (r < 0.975) return 20;
            if (r < 0.990) return 50;
            if (r < 0.997) return 100;
            return 1000;
        };

        if (spinWin > 0 && Math.random() < baseMultiplierChance) {
            const iconCount = freeSpins > 0
                ? (Math.random() < 0.70 ? 1 : (Math.random() < 0.93 ? 2 : 3))
                : (Math.random() < 0.86 ? 1 : 2);
            for (let i = 0; i < iconCount; i++) {
                const mult = rollRandomMultiplier();
                multiplierIcons.push(mult);
                totalMultiplier += mult;
            }
            const multiplierExplodeChance = freeSpins > 0 ? 0.76 : 0.68;
            multiplierActivated = Math.random() < multiplierExplodeChance;
            if (multiplierActivated) {
                spinWin *= totalMultiplier;
                winners.push(`ÇARPAN PATLADI x${totalMultiplier.toFixed(2)}`);
            } else {
                winners.push(`ÇARPAN GELDİ AMA PATLAMADI x${totalMultiplier.toFixed(2)}`);
            }
        }

        const baseCap = bet * (freeSpins > 0 ? (isMultiMode ? 5 : 4) : (isMultiMode ? 1.6 : 1.2));
        const capWithMultiplier = (multiplierIcons.length > 0 && multiplierActivated) ? baseCap * Math.max(1, totalMultiplier * 0.80) : baseCap;
        const maxWinCap = Math.floor(Math.min(bet * 500, capWithMultiplier));
        spinWin = Math.min(spinWin, maxWinCap);

        if (options.boughtLuckChance === 1.0) {
            const rand = Math.random();
            const perSpinLuckAmortization = 50000000 / spins;
            if (rand < 0.20) {
                spinWin = 0;
                winners = [];
            } else if (rand < 0.85) {
                spinWin = bet + perSpinLuckAmortization + (Math.random() * 3000) - 1000;
                winners.push(`MEGA ŞANS KAZANCI`);
                multiplierActivated = true;
            } else {
                spinWin = bet + perSpinLuckAmortization + 100000 + (Math.random() * 100000);
                winners.push(`MEGA JACKPOT!`);
                multiplierActivated = true;
                totalMultiplier = spinWin / bet;
            }
        }

        if (spinWin > 0 && spinWin < 1) spinWin = 1;
        spinWin = Math.floor(spinWin);

        // --- GIF Render ---
        const canvasW = 700;
        const canvasH = 560;

        const cols = 6;
        const rows = 5;
        const infoBarH = 100;
        const outerPadX = 50;
        const outerPadY = 50;
        const gridGap = 8;

        const gridAreaW = canvasW - (outerPadX * 2);
        const gridAreaH = (canvasH - infoBarH) - (outerPadY * 2);
        const boxW = Math.floor((gridAreaW - ((cols - 1) * gridGap)) / cols);
        const boxH = Math.floor((gridAreaH - ((rows - 1) * gridGap)) / rows);
        const boardW = (boxW * cols) + ((cols - 1) * gridGap);
        const boardH = (boxH * rows) + ((rows - 1) * gridGap);
        const startX = Math.floor((canvasW - boardW) / 2);
        const startY = Math.floor(((canvasH - infoBarH) - boardH) / 2);

        // Sprite trim cache (shared across all frames)
        const sW = sheetImg.width / 5;
        const sH = sheetImg.height / 2;
        const spriteTrimCache = new Map();

        const getTrimmedSpriteBounds = (sxIndex, syIndex) => {
            const key = `${sxIndex}_${syIndex}`;
            if (spriteTrimCache.has(key)) return spriteTrimCache.get(key);

            const srcX = Math.floor(sxIndex * sW);
            const srcY = Math.floor(syIndex * sH);
            const srcW = Math.floor(sW);
            const srcH = Math.floor(sH);

            const tmp = createCanvas(srcW, srcH);
            const tctx = tmp.getContext('2d');
            tctx.drawImage(sheetImg, srcX, srcY, srcW, srcH, 0, 0, srcW, srcH);

            const data = tctx.getImageData(0, 0, srcW, srcH).data;
            const alphaMask = new Uint8Array(srcW * srcH);
            const visited = new Uint8Array(srcW * srcH);
            const alphaThreshold = 8;
            for (let y = 0; y < srcH; y++) {
                for (let x = 0; x < srcW; x++) {
                    const i = (y * srcW + x);
                    alphaMask[i] = data[(i * 4) + 3] > alphaThreshold ? 1 : 0;
                }
            }

            let best = null;
            const components = [];
            const queue = [];
            const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
            for (let y = 0; y < srcH; y++) {
                for (let x = 0; x < srcW; x++) {
                    const start = (y * srcW + x);
                    if (!alphaMask[start] || visited[start]) continue;
                    let qHead = 0;
                    queue.length = 0;
                    queue.push([x, y]);
                    visited[start] = 1;
                    let area = 0, minX = x, minY = y, maxX = x, maxY = y;
                    while (qHead < queue.length) {
                        const [cx, cy] = queue[qHead++];
                        area++;
                        if (cx < minX) minX = cx; if (cy < minY) minY = cy;
                        if (cx > maxX) maxX = cx; if (cy > maxY) maxY = cy;
                        for (const [dx, dy] of dirs) {
                            const nx = cx + dx, ny = cy + dy;
                            if (nx < 0 || ny < 0 || nx >= srcW || ny >= srcH) continue;
                            const ni = (ny * srcW + nx);
                            if (!alphaMask[ni] || visited[ni]) continue;
                            visited[ni] = 1;
                            queue.push([nx, ny]);
                        }
                    }
                    const comp = { area, minX, minY, maxX, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
                    components.push(comp);
                    if (!best || area > best.area) best = comp;
                }
            }

            let bounds;
            if (best) {
                const nearbyX = Math.max(16, Math.floor(srcW * 0.24));
                const nearbyY = Math.max(24, Math.floor(srcH * 0.22));
                const minArea = Math.max(24, Math.floor(best.area * 0.05));
                const kept = components.filter(c =>
                    c.area >= minArea &&
                    Math.abs(c.cx - best.cx) <= nearbyX &&
                    Math.abs(c.cy - best.cy) <= nearbyY
                );
                let mnX = best.minX, mnY = best.minY, mxX = best.maxX, mxY = best.maxY;
                for (const c of kept) {
                    if (c.minX < mnX) mnX = c.minX; if (c.minY < mnY) mnY = c.minY;
                    if (c.maxX > mxX) mxX = c.maxX; if (c.maxY > mxY) mxY = c.maxY;
                }
                const pad = 4;
                mnX = Math.max(0, mnX - pad); mnY = Math.max(0, mnY - pad);
                mxX = Math.min(srcW - 1, mxX + pad); mxY = Math.min(srcH - 1, mxY + pad);
                bounds = { x: srcX + mnX, y: srcY + mnY, w: (mxX - mnX + 1), h: (mxY - mnY + 1) };
            } else {
                bounds = { x: srcX, y: srcY, w: srcW, h: srcH };
            }
            spriteTrimCache.set(key, bounds);
            return bounds;
        };

        // Final grid'deki kazanan semboller (cascade sonrası genelde boş olur)
        const finalCounts = {};
        grid.forEach(s => s && (finalCounts[s.name] = (finalCounts[s.name] || 0) + 1));
        const winningSymbolNames = new Set();
        Object.keys(finalCounts).forEach(name => {
            if (finalCounts[name] >= 8) winningSymbolNames.add(name);
        });
        if ((finalCounts["Scatter"] || 0) >= 3) winningSymbolNames.add("Scatter");

        const luckCost = options.luckCost || 0;
        const totalBetSpent = (useUpfrontBudget ? upfrontBudget : (paidSpinCount * bet)) + luckCost;
        const projectedTotalWin = totalWin + (spinWin > 0 ? spinWin : 0);
        const projectedNet = projectedTotalWin - totalBetSpent;
        const netPrefix = projectedNet >= 0 ? "+" : "-";

        // Multiplier spots (consistent across frames)
        const multSpots = [];
        if (multiplierIcons.length > 0) {
            const activeRows = 5, activeCols = 6;
            const usedSpots = new Set();
            for (const mult of multiplierIcons) {
                let guard = 0, spot = { px: startX + boardW / 2, py: startY + boardH / 2 };
                while (guard < 40) {
                    const r = Math.floor(Math.random() * activeRows);
                    const c = Math.floor(Math.random() * activeCols);
                    const key = `${r}_${c}`;
                    if (!usedSpots.has(key)) {
                        usedSpots.add(key);
                        spot = { px: startX + (c * (boxW + gridGap)) + (boxW / 2), py: startY + (r * (boxH + gridGap)) + (boxH / 2) };
                        break;
                    }
                    guard++;
                }
                multSpots.push({ ...spot, mult });
            }
        }

        // ---- Helper: draw a full frame onto a canvas context ----
        const drawFrame = (ctx, frameOpts = {}) => {
            const {
                spinProgress = 1.0,
                winGlowOn = true,
                scatterFlash = false,
                multScale = 1.0,
                showMultPanel = true,
                overrideGrid = null,
                overrideWinningNames = null,
            } = frameOpts;

            const displayGrid = overrideGrid || grid;
            const displayWinNames = overrideWinningNames || winningSymbolNames;

            ctx.drawImage(bgImg, 0, 0, canvasW, canvasH);

            const drawRoundedRect = (x, y, w, h, r) => {
                const radius = Math.min(r, w / 2, h / 2);
                ctx.beginPath();
                ctx.moveTo(x + radius, y);
                ctx.lineTo(x + w - radius, y);
                ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
                ctx.lineTo(x + w, y + h - radius);
                ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
                ctx.lineTo(x + radius, y + h);
                ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
                ctx.lineTo(x, y + radius);
                ctx.quadraticCurveTo(x, y, x + radius, y);
                ctx.closePath();
            };

            // Board frame
            ctx.save();
            const framePad = 12;
            const frameX = startX - framePad, frameY = startY - framePad;
            const frameW = boardW + (framePad * 2), frameH = boardH + (framePad * 2);
            const frameGrad = ctx.createLinearGradient(frameX, frameY, frameX, frameY + frameH);
            frameGrad.addColorStop(0, "rgba(255, 250, 255, 0.82)");
            frameGrad.addColorStop(1, "rgba(255, 210, 245, 0.52)");
            ctx.fillStyle = frameGrad;
            ctx.strokeStyle = "rgba(255, 245, 190, 0.95)";
            ctx.lineWidth = 4;
            drawRoundedRect(frameX, frameY, frameW, frameH, 18);
            ctx.fill();
            ctx.stroke();
            ctx.restore();

            // Clip to board area for scroll
            ctx.save();
            ctx.beginPath();
            ctx.rect(startX, startY, boardW, boardH);
            ctx.clip();

            for (let idx = 0; idx < 30; idx++) {
                const sym = displayGrid[idx];
                if (!sym) continue;
                const row = Math.floor(idx / cols);
                const col = idx % cols;
                const x = startX + (col * (boxW + gridGap));

                // Spin scroll: symbols slide in from top
                const slideOffset = spinProgress < 1.0 ? Math.floor((1.0 - spinProgress) * (boardH + boxH)) : 0;
                const y = startY + (row * (boxH + gridGap)) - slideOffset;

                if (y + boxH < startY) continue;

                const isWinningCell = displayWinNames.has(sym.name);
                const isScatterCell = sym.name === "Scatter";

                ctx.fillStyle = "rgba(8, 10, 25, 0.72)";
                ctx.strokeStyle = "rgba(255, 178, 232, 0.55)";
                ctx.lineWidth = 1.5;
                drawRoundedRect(x, y, boxW, boxH, 10);
                ctx.fill();
                ctx.stroke();

                const shouldGlow = (isWinningCell && winGlowOn) || (isScatterCell && scatterFlash);
                if (shouldGlow) {
                    ctx.save();
                    const glowColor = isScatterCell && scatterFlash
                        ? "rgba(180, 255, 120, 0.98)"
                        : "rgba(255, 236, 110, 0.98)";
                    ctx.shadowBlur = 34;
                    ctx.shadowColor = glowColor;
                    ctx.strokeStyle = glowColor;
                    ctx.lineWidth = 3;
                    drawRoundedRect(x + 1, y + 1, boxW - 2, boxH - 2, 10);
                    ctx.stroke();
                    const cxC = x + (boxW / 2), cyC = y + (boxH / 2);
                    const glow = ctx.createRadialGradient(cxC, cyC, 6, cxC, cyC, Math.max(boxW, boxH) * 0.75);
                    if (isScatterCell && scatterFlash) {
                        glow.addColorStop(0, "rgba(180, 255, 120, 0.50)");
                        glow.addColorStop(0.5, "rgba(140, 220, 80, 0.28)");
                        glow.addColorStop(1, "rgba(100, 200, 60, 0)");
                    } else {
                        glow.addColorStop(0, "rgba(255, 246, 190, 0.40)");
                        glow.addColorStop(0.45, "rgba(255, 225, 125, 0.22)");
                        glow.addColorStop(1, "rgba(255, 210, 120, 0)");
                    }
                    ctx.fillStyle = glow;
                    drawRoundedRect(x + 2, y + 2, boxW - 4, boxH - 4, 10);
                    ctx.fill();
                    ctx.restore();
                }

                const crop = getTrimmedSpriteBounds(sym.sx, sym.sy);
                const innerPad = 20;
                const targetSize = Math.max(10, Math.min(boxW, boxH) - (innerPad * 2));
                const scale = targetSize / Math.max(crop.w, crop.h);
                const drawW = crop.w * scale, drawH = crop.h * scale;
                const symX = x + Math.max(innerPad, (boxW - drawW) / 2);
                const symY = y + Math.max(innerPad, (boxH - drawH) / 2);
                ctx.drawImage(sheetImg, crop.x, crop.y, crop.w, crop.h, symX, symY, drawW, drawH);
            }

            ctx.restore(); // unclip

            // Multiplier icons
            if (multSpots.length > 0 && multScale > 0) {
                for (const { px, py, mult } of multSpots) {
                    const radius = 44 * multScale;
                    const burstR = 95 * multScale;
                    const burst = ctx.createRadialGradient(px, py, 6 * multScale, px, py, burstR);
                    burst.addColorStop(0, "rgba(255, 255, 210, 0.98)");
                    burst.addColorStop(0.35, "rgba(255, 232, 130, 0.72)");
                    burst.addColorStop(0.7, "rgba(255, 196, 70, 0.26)");
                    burst.addColorStop(1, "rgba(255, 170, 60, 0)");
                    ctx.fillStyle = burst;
                    ctx.beginPath();
                    ctx.arc(px, py, burstR, 0, Math.PI * 2);
                    ctx.fill();

                    ctx.save();
                    ctx.shadowBlur = 26;
                    ctx.shadowColor = "rgba(255, 209, 70, 0.9)";
                    ctx.fillStyle = "rgba(255, 200, 36, 0.98)";
                    ctx.strokeStyle = "rgba(145, 72, 0, 0.95)";
                    ctx.lineWidth = 5;
                    ctx.beginPath();
                    ctx.arc(px, py, radius, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                    ctx.restore();

                    const mText = `x${mult.toFixed(2).replace(/\.00$/, "")}`;
                    ctx.save();
                    ctx.translate(px, py + 1);
                    ctx.scale(multScale, multScale);
                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    ctx.lineWidth = 7;
                    ctx.strokeStyle = "rgba(20, 14, 6, 0.98)";
                    ctx.fillStyle = "#fffef8";
                    ctx.font = "bold 44px Arial";
                    ctx.strokeText(mText, 0, 0);
                    ctx.fillText(mText, 0, 0);
                    ctx.restore();
                }
                ctx.textAlign = "start";
                ctx.textBaseline = "alphabetic";

                if (spinWin > 0 && multiplierActivated && showMultPanel) {
                    const panelW = 520, panelH = 170;
                    const panelX = (canvasW - panelW) / 2;
                    const panelY = (canvasH - infoBarH - panelH) / 2 + 30;
                    ctx.save();
                    ctx.fillStyle = "rgba(30, 18, 56, 0.38)";
                    ctx.fillRect(0, 0, canvasW, canvasH - infoBarH);
                    const panelGrad = ctx.createLinearGradient(panelX, panelY, panelX, panelY + panelH);
                    panelGrad.addColorStop(0, "rgba(255, 120, 235, 0.98)");
                    panelGrad.addColorStop(1, "rgba(217, 75, 185, 0.98)");
                    ctx.fillStyle = panelGrad;
                    ctx.strokeStyle = "rgba(255, 245, 255, 0.95)";
                    ctx.lineWidth = 5;
                    drawRoundedRect(panelX, panelY, panelW, panelH, 26);
                    ctx.fill();
                    ctx.stroke();
                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    ctx.lineWidth = 8;
                    ctx.strokeStyle = "rgba(44, 20, 70, 0.95)";
                    ctx.fillStyle = "#fff7ff";
                    ctx.font = "bold 74px Arial";
                    ctx.strokeText("NICE!", panelX + panelW / 2, panelY - 38);
                    ctx.fillText("NICE!", panelX + panelW / 2, panelY - 38);
                    ctx.lineWidth = 6;
                    ctx.strokeStyle = "rgba(98, 34, 86, 0.95)";
                    ctx.fillStyle = "#fff0fd";
                    ctx.font = "bold 66px Arial";
                    ctx.strokeText(`${Math.floor(spinWin).toLocaleString()}`, panelX + panelW / 2, panelY + panelH / 2 + 6);
                    ctx.fillText(`${Math.floor(spinWin).toLocaleString()}`, panelX + panelW / 2, panelY + panelH / 2 + 6);
                    ctx.font = "bold 34px Arial";
                    ctx.fillStyle = "#fffbe8";
                    ctx.strokeStyle = "rgba(52, 38, 0, 0.95)";
                    ctx.lineWidth = 5;
                    ctx.strokeText(`x${totalMultiplier.toFixed(2)}`, panelX + panelW - 86, panelY + 26);
                    ctx.fillText(`x${totalMultiplier.toFixed(2)}`, panelX + panelW - 86, panelY + 26);
                    ctx.restore();
                }
            }

            // Info bar
            ctx.fillStyle = "rgba(0,0,0,0.9)";
            ctx.fillRect(0, canvasH - infoBarH, canvasW, infoBarH);
            const rightCol = Math.floor(canvasW * 0.58);
            ctx.fillStyle = "#fff";
            ctx.font = "bold 22px Arial";
            ctx.fillText(`Bahis: ${bet} | Spin: ${currentSpin}/${spins + (freeSpins > 0 ? freeSpins + 10 : 0)}`, 24, canvasH - 58);
            ctx.font = "bold 18px Arial";
            ctx.fillStyle = projectedNet >= 0 ? "#8DFF9A" : "#FF8F8F";
            ctx.fillText(`Net: ${netPrefix}${Math.abs(Math.floor(projectedNet)).toLocaleString()} $`, 24, canvasH - 26);
            ctx.fillStyle = spinWin > 0 ? "#FFD700" : "#fff";
            ctx.font = "bold 22px Arial";
            ctx.fillText(`Spin: ${Math.floor(spinWin).toLocaleString()}`, rightCol, canvasH - 58);
            ctx.font = "bold 18px Arial";
            ctx.fillStyle = "#FFE89A";
            ctx.fillText(`Toplam: ${Math.floor(projectedTotalWin).toLocaleString()}`, rightCol, canvasH - 26);
        };

        // ---- GIF Assembly ----
        const encoder = new GIFEncoder(canvasW, canvasH);
        const gifStream = encoder.createReadStream();
        const gifChunks = [];
        gifStream.on('data', chunk => gifChunks.push(chunk));
        const gifDone = new Promise(resolve => gifStream.on('end', resolve));

        encoder.start();
        encoder.setRepeat(-1);   // play once, no loop
        encoder.setQuality(10);  // good quality

        const frameCanvas = createCanvas(canvasW, canvasH);
        const fctx = frameCanvas.getContext('2d');

        // Phase 1: Spin scroll (4 frames) — ilk grid göster
        const spinFrames = [0.40, 0.75, 1.0];
        for (const prog of spinFrames) {
            encoder.setDelay(prog === 1.0 ? 100 : 70);
            drawFrame(fctx, { spinProgress: prog, winGlowOn: false, multScale: 0, showMultPanel: false, overrideGrid: initialSpinGrid, overrideWinningNames: new Set() });
            encoder.addFrame(fctx);
        }

        // Phase 2: Cascade frames
        for (let ci = 0; ci < cascadeStates.length; ci++) {
            const cs = cascadeStates[ci];
            const settledGrid = ci + 1 < cascadeStates.length ? cascadeStates[ci + 1].grid : grid;
            // Kazanan hücreler parlıyor
            encoder.setDelay(240);
            drawFrame(fctx, { spinProgress: 1.0, winGlowOn: true, scatterFlash: freeSpinTriggered && cs.winningNames.has('Scatter'), multScale: 0, showMultPanel: false, overrideGrid: cs.grid, overrideWinningNames: cs.winningNames });
            encoder.addFrame(fctx);
            // Blink off
            encoder.setDelay(60);
            drawFrame(fctx, { spinProgress: 1.0, winGlowOn: false, multScale: 0, showMultPanel: false, overrideGrid: cs.grid, overrideWinningNames: new Set() });
            encoder.addFrame(fctx);
            // Yeni grid yerleşti
            encoder.setDelay(140);
            drawFrame(fctx, { spinProgress: 1.0, winGlowOn: false, multScale: 0, showMultPanel: false, overrideGrid: settledGrid, overrideWinningNames: new Set() });
            encoder.addFrame(fctx);
        }

        // Phase 3: Multiplier pop-in (2 frames) — sadece multiplier varsa
        if (multSpots.length > 0) {
            for (const scale of [0.6, 1.0]) {
                encoder.setDelay(scale === 1.0 ? 180 : 80);
                drawFrame(fctx, { spinProgress: 1.0, winGlowOn: false, multScale: scale, showMultPanel: scale === 1.0 });
                encoder.addFrame(fctx);
            }
        }

        // Phase 4: Free spin flash (2 frames) — scatter tetiklendiyse
        if (freeSpinTriggered) {
            const scatterWinNames = cascadeStates.length > 0 ? cascadeStates[0].winningNames : winningSymbolNames;
            for (let i = 0; i < 2; i++) {
                encoder.setDelay(200);
                drawFrame(fctx, { spinProgress: 1.0, winGlowOn: i % 2 === 0, scatterFlash: i % 2 === 0, multScale: multSpots.length > 0 ? 1.0 : 0, showMultPanel: false, overrideWinningNames: scatterWinNames });
                encoder.addFrame(fctx);
            }
        }

        // Final static frame (2s, no loop)
        encoder.setDelay(2000);
        drawFrame(fctx, { spinProgress: 1.0, winGlowOn: false, multScale: multSpots.length > 0 ? 1.0 : 0, showMultPanel: multiplierActivated });
        encoder.addFrame(fctx);

        encoder.finish();
        await gifDone;

        const gifBuffer = Buffer.concat(gifChunks);
        const attachmentName = `sb_${Date.now()}.gif`;
        const attachment = new AttachmentBuilder(gifBuffer, { name: attachmentName });

        // Build result text
        const descLines = [];
        if (spinWin > 0) {
            descLines.push(`${paraEmojiStr} **Bu Spin Kazancı:** \`${Math.floor(spinWin).toLocaleString()}\` $`);
            descLines.push(`\`\`\`${winners.join(', ')}\`\`\``);
            if (multiplierIcons.length > 0) {
                descLines.push(`💣 **Çarpan ${multiplierActivated ? 'PATLADI 🎉' : 'Patlamadı'}:** x${totalMultiplier.toFixed(2)}`);
            }
        } else {
            descLines.push(`Bu spin kazanç vermedi.`);
            if (multiplierIcons.length > 0) {
                descLines.push(`💣 **Çarpan Patlamadı:** x${totalMultiplier.toFixed(2)}`);
            }
        }
        if (freeSpinTriggered) {
            descLines.push(`\n${appEmoji("KonfetiGif") || "🎉"} **3+ Scatter geldi — 10 Bedava Spin başladı!**`);
        }
        if (freeSpins > 0) {
            descLines.push(`🆓 Kalan Bedava Spin: **${freeSpins}**`);
        }

        const resultCard = {
            title: `${sbEmojiStr} Sweet Bonanza`,
            body: descLines,
            color: spinWin > 0 ? 0xFFD700 : 0x9B59B6,
            footer: `Spin ${currentSpin}/${spins} | Net: ${netPrefix}${Math.abs(Math.floor(projectedNet)).toLocaleString()} $`
        };

        const isLastSpin = (currentSpin >= spins && freeSpins === 0);
        const showControlsNow = showControls || isLastSpin;

        if (spinWin > 0) {
            totalWin += spinWin;
            await client.Economy.updateBalance(userId, spinWin, "add", 1, true);
        }

        await editCard(gameMessage, {
            ...resultCard,
            controls: showControlsNow ? buildSweetControls(userId, client) : []
        }, attachment);

        if (freeSpins > 0 || currentSpin < spins) {
            await new Promise(r => setTimeout(r, options.delayMS || 2500));
        }
    }
}
