const {
    Client,
    Message,
    ButtonBuilder,
    ButtonStyle,
    ActionRowBuilder,
    AttachmentBuilder,
    StringSelectMenuBuilder,
    StringSelectMenuOptionBuilder,
    ComponentType,
    MessageFlags,
    ContainerBuilder,
    SectionBuilder,
    TextDisplayBuilder,
    ThumbnailBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
} = require("discord.js");
let Shops = require('../../../../Global/Databases/Schemas/Others/Economy.Shop.Items');
const Canvas = require('canvas')
const { join } = require('path');
Canvas.registerFont(join(__dirname, `../../Assets/fonts/theboldfont.ttf`), { family: "Bold" });
Canvas.registerFont(join(__dirname, `../../Assets/fonts/SketchMatch.ttf`), { family: "SketchMatch" });
Canvas.registerFont(join(__dirname, `../../Assets/fonts/LuckiestGuy-Regular.ttf`), { family: "luckiest guy" });
Canvas.registerFont(join(__dirname, `../../Assets/fonts/KeepCalm-Medium.ttf`), { family: "KeepCalm" });
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const { genEmbed } = require("../../../../Global/Init/Embed");
const sendLog = require('../../../../Global/Functions/Logger.Helper');
const BPUser = require('../../../../Global/Databases/Schemas/Plugins/BattlePass.Users');
const BPSeason = require('../../../../Global/Databases/Schemas/Plugins/BattlePass.Season');

const BP_PREMIUM_ITEM = {
    name: 'Battle Pass Premium',
    coin: 2_000_000,
    gold: 0,
    desc: '100 bedava spin (GO & SB) + kolay görevler + 2× coin ödül',
    emoji: null,
    type: 'battlepass_premium',
    role: false,
};

module.exports = {
    Isim: "mağaza",
    Komut: ["shop", "mağza", "market", "coinmarket"],
    Kullanim: "mağaza Arven ",
    Aciklama: "Bir üyenin coin bilgisini görüntüler.",
    Kategori: "eco",
    Extend: true,

    /**
    * @param {Client} client 
    */
    onLoad: function (client) {

    },

    /**
    * @param {Client} client 
    * @param {Message} message 
    * @param {Array<String>} args 
    */

    onRequest: async function (client, message, args) {
        let embed = new genEmbed()
        let para = await client.Economy.viewBalance(message.member.id, 1)
        let altın = await client.Economy.viewBalance(message.member.id, 0)
        let arrayItems = [];
        let canvas = Canvas.createCanvas(1080, 300),

            ctx = canvas.getContext("2d");

        // Canvas
        ctx.beginPath();
        ctx.moveTo(0 + Number(30), 0);
        ctx.lineTo(0 + 1080 - Number(30), 0);
        ctx.quadraticCurveTo(0 + 1080, 0, 0 + 1080, 0 + Number(30));
        ctx.lineTo(0 + 1080, 0 + 300 - Number(30));
        ctx.quadraticCurveTo(
            0 + 1080,
            0 + 300,
            0 + 1080 - Number(30),
            0 + 300
        );
        ctx.lineTo(0 + Number(30), 0 + 300);
        ctx.quadraticCurveTo(0, 0 + 300, 0, 0 + 300 - Number(30));
        ctx.lineTo(0, 0 + Number(30));
        ctx.quadraticCurveTo(0, 0, 0 + Number(30), 0);
        ctx.closePath();
        ctx.clip();
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, 1080, 300);
        let background = null;
        try {
            // Guild'i zorla fetch et - banner bilgisi için
            let guild = client.guilds.cache.get(sistem.SERVER.ID);
            if (!guild) {
                guild = await client.guilds.fetch(sistem.SERVER.ID);
            }
            if (!guild) {
                throw new Error("Guild bulunamadı: " + sistem.SERVER.ID);
            }

            // Banner URL'ini zorla çek - Discord.js v14
            // forceStatic: true kullanarak PNG formatında al (Canvas .webp desteklemiyor)
            const bannerURL = guild.bannerURL({ size: 4096, format: "png", forceStatic: true });

            if (!bannerURL) {
                throw new Error("Guild banner URL bulunamadı. Guild banner hash: " + guild.banner);
            }

            // URL'den .webp varsa .png'ye çevir (Canvas .webp desteklemiyor)
            let pngBannerURL = bannerURL.replace(/\.webp(\?|$)/i, '.png$1').replace(/format=webp/i, 'format=png');

            // Promise'i manuel olarak wrap et - unhandled rejection'ı önlemek için
            const loadImagePromise = Canvas.loadImage(pngBannerURL);
            loadImagePromise.catch(() => { });

            try {
                background = await loadImagePromise;
            } catch (loadErr) {
                throw loadErr; // Tekrar fırlat ki dış catch yakalasın
            }
        } catch (err) {
            // Hata durumunda solid color background
            ctx.fillStyle = "#1a1a2e";
            ctx.fillRect(0, 0, 1080, 300);
            background = null;
        }
        if (background) {
            try {
                ctx.drawImage(background, 0, 0, 1080, 300);
            } catch (drawErr) {
                // Hata sessizce yakalanıyor
            }
        }
        ctx.fillStyle = "#000000";
        ctx.globalAlpha = 0.5;
        ctx.fillRect(50, 30, 980, 250);
        ctx.globalAlpha = 1;

        // Draw title
        ctx.font = "140px Bold";
        ctx.strokeStyle = "#000000";
        ctx.lineWidth = 8;
        ctx.strokeText(`URUN LISTESI`, 110, canvas.height - 100);
        ctx.fillStyle = "#e7d02e";
        ctx.fillText(`URUN LISTESI`, 110, canvas.height - 100);

        let ürünlercik = await Shops.find()

        const normalizeCategory = (value) => {
            const v = String(value || '').trim().toLowerCase();
            if (!v) return null;

            if (['ring', 'rings', 'yuzuk', 'yüzük'].includes(v)) return 'rings';
            if (['role', 'roles', 'rol', 'roller'].includes(v)) return 'roles';
            if (['gift', 'gifts', 'hediye', 'hediyelik', 'hediyelikler'].includes(v)) return 'gifts';
            if (['premium', 'battlepass_premium', 'battlepass premium'].includes(v)) return 'premium';

            return null;
        };

        const categorize = (d) => {
            if (d.role || d.roleID) return 'roles';

            const fromType = normalizeCategory(d.type);
            if (fromType) return fromType;

            const txt = `${d.name || ""} ${d.desc || ""}`.toLowerCase();
            if (txt.includes("yüzük") || txt.includes("yuzuk")) return "rings";
            if (txt.includes("rol")) return "roles";

            const fromCategory = normalizeCategory(d.category);
            if (fromCategory) return fromCategory;

            return "gifts";
        };

        const grouped = { rings: [], roles: [], gifts: [], premium: [BP_PREMIUM_ITEM] };

        ürünlercik.forEach(data => {
            const categoryKey = categorize(data);
            (grouped[categoryKey] || grouped.gifts).push(data);
            let emojiObj = message.guild.emojiGöster(data.emoji);
            let emojiData = null;

            // emojiGöster yalnızca botun uygulama emojilerinden döner; bulunan emoji doğrudan kullanılabilir
            if (emojiObj && typeof emojiObj !== 'string' && /^\d{17,21}$/.test(String(emojiObj.id))) {
                emojiData = { id: String(emojiObj.id), name: emojiObj.name, animated: Boolean(emojiObj.animated) };
            }

            let optionObj = {
                label: `${data.name} ( ${data.role ? `Rol: ${message.guild.roles.cache.get(data.roleID)?.name || "Bilinmeyen Rol"}` : data.desc} )`,
                description: `${data.coin > 0 ? global.formatNumberComma(data.coin) + ` ${ayarlar.serverName} Parası${data.gold > 0 ? " ve" : ""}` : ``} ${data.gold > 0 ? data.gold + ` Altın` : ``}${data.gold <= 0 && data.coin <= 0 ? `Ücretsiz Ürün` : ``}`,
                value: data.name
            };

            // Emoji varsa ekle
            if (emojiData) {
                optionObj.emoji = emojiData;
            }

            arrayItems.push(optionObj);
        })

        const attachment = new AttachmentBuilder(canvas.toBuffer(), { name: 'arven_economy.png' });

        const buildV2 = (title, description, rows = []) => {
            const section = new SectionBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${title}\n\n${description}`))
                .setThumbnailAccessory(
                    new ThumbnailBuilder({
                        media: { url: message.guild.iconURL({ size: 512 }) || message.author.displayAvatarURL({ size: 512 }) }
                    })
                );

            const container = new ContainerBuilder().addSectionComponents(section);
            if (rows.length > 0) {
                container.addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                );
                for (const r of rows) container.addActionRowComponents(r);
            }

            return { components: [container], flags: MessageFlags.IsComponentsV2 };
        };

        const categoryMenu = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId("shop_cat")
                .setPlaceholder("Kategori seçin…")
                .setMinValues(1)
                .setMaxValues(1)
                .addOptions([
                    new StringSelectMenuOptionBuilder().setLabel(`Yüzükler (${grouped.rings.length})`).setValue("rings"),
                    new StringSelectMenuOptionBuilder().setLabel(`Roller (${grouped.roles.length})`).setValue("roles"),
                    new StringSelectMenuOptionBuilder().setLabel(`Hediyelikler (${grouped.gifts.length})`).setValue("gifts"),
                    new StringSelectMenuOptionBuilder().setLabel(`⭐ Premium (${grouped.premium.length})`).setValue("premium"),
                ])
        );

        const backRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId("shop_back").setLabel("Geri").setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId("shop_close").setLabel("Kapat").setStyle(ButtonStyle.Danger),
        );

        const buyRow = (enabled) => new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId("shop_buy").setLabel("Satın Al").setStyle(ButtonStyle.Success).setDisabled(!enabled),
            new ButtonBuilder().setCustomId("shop_back").setLabel("Kategoriye Dön").setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId("shop_close").setLabel("Kapat").setStyle(ButtonStyle.Danger),
        );

        const itemMenuFor = (cat) => {
            const items = grouped[cat] || [];
            const options = items.slice(0, 25).map((data) => {
                const roleName = data.role ? (message.guild.roles.cache.get(data.roleID)?.name || "Bilinmeyen Rol") : null;
                const label = `${data.name}${roleName ? ` (Rol: ${roleName})` : ""}`;
                const price = `${data.coin > 0 ? `${global.formatNumberComma(data.coin)} ${ayarlar.serverName} Parası` : ""}${data.coin > 0 && data.gold > 0 ? " + " : ""}${data.gold > 0 ? `${data.gold} Altın` : ""}` || "Ücretsiz";

                const opt = new StringSelectMenuOptionBuilder()
                    .setLabel(label.slice(0, 100))
                    .setValue(data.name)
                    .setDescription(price.slice(0, 100));

                if (cat === 'premium') opt.setEmoji(appEmoji("sariYildiz") || "⭐");
                else {
                    const emojiObj = message.guild.emojiGöster(data.emoji);
                    if (emojiObj && typeof emojiObj !== 'string' && emojiObj.id) {
                        const emojiId = String(emojiObj.id);
                        if (/^\d+$/.test(emojiId)) opt.setEmoji({ id: emojiId });
                    }
                }
                return opt;
            });

            return new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId(`shop_item:${cat}`)
                    .setPlaceholder(items.length ? "Ürün seçin…" : "Bu kategoride ürün yok")
                    .setMinValues(1)
                    .setMaxValues(1)
                    .addOptions(
                        options.length
                            ? options
                            : [new StringSelectMenuOptionBuilder().setLabel("Ürün yok").setValue("none").setDescription("Bu kategoride ürün bulunamadı.")]
                    )
                    .setDisabled(options.length === 0)
            );
        };


        if (ayarlar.staff.includes(message.member.id) || roller.kurucuRolleri.some(x => { message.member.roles.cache.has(x) })) {
            if (args[0] == "sil") {
                if (!args[1]) return message.reply("Ürün ismi girmediğin için iptal edildi.").then(x => {
                    setTimeout(() => {
                        x.delete()
                    }, 7500);
                    message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                });
                let ürünBul = await Shops.findOne({ name: args[1] })
                if (!ürünBul) return message.reply("Ürün bulunamadığından iptal edildi.").then(x => {
                    setTimeout(() => {
                        x.delete()
                    }, 7500);
                    message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                });
                await Shops.deleteOne({ name: args[1] })
                message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
                return;
            }
            if (args[0] == "ekle" || args[0] == "güncelle") {
                let isim = args[1]
                if (!isim) return message.reply("Lütfen bir ürün ismi giriniz.").then(x => {
                    setTimeout(() => {
                        x.delete()
                    }, 7500);
                    message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                });
                let coin = args[2]
                if (!coin) return message.reply(`Lütfen ${ayarlar.serverName.toLowerCase()} parası belirleyin. **0 yaparsanız otomatik olarak ücretsiz yapacaktır!**`).then(x => {
                    setTimeout(() => {
                        x.delete()
                    }, 7500);
                    message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                });
                let gold = args[3]
                if (!gold) return message.reply(`Lütfen altın belirleyin. **0 yaparsanız otomatik olarak ücretsiz yapacaktır!**`).then(x => {
                    setTimeout(() => {
                        x.delete()
                    }, 7500);
                    message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                });
                let emoji = args[4]
                if (!emoji) return message.reply(`Lütfen bir emoji belirleyin belirlemek istemiyorsanız **yok** yazın.`).then(x => {
                    setTimeout(() => {
                        x.delete()
                    }, 7500);
                    message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                });
                let desc = args.splice(5).join(" ");
                if (!desc) return message.reply(`Lütfen bir açıklama girin.`).then(x => {
                    setTimeout(() => {
                        x.delete()
                    }, 7500);
                    message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                });
                let role = message.mentions.roles.first()
                if (role) {
                    await Shops.updateOne({ name: isim }, { desc: desc, emoji: emoji, gold: gold, coin: coin, role: true, roleID: role.id }, { upsert: true })
                } else {
                    await Shops.updateOne({ name: isim }, { desc: desc, emoji: emoji, gold: gold, coin: coin }, { upsert: true })
                }
                message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
                return;
            }
        }
        const headerText = [
            `:tada: **${ayarlar.serverName} Mağazasına Hoşgeldiniz!**`,
            ``,
            `**Bakiye:** ${global.formatNumberComma(para)} ${ayarlar.serverName} Parası • ${altın} Altın`,
            `Kategori seçip ürünlere tek tek bakabilirsiniz.`
        ].join("\n");

        let view = "cats";
        let selectedCat = null;
        let selectedItem = null;

        let msg = await message.channel.send({
            ...buildV2(`${ayarlar.serverName} Mağaza`, headerText, [categoryMenu]),
            files: [attachment]
        })

        const filter = (i) => i.user.id == message.member.id
        const collector = msg.createMessageComponentCollector({ filter, time: 120000 })
        collector.on("end", (_collected, reason) => {
            if (reason === "time") msg.edit({ components: [] }).catch(() => { });
        })
        collector.on('collect', async (i) => {
            try {
                if (i.isStringSelectMenu() && i.customId === "shop_cat") {
                    await i.deferUpdate();
                    selectedCat = i.values[0];
                    view = "items";
                    selectedItem = null;
                    const catLabels = { rings: "Yüzükler", roles: "Roller", gifts: "Hediyelikler", premium: "⭐ Premium" };
                    const title = catLabels[selectedCat] || selectedCat;
                    const body = `${title} kategorisinden bir ürün seçin.`;
                    await msg.edit(buildV2(`${ayarlar.serverName} Mağaza`, body, [itemMenuFor(selectedCat), backRow]));
                    return;
                }

                if (i.isStringSelectMenu() && i.customId.startsWith("shop_item:")) {
                    await i.deferUpdate();
                    const cat = i.customId.split(":")[1];
                    const chosen = i.values[0];
                    if (!cat || chosen === "none") return;

                    selectedCat = cat;

                    // Premium item hardcoded
                    if (cat === 'premium' && chosen === BP_PREMIUM_ITEM.name) {
                        selectedItem = { ...BP_PREMIUM_ITEM };
                    } else {
                        selectedItem = await Shops.findOne({ name: chosen });
                    }

                    if (!selectedItem) {
                        await i.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Ürün bulunamadı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                        return;
                    }

                    view = "detail";
                    const roleName = selectedItem.role ? (message.guild.roles.cache.get(selectedItem.roleID)?.name || "Bilinmeyen Rol") : null;
                    const price = `${selectedItem.coin > 0 ? `${global.formatNumberComma(selectedItem.coin)} ${ayarlar.serverName} Parası` : ""}${selectedItem.coin > 0 && selectedItem.gold > 0 ? " + " : ""}${selectedItem.gold > 0 ? `${selectedItem.gold} Altın` : ""}` || "Ücretsiz";
                    const detail = [
                        `**Ürün:** ${selectedItem.name}`,
                        roleName ? `**Rol:** ${roleName}` : `**Açıklama:** ${selectedItem.desc || "—"}`,
                        `**Fiyat:** ${price}`,
                        ``,
                        `Satın almak için aşağıdan devam edebilirsin.`
                    ].join("\n");

                    await msg.edit(buildV2(`${ayarlar.serverName} Mağaza`, detail, [buyRow(true)]));
                    return;
                }

                if (i.isButton() && i.customId === "shop_back") {
                    await i.deferUpdate();
                    view = "cats";
                    selectedCat = null;
                    selectedItem = null;
                    await msg.edit(buildV2(`${ayarlar.serverName} Mağaza`, headerText, [categoryMenu]));
                    return;
                }

                if (i.isButton() && i.customId === "shop_close") {
                    await i.deferUpdate().catch(() => { });
                    collector.stop("closed");
                    msg.delete().catch(() => { });
                    return;
                }

                if (i.isButton() && i.customId === "shop_buy") {
                    await i.deferUpdate();
                    if (!selectedItem) return;

                    const uye = message.guild.members.cache.get(i.user.id)
                    if (!uye) return;

                    // En güncel bakiye
                    para = await client.Economy.viewBalance(uye.id, 1)
                    altın = await client.Economy.viewBalance(uye.id, 0)

                    const isim = selectedItem.name
                    const tip = selectedItem.type
                    const coin = Number(selectedItem.coin || 0)
                    const gold = Number(selectedItem.gold || 0)
                    const emoji = selectedItem.emoji

                    if (coin > 0 && para < coin) return i.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} **Başarısız!** Yetersiz ${ayarlar.serverName} Parası.`, flags: MessageFlags.Ephemeral });
                    if (gold > 0 && altın < gold) return i.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} **Başarısız!** Yetersiz Altın.`, flags: MessageFlags.Ephemeral });

                    // ── Battle Pass Premium Özel Mantık ──
                    if (tip === 'battlepass_premium') {
                        const season = await BPSeason.findOne({ guildID: message.guild.id, active: true });
                        if (!season) return i.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Aktif bir Battle Pass sezonu bulunamadı!`, flags: MessageFlags.Ephemeral });

                        const bpUser = await BPUser.findOne({ guildID: message.guild.id, userID: uye.id, seasonNumber: season.seasonNumber });
                        if (bpUser?.isPremium) return i.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Zaten **Battle Pass Premium** üyesiniz!`, flags: MessageFlags.Ephemeral });

                        await client.Economy.updateBalance(uye.id, coin, "remove", 1);
                        await BPUser.findOneAndUpdate(
                            { guildID: message.guild.id, userID: uye.id, seasonNumber: season.seasonNumber },
                            { $set: { isPremium: true, premiumFreespins: 100 } },
                            { upsert: true, new: true }
                        );

                        sendLog({ guildID: message.guild.id, channelName: "magaza-log", content: `:star: ${message.member} **Battle Pass Premium** satın aldı. (\`${new Date().toLocaleString('tr-TR')}\`)`, type: "text" }).catch(() => { });
                        await i.followUp({ content: `${appEmoji("sariYildiz") || "⭐"} **Battle Pass Premium** aktif! 100 bedava spin hesabınıza eklendi.`, flags: MessageFlags.Ephemeral }).catch(() => { });

                        view = "cats"; selectedCat = null; selectedItem = null;
                        await msg.edit(buildV2(`${ayarlar.serverName} Mağaza`, headerText, [categoryMenu]));
                        return;
                    }

                    let dattaaa = await Users.findOne({ _id: uye.id })
                    if (dattaaa?.Inventory?.some(x => x.Name === isim)) {
                        return i.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} **Başarısız!** \`${isim}\` envanterinde var.`, flags: MessageFlags.Ephemeral });
                    }

                    if (coin > 0) await client.Economy.updateBalance(uye.id, coin, "remove", 1)
                    if (gold > 0) await client.Economy.updateBalance(uye.id, gold, "remove", 0)

                    if (selectedItem.role && selectedItem.roleID) {
                        await uye.roles.add(selectedItem.roleID).catch(() => { })
                    }

                    let alınanÜrün = { Name: isim, Coin: coin, Type: tip, Gold: gold, Tarih: Date.now() }
                    if (tip == "badge") Users.updateOne({ _id: uye.id }, { $push: { "Badges": { Name: isim, Emoji: emoji } } }, { upsert: true }).catch(() => { })
                    await Users.updateOne({ _id: uye.id }, { $push: { "Inventory": alınanÜrün } }, { upsert: true })

                    sendLog({ guildID: message.guild.id, channelName: "magaza-log", content: `:tada: ${message.member} tarafından **${alınanÜrün.Name}** satın alındı. (\`${tarihsel(Date.now())}\`)`, type: "text" }).catch(() => { });

                    await i.followUp({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla **${isim}** satın alındı.`, flags: MessageFlags.Ephemeral }).catch(() => { })

                    view = "cats";
                    selectedCat = null;
                    selectedItem = null;
                    await msg.edit(buildV2(`${ayarlar.serverName} Mağaza`, headerText, [categoryMenu]));
                }
            } catch (err) {
                console.error("[SHOP_V2]", err);
                if (!i.replied && !i.deferred) {
                    i.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bir hata oluştu.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                }
            }
        })

    }
};


function applyText(canvas, text, defaultFontSize, width, font) {
    const ctx = canvas.getContext("2d");
    do {
        ctx.font = `${(defaultFontSize -= 1)}px ${font}`;
    } while (ctx.measureText(text).width > width);
    return ctx.font;
}