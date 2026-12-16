const {
    Client,
    Message,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    MessageFlags,
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
    PermissionFlagsBits,
} = require("discord.js");

const emojiler = require('../../../../Global/Settings/_emojis.json');
const FeignAI = require('../../../../Global/Functions/FeignAI.js');

const ROLE_DEFS = {
    buyucu: {
        key: "buyucu",
        name: "Büyücü",
        team: "Kasaba",
        hasNightAction: true,
        canSelfTarget: true,
        description: "Geceleri bir oyuncuyu büyü ile koruyabilir.",
    },
    doktor: {
        key: "doktor",
        name: "Doktor",
        team: "Kasaba",
        hasNightAction: true,
        canSelfTarget: true,
        description: "Geceleri bir oyuncuyu ölümden korur.",
    },
    gozcu: {
        key: "gozcu",
        name: "Gözcü",
        team: "Kasaba",
        hasNightAction: true,
        canSelfTarget: false,
        description: "Bir oyuncuyu izler, o oyuncuya gidenleri öğrenir.",
    },
    dedektif: {
        key: "dedektif",
        name: "Dedektif",
        team: "Kasaba",
        hasNightAction: true,
        canSelfTarget: false,
        description: "Bir oyuncunun tarafını araştırır.",
    },
    vampir: {
        key: "vampir",
        name: "Vampir",
        team: "Vampir",
        hasNightAction: true,
        canSelfTarget: false,
        description: "Geceleri bir kişiyi avlar.",
    },
    seriKatil: {
        key: "seriKatil",
        name: "Seri Katil",
        team: "Tarafsız",
        hasNightAction: true,
        canSelfTarget: false,
        description: "Her gece bir kişiyi öldürmeye çalışır.",
    },
    bombaci: {
        key: "bombaci",
        name: "Bombacı",
        team: "Tarafsız",
        hasNightAction: true,
        canSelfTarget: false,
        description: "Geceleri bir hedefe bomba bırakır.",
    },
    deli: {
        key: "deli",
        name: "Deli",
        team: "Kasaba",
        hasNightAction: false,
        canSelfTarget: false,
        description: "Pasif roldür, gündüz kargaşasıyla oynar.",
    },
    soytari: {
        key: "soytari",
        name: "Soytarı",
        team: "Tarafsız",
        hasNightAction: false,
        canSelfTarget: false,
        description: "Gündüz idam edilirse tek başına kazanır.",
    },
    provokator: {
        key: "provokator",
        name: "Provokatör",
        team: "Tarafsız",
        hasNightAction: true,
        canSelfTarget: false,
        description: "Bir oyuncuyu hedef alır; ertesi gün üstüne ekstra baskı oluşur.",
    },
    koylu: {
        key: "koylu",
        name: "Köylü",
        team: "Kasaba",
        hasNightAction: false,
        canSelfTarget: false,
        description: "Özel gücü yoktur, gündüz doğru kişiyi bulmaya çalışır.",
    },
};

const ROLE_OPTIONS = [
    { label: "Büyücü", value: "buyucu", description: "Koruma büyüsü" },
    { label: "Doktor", value: "doktor", description: "Koruma" },
    { label: "Gözcü", value: "gozcu", description: "Ziyaretleri görür" },
    { label: "Dedektif", value: "dedektif", description: "Taraf araştırır" },
    { label: "Vampir", value: "vampir", description: "Gece avı" },
    { label: "Seri Katil", value: "seriKatil", description: "Bağımsız katil" },
    { label: "Bombacı", value: "bombaci", description: "Patlayıcı hedefi" },
    { label: "Deli", value: "deli", description: "Pasif rol" },
    { label: "Soytarı", value: "soytari", description: "İdam edilirse kazanır" },
    { label: "Provokatör", value: "provokator", description: "Ekstra oy baskısı" },
];

function shuffle(array) {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function escapeName(text) {
    return String(text || "Bilinmiyor").replace(/[*_~`>|]/g, "");
}

function emj(guild, key, fallback) {
    if (!guild) return fallback || '';
    const r = guild.emojiGöster(emojiler[key]);
    return (r && r !== '#EmojiBulunamadı') ? String(r) : (fallback || '');
}

function buildContainer(title, lines = [], rows = [], footer = null) {
    const container = new ContainerBuilder();
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(title));

    if (lines.length) {
        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join("\n")));
    }

    for (const row of rows) {
        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
        container.addActionRowComponents(row);
    }

    if (footer) {
        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(footer));
    }

    return container;
}

async function sendV2(target, title, lines = [], rows = [], footer = null) {
    if (!target?.send) return null;
    return target.send({
        components: [buildContainer(title, lines, rows, footer)],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] },
    }).catch(() => null);
}

async function editV2(message, title, lines = [], rows = [], footer = null) {
    if (!message) return null;
    return message.edit({
        components: [buildContainer(title, lines, rows, footer)],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] },
    }).catch(() => null);
}

function getAlivePlayers(game, excludeIds = []) {
    return game.players.filter((player) => player.alive && !excludeIds.includes(player.id));
}

function getPlayer(game, id) {
    return game.players.find((player) => player.id === id);
}

function playerLabel(player) {
    return `${escapeName(player.member.displayName)} (${player.member.user.username})`;
}

function getPlayerOptions(game, excludeIds = [], includeSelf = false, actorId = null) {
    return getAlivePlayers(game, excludeIds).filter((p) => includeSelf || p.id !== actorId).slice(0, 25).map((player) => ({
        label: escapeName(player.member.displayName).slice(0, 100),
        value: player.id,
        description: "Aktif oyuncu",
    }));
}

async function askSelection(user, payload) {
    const rows = [];

    if (payload.options && payload.options.length) {
        rows.push(
            new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId(payload.customId)
                    .setPlaceholder(payload.placeholder || "Bir seçim yap")
                    .setMinValues(payload.minValues || 1)
                    .setMaxValues(payload.maxValues || 1)
                    .addOptions(payload.options.slice(0, 25))
            )
        );
    }

    if (payload.allowSkip) {
        rows.push(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`${payload.customId}_skip`)
                    .setLabel(payload.skipLabel || "Bu tur pas geç")
                    .setStyle(ButtonStyle.Secondary)
            )
        );
    }

    if (payload.allowCancel) {
        rows.push(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`${payload.customId}_cancel`)
                    .setLabel("İptal")
                    .setStyle(ButtonStyle.Danger)
            )
        );
    }

    const dmMessage = await sendV2(user, payload.title, payload.lines, rows, payload.footer);
    if (!dmMessage) return { status: "dm_closed" };

    const interaction = await dmMessage.awaitMessageComponent({
        filter: (i) => i.user.id === user.id && [payload.customId, `${payload.customId}_skip`, `${payload.customId}_cancel`].includes(i.customId),
        time: payload.timeout || 180000,
    }).catch(() => null);

    if (!interaction) {
        await editV2(dmMessage, payload.title, [...payload.lines, "", "-# Süre dolduğu için seçim pas geçildi."], [], payload.footer);
        return { status: "timeout" };
    }

    if (interaction.customId.endsWith("_cancel")) {
        await interaction.update({
            components: [buildContainer(payload.title, [...payload.lines, "", `${emj(payload.guild, 'Iptal', '❌')} Kurulum iptal edildi.`], [], payload.footer)],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] },
        }).catch(() => {});
        return { status: "cancel" };
    }

    if (interaction.customId.endsWith("_skip")) {
        await interaction.update({
            components: [buildContainer(payload.title, [...payload.lines, "", "⏭️ Pas geçildi."], [], payload.footer)],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] },
        }).catch(() => {});
        return { status: "skip" };
    }

    const values = interaction.values || [];
    await interaction.update({
        components: [buildContainer(payload.title, [...payload.lines, "", `${emj(payload.guild, 'Onay', '✅')} Seçim kaydedildi: ${values.map((v) => payload.options.find((o) => o.value === v)?.label || v).join(", ")}`], [], payload.footer)],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] },
    }).catch(() => {});

    return { status: "ok", values };
}

async function notifyAll(game, title, lines) {
    await Promise.allSettled(game.players.map((player) => sendV2(player.member.user, title, lines)));
}

async function muteAlivePlayers(game, muted, reason = "VK oyunu") {
    await Promise.allSettled(
        game.players.map(async (player) => {
            if (!player.member.voice?.channelId || player.member.voice.channelId !== game.channelId) return;
            if (!player.member.manageable) return;
            if (!player.alive && !muted) return player.member.voice.setMute(true, `${reason} / ölü`).catch(() => {});
            return player.member.voice.setMute(Boolean(muted), reason).catch(() => {});
        })
    );
}

async function setExclusiveSpeaker(game, speakerId = null) {
    await Promise.allSettled(
        game.players.map(async (player) => {
            if (!player.member.voice?.channelId || player.member.voice.channelId !== game.channelId) return;
            if (!player.member.manageable) return;
            if (!player.alive) return player.member.voice.setMute(true, "VK oyunu / ölü").catch(() => {});

            const shouldMute = speakerId ? player.id !== speakerId && player.id !== game.hostId : false;
            return player.member.voice.setMute(shouldMute, speakerId ? "VK oyunu / söz hakkı" : "VK oyunu / gündüz açık").catch(() => {});
        })
    );
}

async function unmuteEveryone(game, reason = "VK oyunu kapandı") {
    await Promise.allSettled(
        game.players.map(async (player) => {
            if (!player.member.voice?.channelId || player.member.voice.channelId !== game.channelId) return;
            if (!player.member.manageable) return;
            return player.member.voice.setMute(false, reason).catch(() => {});
        })
    );
}

function assignRoles(game, selectedRoles) {
    const filled = [...selectedRoles];
    while (filled.length < game.players.length) filled.push("koylu");
    const shuffledRoles = shuffle(filled).slice(0, game.players.length);

    game.players.forEach((player, index) => {
        player.role = shuffledRoles[index] || "koylu";
        player.alive = true;
        player.history = [];
    });
}

async function sendRoleCards(game) {
    for (const player of game.players) {
        const role = ROLE_DEFS[player.role] || ROLE_DEFS.koylu;
        await sendV2(
            player.member.user,
            `## 🎭 Rolün: ${role.name}`,
            [
                `**Takım:** ${role.team}`,
                `**Bilgi:** ${role.description}`,
                "",
                "Tüm oyun akışı DM üzerinden ilerleyecek.",
                role.hasNightAction ? "Gece olduğunda sana seçim menüsü açılacak." : "Bu rolde gece aktif bir yeteneğin yok.",
            ],
            [],
            "-# Bu mesaj gizlidir, başka kimseyle paylaşma."
        );
    }
}

async function chooseRoles(game) {
    const maxRoles = Math.min(ROLE_OPTIONS.length, game.players.length);
    const rows = [
        new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId(`vk_roles_${game.id}`)
                .setPlaceholder("Rolleri seç (eksik slotlar → Köylü)")
                .setMinValues(1)
                .setMaxValues(maxRoles)
                .addOptions(ROLE_OPTIONS)
        ),
        new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`vk_cancel_${game.id}`).setLabel("Oyunu İptal Et").setStyle(ButtonStyle.Danger)
        ),
    ];

    await editV2(game.statusMessage, "## 🧩 Rol Seçimi", [
        `${game.host.toString()} — aşağıdan rolleri seç.`,
        `Oyuncu: **${game.players.length}** | Eksik slotlar Köylü olur.`,
    ], rows);

    const i = await game.statusMessage.awaitMessageComponent({
        filter: (i) => i.user.id === game.hostId,
        time: 300000,
    }).catch(() => null);

    if (!i || i.customId === `vk_cancel_${game.id}`) {
        if (i) await i.deferUpdate().catch(() => {});
        return null;
    }

    await i.deferUpdate().catch(() => {});
    return i.values || null;
}

async function electMuhtar(game) {
    const voteResults = await Promise.allSettled(
        getAlivePlayers(game).map(async (player) => {
            const result = await askSelection(player.member.user, {
                customId: `vk_muhtar_${game.id}_${player.id}`,
                title: "## 🗳️ Muhtar Oylaması",
                lines: [
                    "Aşağıdan bu tur için muhtar olmasını istediğin kişiyi seç.",
                    "Muhtar eşitlik bozabilir ve gündüz akışını toparlar.",
                ],
                options: getPlayerOptions(game),
                placeholder: "Muhtar adayını seç",
                allowSkip: true,
                skipLabel: "Oy vermeyeceğim",
                guild: game.guild,
                timeout: 180000,
            });

            return { voterId: player.id, result };
        })
    );

    const counts = new Map();
    for (const item of voteResults) {
        const vote = item.value?.result;
        if (!vote || vote.status !== "ok") continue;
        const targetId = vote.values[0];
        counts.set(targetId, (counts.get(targetId) || 0) + 1);
    }

    const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    let winnerId = sorted[0]?.[0];

    if (!winnerId) {
        winnerId = shuffle(getAlivePlayers(game).map((p) => p.id))[0];
    } else if (sorted.length > 1 && sorted[0][1] === sorted[1][1]) {
        winnerId = shuffle(sorted.filter((x) => x[1] === sorted[0][1]).map((x) => x[0]))[0];
    }

    game.muhtarId = winnerId;
    const muhtar = getPlayer(game, winnerId);

    await editV2(game.statusMessage, `## ${emj(game.guild, 'tac', '👑')} Muhtar Seçildi`, [
        `${muhtar ? muhtar.member.toString() : "Bilinmiyor"} bu turun muhtarı seçildi.`,
        "Gece başlamak üzere...",
    ], []);

    return muhtar;
}

function getNightInstruction(roleName) {
    switch (roleName) {
        case "buyucu":
            return "Bu gece büyü ile koruyacağın kişiyi seç.";
        case "doktor":
            return "Bu gece tedavi edeceğin kişiyi seç.";
        case "gozcu":
            return "Bu gece izleyeceğin kişiyi seç.";
        case "dedektif":
            return "Bu gece araştıracağın kişiyi seç.";
        case "vampir":
            return "Bu gece avlamak istediğin kişiyi seç.";
        case "seriKatil":
            return "Bu gece öldürmek istediğin kişiyi seç.";
        case "bombaci":
            return "Bombayı bırakacağın kişiyi seç.";
        case "provokator":
            return "Sabah baskı oluşmasını istediğin kişiyi seç.";
        default:
            return "Bir hedef seç.";
    }
}

async function collectNightActions(game) {
    const activePlayers = getAlivePlayers(game).filter((player) => ROLE_DEFS[player.role]?.hasNightAction);

    const actions = await Promise.allSettled(activePlayers.map(async (player) => {
        const role = ROLE_DEFS[player.role];
        const options = getPlayerOptions(game, [], role.canSelfTarget, player.id);

        if (!options.length) {
            return { actorId: player.id, role: player.role, status: "skip" };
        }

        const result = await askSelection(player.member.user, {
            customId: `vk_night_${game.id}_${player.id}`,
            title: `## 🌙 Gece Rolün: ${role.name}`,
            lines: [
                getNightInstruction(player.role),
                "İstersen bu tur yeteneğini kullanmadan pas geçebilirsin.",
            ],
            options,
            placeholder: "Hedefini seç",
            allowSkip: true,
            skipLabel: "Bu gece kullanmayacağım",            guild: game.guild,            timeout: 240000,
        });

        if (result.status !== "ok") {
            return { actorId: player.id, role: player.role, status: result.status };
        }

        return {
            actorId: player.id,
            role: player.role,
            status: "ok",
            targetId: result.values[0],
        };
    }));

    return actions.map((entry) => entry.value).filter(Boolean);
}

async function resolveNight(game, actions) {
    
    const protectedIds = new Set();
    const kills = new Map();
    const visits = new Map();
    game.provokedId = null;

    for (const action of actions) {
        if (!action.targetId || action.status !== "ok") continue;
        if (!visits.has(action.targetId)) visits.set(action.targetId, []);
        visits.get(action.targetId).push(action.actorId);

        if (["buyucu", "doktor"].includes(action.role)) protectedIds.add(action.targetId);
        if (action.role === "provokator") game.provokedId = action.targetId;
    }

    for (const action of actions) {
        if (!action.targetId || action.status !== "ok") continue;
        if (!["vampir", "seriKatil", "bombaci"].includes(action.role)) continue;
        if (protectedIds.has(action.targetId)) continue;

        const causes = kills.get(action.targetId) || [];
        causes.push(ROLE_DEFS[action.role]?.name || action.role);
        kills.set(action.targetId, causes);
    }

    for (const action of actions) {
        if (action.status !== "ok" || !action.targetId) continue;
        const actor = getPlayer(game, action.actorId);
        const target = getPlayer(game, action.targetId);
        if (!actor || !target) continue;

        if (action.role === "dedektif") {
            const team = ROLE_DEFS[target.role]?.team || "Bilinmiyor";
            await sendV2(actor.member.user, "## 🔎 Dedektif Sonucu", [`Seçtiğin kişi: **${playerLabel(target)}**`, `Taraf bilgisi: **${team}**`]);
        }

        if (action.role === "gozcu") {
            const visitorIds = (visits.get(action.targetId) || []).filter((id) => id !== action.actorId);
            const visitors = visitorIds.map((id) => getPlayer(game, id)).filter(Boolean);
            await sendV2(actor.member.user, "## 👁️ Gözcü Raporu", [
                `İzlenen kişi: **${playerLabel(target)}**`,
                visitors.length ? `Ziyaret edenler: ${visitors.map((v) => v.member.toString()).join(", ")}` : "Bu gece görünür bir hareket olmadı.",
            ]);
        }
    }

    const deadIds = [];
    for (const [targetId, reasons] of kills.entries()) {
        const target = getPlayer(game, targetId);
        if (!target || !target.alive) continue;
        target.alive = false;
        target.deathReason = reasons.join(", ");
        deadIds.push(targetId);
    }

    // AI hikaye anlatımı ve gazete
    const nightResult = { deadIds, protectedIds: [...protectedIds] };
    
    try {
        const story = await FeignAI.generateNightStory(game, nightResult);
        game.lastStory = story;
        
        // Gazete görseli oluştur
        const newspaperAttachment = await FeignAI.generateNewspaper(game, nightResult, story);
        game.lastNewspaper = newspaperAttachment;
    } catch (err) {
        console.error('[FEIGN] AI generation error:', err.message);
    }

    return nightResult;
}

function evaluateWin(game, lastDayKilled = null) {
    if (lastDayKilled && lastDayKilled.role === "soytari") {
        return { winner: "Soytarı", reason: "Gündüz idam edildiği için özel kazanım aldı." };
    }

    const alive = getAlivePlayers(game);
    const vampires = alive.filter((p) => p.role === "vampir");
    const serials = alive.filter((p) => p.role === "seriKatil");
    const bombers = alive.filter((p) => p.role === "bombaci");
    const towns = alive.filter((p) => ["buyucu", "doktor", "gozcu", "dedektif", "deli", "koylu"].includes(p.role));

    if (!alive.length) return { winner: "Kimse", reason: "Hayatta kimse kalmadı." };
    if (!vampires.length && !serials.length && !bombers.length) return { winner: "Kasaba", reason: "Tehdit oluşturan tüm roller elendi." };
    if (serials.length === 1 && alive.length === 1) return { winner: "Seri Katil", reason: "Ayakta tek başına kaldı." };
    if (bombers.length === 1 && alive.length === 1) return { winner: "Bombacı", reason: "Ayakta tek başına kaldı." };
    if (vampires.length && !serials.length && !bombers.length && vampires.length >= Math.max(1, alive.length - vampires.length)) return { winner: "Vampirler", reason: "Sayı üstünlüğü kurdular." };
    if (!towns.length && !vampires.length && alive.length <= 2) return { winner: "Tarafsız Roller", reason: "Kasaba dengesi tamamen bozuldu." };
    return null;
}

async function runDayVote(game) {
    const voteResults = await Promise.allSettled(
        getAlivePlayers(game).map(async (player) => {
            const result = await askSelection(player.member.user, {
                customId: `vk_dayvote_${game.id}_${player.id}`,
                title: "## ☀️ Gündüz Oylaması",
                lines: [
                    "Şüphelendiğin kişiyi seç veya pas geç.",
                    game.provokedId ? "Bu tur bir oyuncu provokatör etkisi altında; üstüne ekstra baskı oluşabilir." : "",
                ].filter(Boolean),
                options: getPlayerOptions(game, [], false, player.id),
                placeholder: "Oylamak istediğin kişiyi seç",
                allowSkip: true,
                skipLabel: "Oy vermeyeceğim",
                guild: game.guild,
                timeout: 180000,
            });
            return { voterId: player.id, result };
        })
    );

    const counts = new Map();
    const muhtarVoteMap = new Map();

    // Gerçek oyuncu oyları
    for (const item of voteResults) {
        const vote = item.value?.result;
        if (!vote || vote.status !== "ok") continue;
        const targetId = vote.values[0];
        counts.set(targetId, (counts.get(targetId) || 0) + 1);
        muhtarVoteMap.set(item.value.voterId, targetId);
    }

    if (game.provokedId && counts.has(game.provokedId)) {
        counts.set(game.provokedId, counts.get(game.provokedId) + 1);
    }

    const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    if (!ranked.length) {
        return { executed: null, reason: "Kimse oy kullanmadı." };
    }

    let chosenId = ranked[0][0];
    if (ranked.length > 1 && ranked[0][1] === ranked[1][1]) {
        const muhtarChoice = muhtarVoteMap.get(game.muhtarId);
        if (muhtarChoice && ranked.filter((x) => x[1] === ranked[0][1]).some((x) => x[0] === muhtarChoice)) {
            chosenId = muhtarChoice;
        } else {
            chosenId = shuffle(ranked.filter((x) => x[1] === ranked[0][1]).map((x) => x[0]))[0];
        }
    }

    const executed = getPlayer(game, chosenId);
    if (!executed) return { executed: null, reason: "Hedef bulunamadı." };

    executed.alive = false;
    executed.deathReason = "Gündüz oylaması";

    return { executed, reason: game.provokedId === chosenId ? "Provokatör etkisiyle üstüne ek oy baskısı oluştu." : null };
}

async function showDayPanel(game, deadPlayers = []) {
    const aliveOptions = getAlivePlayers(game).map((player) => ({
        label: escapeName(player.member.displayName).slice(0, 100),
        value: player.id,
        description: player.id === game.muhtarId ? "👑 Muhtar" : "Hayatta",
    })).slice(0, 25);

    function buildDeadText() {
        if (!deadPlayers.length) return null;
        return deadPlayers.map((p) =>
            `• ${p.member.toString()}${game.showRoles ? ` — **${ROLE_DEFS[p.role]?.name || p.role}**` : ""}`
        ).join("\n");
    }

    function buildPanelLines(extra = null) {
        const lines = [];
        const dt = buildDeadText();
        if (dt) lines.push(dt);
        if (extra) lines.push(extra);
        lines.push(`Hayatta: **${getAlivePlayers(game).length}** kişi${game.muhtarId ? ` | Muhtar: ${getPlayer(game, game.muhtarId)?.member.toString() || "?"}` : ""}`);
        return lines;
    }

    function buildPanelRows() {
        const rows = [];
        if (aliveOptions.length) {
            rows.push(
                new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder()
                        .setCustomId(`vk_speaker_${game.id}`)
                        .setPlaceholder("Söz hakkı ver")
                        .addOptions(aliveOptions)
                )
            );
        }
        rows.push(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`vk_unmuteall_${game.id}`).setLabel("Herkesi Aç").setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId(`vk_vote_${game.id}`).setLabel("Oylamayı Başlat").setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId(`vk_nightbtn_${game.id}`).setLabel("Geceyi Başlat").setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`vk_togglerole_${game.id}`).setLabel(game.showRoles ? "Rolü Gizle" : "Rolü Göster").setStyle(game.showRoles ? ButtonStyle.Success : ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`vk_end_${game.id}`).setLabel("Bitir").setStyle(ButtonStyle.Danger)
            )
        );
        return rows;
    }

    await editV2(game.statusMessage, `## ☀️ Gündüz ${game.round} — Panel`, buildPanelLines(), buildPanelRows(), "-# Sadece moderatör bu paneli kullanabilir");

    return new Promise((resolve) => {
        const collector = game.statusMessage.createMessageComponentCollector({
            filter: (i) => i.user.id === game.hostId,
            time: 900000,
        });

        collector.on("collect", async (i) => {
            if (i.customId === `vk_speaker_${game.id}`) {
                const selected = getPlayer(game, i.values[0]);
                await setExclusiveSpeaker(game, i.values[0]);
                await i.update({
                    components: [buildContainer(`## ☀️ Gündüz ${game.round} — Panel`, buildPanelLines(`🎙️ Söz: ${selected?.member.toString() || "?"}`), buildPanelRows(), "-# Panel aktif")],
                    flags: MessageFlags.IsComponentsV2,
                    allowedMentions: { parse: [] },
                }).catch(() => {});
                return;
            }

            if (i.customId === `vk_unmuteall_${game.id}`) {
                await setExclusiveSpeaker(game, null);
                await i.update({
                    components: [buildContainer(`## ☀️ Gündüz ${game.round} — Panel`, buildPanelLines("Tüm mikrofonlar açıldı."), buildPanelRows(), "-# Panel aktif")],
                    flags: MessageFlags.IsComponentsV2,
                    allowedMentions: { parse: [] },
                }).catch(() => {});
                return;
            }

            if (i.customId === `vk_togglerole_${game.id}`) {
                game.showRoles = !game.showRoles;
                await i.update({
                    components: [buildContainer(`## ☀️ Gündüz ${game.round} — Panel`, buildPanelLines(), buildPanelRows(), "-# Panel aktif")],
                    flags: MessageFlags.IsComponentsV2,
                    allowedMentions: { parse: [] },
                }).catch(() => {});
                return;
            }

            if (i.customId === `vk_vote_${game.id}`) {
                await i.deferUpdate().catch(() => {});
                collector.stop("vote");
                return resolve({ action: "vote" });
            }

            if (i.customId === `vk_nightbtn_${game.id}`) {
                await i.deferUpdate().catch(() => {});
                collector.stop("night");
                return resolve({ action: "night" });
            }

            if (i.customId === `vk_end_${game.id}`) {
                await i.deferUpdate().catch(() => {});
                collector.stop("end");
                return resolve({ action: "end" });
            }
        });

        collector.on("end", (_, reason) => {
            if (!["vote", "night", "end"].includes(reason)) resolve({ action: "night" });
        });
    });
}

async function finishGame(client, game, result, statusMessage) {
    game.ended = true;
    client.feignGames.delete(game.guildId);
    await setExclusiveSpeaker(game, null);
    await unmuteEveryone(game, "VK oyunu bitti");

    const summaryLines = [
        `**Kazanan:** ${result?.winner || "Bilinmiyor"}`,
        result?.reason ? `**Sebep:** ${result.reason}` : null,
        "",
        "Dağıtılan roller:",
        ...game.players.map((player) => `• ${player.member.toString()} → **${ROLE_DEFS[player.role]?.name || player.role}**`),
    ].filter(Boolean);

    await notifyAll(game, "## 🏁 Vampir Köylü Sona Erdi", summaryLines);
    await editV2(statusMessage, "## 🏁 VK Oyunu Bitti", summaryLines, [], "-# Yeni oyun için .vk kullanabilirsin.");
}

async function runGameLifecycle(client, game, statusMessage) {
    try {
        // Rol seçimi kanalda yapılır (statusMessage üzerinde)
        const selectedRoles = await chooseRoles(game);
        if (!selectedRoles) {
            client.feignGames.delete(game.guildId);
            await editV2(statusMessage, `## ${emj(game.guild, 'Iptal', '❌')} VK İptal`, ["Oyun iptal edildi."], []);
            return;
        }

        await editV2(statusMessage, "## 🎭 VK Başlatılıyor", [
            `DM kanalları kontrol ediliyor... (${game.players.length} oyuncu)`,
        ], []);

        const dmChecks = await Promise.allSettled(
            game.players.map(async (player) => {
                const msg = await sendV2(player.member.user, `## ${emj(game.guild, 'mesaj', '📬')} VK Başlıyor`, [
                    "Rolün birazdan burada görünecek.",
                ]);
                if (!msg) throw new Error(player.id);
            })
        );

        const failedDMs = dmChecks.filter((x) => x.status === "rejected").map((x) => x.reason?.message).filter(Boolean);
        if (failedDMs.length) {
            client.feignGames.delete(game.guildId);
            await editV2(statusMessage, `## ${emj(game.guild, 'Iptal', '❌')} VK İptal`, [
                "Bazı oyuncuların DM kanalı kapalı:",
                failedDMs.map((id) => `<@${id}>`).join(", "),
            ], []);
            return;
        }

        assignRoles(game, selectedRoles);
        await sendRoleCards(game);

        const playerList = game.players.map((p) => p.member.toString()).join(", ");
        await editV2(statusMessage, "## 🎭 VK Başladı", [
            `Oyuncular (${game.players.length}): ${playerList}`,
            `Aktif özel roller: **${selectedRoles.map((r) => ROLE_DEFS[r]?.name || r).join(", ")}**`,
        ], [], "-# Rol kartları DM gönderildi, muhtar oylaması başlıyor");

        await electMuhtar(game);

        while (!game.ended) {
            game.round += 1;
            game.phase = "night";

            await muteAlivePlayers(game, true, "VK oyunu / gece");
            await editV2(statusMessage, `## 🌙 Gece ${game.round}`, [
                "Mikrofonlar kapatıldı. Gece aksiyonları DM üzerinden yapılıyor.",
                `Hayatta: **${getAlivePlayers(game).length}** oyuncu`,
            ], [], "-# Aksiyonlar tamamlandığında sabah gelir");

            await notifyAll(game, `## 🌙 Gece ${game.round}`, [
                "Gece başladı. Gece rolün varsa aksiyon menün burada açılacak.",
            ]);

            const actions = await collectNightActions(game);
            const nightResult = await resolveNight(game, actions);

            const deadPlayers = nightResult.deadIds.map((id) => getPlayer(game, id)).filter(Boolean);

            const winAfterNight = evaluateWin(game, null);
            if (winAfterNight) {
                await finishGame(client, game, winAfterNight, statusMessage);
                break;
            }

            game.phase = "day";
            await muteAlivePlayers(game, false, "VK oyunu / gündüz");

            // AI Gazetesini gönder
            if (game.lastNewspaper && game.statusMessage?.channel?.send) {
                try {
                    await game.statusMessage.channel.send({
                        content: `## 📰 Köy Gazetesi - Tur ${game.round}`,
                        files: [game.lastNewspaper],
                        allowedMentions: { parse: [] },
                    });
                } catch (err) {
                    console.error('[FEIGN] Newspaper send error:', err.message);
                }
            }

            // Oyunculara DM: AI hikayesi ve ölü listesi
            const dmLines = [];
            if (game.lastStory) {
                dmLines.push("🖋️ **Anlatıcının Sözleri:**");
                dmLines.push(game.lastStory);
                dmLines.push("");
            }
            if (deadPlayers.length) {
                dmLines.push("**Bu gece aramızdan ayrılanlar:**");
                dmLines.push(...deadPlayers.map((p) => `• ${p.member.toString()}`));
            } else {
                dmLines.push("✅ Bu gece köyde ölüm olmadı...");
            }
            await notifyAll(game, `## ☀️ Sabah ${game.round}`, dmLines);

            // Moderatör paneli kanalda (ölü listesi + rol toggle buradan)
            const panelDecision = await showDayPanel(game, deadPlayers);

            if (panelDecision.action === "end") {
                await finishGame(client, game, { winner: "Moderatör sonlandırdı", reason: "Panel üzerinden kapatıldı." }, statusMessage);
                break;
            }

            if (panelDecision.action === "vote") {
                await editV2(statusMessage, `## 🗳️ Oylama — Tur ${game.round}`, [
                    "Oyunculara oy pusulası gönderildi...",
                ], [], "-# Tüm oylar toplandığında sonuç burada görünür");

                const dayVote = await runDayVote(game);

                if (dayVote.executed) {
                    const _exName = dayVote.executed.member.toString();
                    const _exRole = ROLE_DEFS[dayVote.executed.role]?.name || dayVote.executed.role;
                    // DM: rol gösterme
                    await notifyAll(game, `## ⚖️ Karar — Tur ${game.round}`, [
                        `${_exName} elendi.`,
                        dayVote.reason || "",
                    ].filter(Boolean));
                    // Kanal: toggle'a göre rol
                    await editV2(statusMessage, `## ⚖️ Karar — Tur ${game.round}`, [
                        `${_exName} elendi${game.showRoles ? ` → **${_exRole}**` : ""}.`,
                        dayVote.reason || "",
                    ].filter(Boolean), [], "-# Sonraki tur paneli yüklenecek");
                } else {
                    await editV2(statusMessage, `## ⚖️ Tur ${game.round}`, [
                        dayVote.reason || "Bu tur kimse elenmedi.",
                    ], [], null);
                }

                const winAfterDay = evaluateWin(game, dayVote.executed || null);
                if (winAfterDay) {
                    await finishGame(client, game, winAfterDay, statusMessage);
                    break;
                }
            }
        }
    } catch (error) {
        client.feignGames.delete(game.guildId);
        await editV2(statusMessage, `## ${emj(game.guild, 'Iptal', '❌')} VK Hatası`, [
            `Beklenmeyen hata: ${escapeName(error.message).slice(0, 150)}`,
        ], []);
        await unmuteEveryone(game, "VK hatası");
    }
}

module.exports = {
    Isim: "vk",
    Komut: ["vk", "feign", "vampirkoylu", "vampir-koylu", "vampirköylü"],
    Kullanim: "vk",
    Aciklama: "Ses kanalında DM tabanlı Vampir Köylü / Feign oyunu başlatır.",
    Kategori: "fun",
    Extend: true,

    /**
     * @param {Client} client
     */
    onLoad: function (client) {
        if (!client.feignGames) client.feignGames = new Map();
    },

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args = []) {
        const specialRoleIds = [
            ...(Array.isArray(roller?.vkSorumlusu) ? roller.vkSorumlusu : []),
            ...(Array.isArray(roller?.kurucuRolleri) ? roller.kurucuRolleri : []),
            ...(Array.isArray(roller?.üstYönetimRolleri) ? roller.üstYönetimRolleri : []),
        ];

        const hasSpecialPermission = !specialRoleIds.length || specialRoleIds.some((id) => message.member.roles.cache.has(id));
        const isAdmin = message.member.permissions.has(PermissionFlagsBits.Administrator);
        if (!hasSpecialPermission && !isAdmin) {
            return message.reply({ content: "Bu oyunu yönetmek için yeterli yetkin yok.", allowedMentions: { parse: [] } }).then((msg) => setTimeout(() => msg.delete().catch(() => {}), 5000));
        }

        const subCommand = String(args[0] || "").toLowerCase();
        if (["bitir", "durdur", "kapat", "stop", "end"].includes(subCommand)) {
            const activeGame = client.feignGames.get(message.guild.id);
            if (!activeGame) {
                return message.reply({ content: "Şu anda aktif bir VK oyunu yok.", allowedMentions: { parse: [] } }).then((msg) => setTimeout(() => msg.delete().catch(() => {}), 5000));
            }

            const extraReason = args.slice(1).join(" ").trim();
            await finishGame(
                client,
                activeGame,
                {
                    winner: "Oyun sonlandırıldı",
                    reason: `${message.member} komut ile oyunu bitirdi.${extraReason ? ` Sebep: ${extraReason}` : ""}`,
                },
                activeGame.statusMessage
            );

            return message.reply({ content: "Aktif VK oyunu kapatıldı.", allowedMentions: { parse: [] } }).then((msg) => setTimeout(() => msg.delete().catch(() => {}), 5000));
        }

        if (client.feignGames.has(message.guild.id)) {
            return message.reply({ content: "Bu sunucuda zaten aktif bir VK / Feign oyunu var. Bitirmek için .vk bitir kullanabilirsin.", allowedMentions: { parse: [] } }).then((msg) => setTimeout(() => msg.delete().catch(() => {}), 6000));
        }

        if (!message.member.voice?.channel) {
            return message.reply({ content: "Bu komutu kullanmak için bir ses kanalında olmalısın.", allowedMentions: { parse: [] } }).then((msg) => setTimeout(() => msg.delete().catch(() => {}), 5000));
        }

        const me = message.guild.members.me;
        if (!me.permissions.has(PermissionFlagsBits.MuteMembers)) {
            return message.reply({ content: "Botta **Üyeleri Sustur** yetkisi yok. Gündüz/gece mikrofon yönetimi için bu izin gerekli.", allowedMentions: { parse: [] } }).then((msg) => setTimeout(() => msg.delete().catch(() => {}), 7000));
        }

        const players = [...message.member.voice.channel.members.values()].filter((member) => !member.user.bot);
        if (players.length < 5) {
            return message.reply({ content: "VK oyunu için aynı ses kanalında en az **5** oyuncu olmalı.", allowedMentions: { parse: [] } }).then((msg) => setTimeout(() => msg.delete().catch(() => {}), 6000));
        }

        if (players.length > 25) {
            return message.reply({ content: "DM seçim menüleri nedeniyle bu sistem en fazla **25** oyuncu ile çalışır.", allowedMentions: { parse: [] } }).then((msg) => setTimeout(() => msg.delete().catch(() => {}), 6000));
        }

        const game = {
            id: Math.random().toString(36).slice(2, 8),
            guildId: message.guild.id,
            channelId: message.member.voice.channel.id,
            hostId: message.author.id,
            host: message.member,
            guild: message.guild,
            players: [],
            round: 0,
            phase: "setup",
            muhtarId: null,
            provokedId: null,
            showRoles: false,
            ended: false,
        };
        
        // --- Oynamayacak kişileri seç paneli ---
        const excludeSelectId = `vk_exclude_${game.id}`;
        const excludeConfirmId = `vk_exclude_confirm_${game.id}`;
        const excludeSkipId = `vk_exclude_skip_${game.id}`;

        const excludeSelectRow = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId(excludeSelectId)
                .setPlaceholder("Oynamayacak kişileri seç (opsiyonel)")
                .setMinValues(0)
                .setMaxValues(Math.min(players.length - 5, players.length - 1, 25))
                .addOptions(players.map((m) => ({
                    label: m.displayName.slice(0, 100),
                    value: m.id,
                    description: m.user.username.slice(0, 100),
                })))
        );
        const excludeConfirmRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(excludeConfirmId).setLabel("Onayla ve Başlat").setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId(excludeSkipId).setLabel("Herkesle Başlat").setStyle(ButtonStyle.Secondary),
        );

        const setupMessage = await message.reply({
            components: [buildContainer(
                "## 🎭 Vampir Köylü — Oyuncu Seçimi",
                [
                    `Ses kanalı: ${message.member.voice.channel.toString()}`,
                    `Kanalda ${players.length} oyuncu var. Oynamayacak kişileri seçip **Onayla ve Başlat**'a bas veya doğrudan **Herkesle Başlat**'ı seç.`,
                ],
                [excludeSelectRow, excludeConfirmRow],
                "-# Bu panel 60 saniye geçerlidir."
            )],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] },
        }).catch(() => null);

        if (!setupMessage) return;

        let excludedIds = [];

        const setupInteraction = await setupMessage.awaitMessageComponent({
            filter: (i) => i.user.id === message.author.id && [excludeSelectId, excludeConfirmId, excludeSkipId].includes(i.customId),
            time: 60000,
        }).catch(() => null);

        // Dropdown seçimi yapılmış olabilir — ayrı collector ile yakala
        // Önce dropdown seçimini işle, ardından buton bekliyoruz
        let pendingSelectInteraction = null;
        if (setupInteraction && setupInteraction.customId === excludeSelectId) {
            excludedIds = setupInteraction.values;
            pendingSelectInteraction = setupInteraction;
            await setupInteraction.deferUpdate().catch(() => {});
            // Şimdi buton bekle
            const confirmInteraction = await setupMessage.awaitMessageComponent({
                filter: (i) => i.user.id === message.author.id && [excludeConfirmId, excludeSkipId].includes(i.customId),
                time: 55000,
            }).catch(() => null);
            if (confirmInteraction) {
                await confirmInteraction.deferUpdate().catch(() => {});
                if (confirmInteraction.customId === excludeSkipId) excludedIds = [];
            }
        } else if (setupInteraction) {
            await setupInteraction.deferUpdate().catch(() => {});
            if (setupInteraction.customId === excludeSkipId) excludedIds = [];
        }

        // Exclude edilen oyuncuları filtrele
        const finalPlayers = players.filter((m) => !excludedIds.includes(m.id));

        if (finalPlayers.length < 5) {
            await setupMessage.edit({
                components: [buildContainer(
                    "## ❌ Yeterli Oyuncu Yok",
                    [`Dışarıda bırakılan kişiler çıkarıldıktan sonra **${finalPlayers.length}** oyuncu kaldı. En az 5 gerekli.`],
                    [], "-# Oyun başlatılamadı."
                )],
                flags: MessageFlags.IsComponentsV2,
                allowedMentions: { parse: [] },
            }).catch(() => {});
            return;
        }

        game.players = finalPlayers.map((member) => ({
            id: member.id,
            member,
            role: "koylu",
            alive: true,
            deathReason: null,
            history: [],
        }));
        // --- Oyuncu seçimi bitti ---

        client.feignGames.set(message.guild.id, game);

        const excludedLine = excludedIds.length
            ? `Dışarıda bırakılan (${excludedIds.length}): ${excludedIds.map((id) => `<@${id}>`).join(", ")}`
            : null;

        const statusMessage = await setupMessage.edit({
            components: [buildContainer("## 🎭 Vampir Köylü Kuruluyor", [
                `Ses kanalı: ${message.member.voice.channel.toString()}`,
                `Oyuncular (${game.players.length}): ${finalPlayers.map((m) => m.toString()).join(", ")}`,
                ...(excludedLine ? [excludedLine] : []),
                "Rol seçimi ve oyun akışı bu mesajdan yönetilecek.",
                "Durdurmak için: **.vk bitir**",
            ], [], "-# AI Game Master aktif | .vk komutu ile başlatıldı")],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] },
        }).catch(() => null);

        if (!statusMessage) {
            client.feignGames.delete(message.guild.id);
            return;
        }

        game.statusMessage = statusMessage;
        runGameLifecycle(client, game, statusMessage);
    },
};