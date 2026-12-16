const { Client, Message, EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize } = require("discord.js");
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const MAZERET = require('../../../../Global/Databases/Schemas/Plugins/Client.Guilds.Mazeret');

module.exports = {
    Isim: "mazaretbildir",
    Komut: ["mazaretbildir", "mb"],
    Kullanim: "mazaretbildir",
    Aciklama: "Toplantı öncesi mazeret bildirimi yapar.",
    Kategori: "kurucu",
    Extend: true,
    onLoad: function (client) {
        client.on("interactionCreate", async interaction => {
            if (interaction.isButton() && interaction.customId === "mazaretButton") {
                const modal = new ModalBuilder()
                    .setCustomId("mazaretModal")
                    .setTitle("Mazeret Bildirimi")
                    .addComponents(
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder()
                                .setCustomId("mazaretDetay")
                                .setLabel("Mazeret Detaylarınız")
                                .setStyle(TextInputStyle.Paragraph)
                                .setPlaceholder("Lütfen mazeretinizi detaylıca açıklayın.")
                                .setRequired(true)
                        )
                    );
                await interaction.showModal(modal);
            }
            if (interaction.isModalSubmit() && interaction.customId === "mazaretModal") {
                const mazeretDetay = interaction.fields.getTextInputValue("mazaretDetay");
                const logChannel = client.channels.cache.find(ch => ch.name === "mazaret-log");

                // Ayarları çek
                let Data = await GUILDS_SETTINGS.findOne({ _id: 1 });
                const roller = Data?.Ayarlar || {};

                // Kullanıcıyı al
                const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
                if (!member) {
                    return interaction.reply({ content: "Kullanıcı bulunamadı!", flags: MessageFlags.Ephemeral });
                }

                // Kontrol 1: Zaten mazeretli rolü varsa başvuru atamasın
                if (roller.mazeretliRolü && member.roles.cache.has(roller.mazeretliRolü)) {
                    return interaction.reply({ content: "Zaten mazeretli rolüne sahipsiniz. Tekrar başvuru yapamazsınız!", flags: MessageFlags.Ephemeral });
                }

                // Kontrol 2: Beklemede olan bir başvurusu varsa tekrar atamasın (MongoDB'den kontrol)
                const mazeretData = await MAZERET.findOne({ _id: interaction.user.id, guildID: interaction.guild.id });
                if (mazeretData && mazeretData.applications && Array.isArray(mazeretData.applications) && mazeretData.applications.length > 0) {
                    const pendingApplication = mazeretData.applications.find(app => app.status === "beklemede");
                    if (pendingApplication) {
                        return interaction.reply({ content: "Zaten beklemede olan bir mazeret başvurunuz bulunmaktadır. Lütfen mevcut başvurunuzun sonuçlanmasını bekleyin!", flags: MessageFlags.Ephemeral });
                    }
                }

                const randomColor = Math.floor(Math.random() * 0xFFFFFF);

                // Emoji helper fonksiyonu
                const getEmojiForButton = (emojiValue) => {
                    if (!emojiValue) return null;
                    const emoji = interaction.guild.emojiGöster(emojiValue);
                    if (!emoji) return null;
                    if (typeof emoji === 'string') {
                        const match = emoji.match(/:(\d+)>/);
                        if (match) return { id: match[1] };
                        if (/^\d+$/.test(emoji)) return { id: emoji };
                        return emoji;
                    }
                    if (typeof emoji === 'object' && emoji.id) return { id: emoji.id };
                    if (typeof emoji === 'object' && emoji.name) return { name: emoji.name };
                    return null;
                };

                // Emojileri _emojis.json'dan çek
                const onayEmojiObj = getEmojiForButton(emojiler?.Onay);
                const iptalEmojiObj = getEmojiForButton(emojiler?.Iptal);

                // Embed için emoji string'leri
                const onayEmojiStr = interaction.guild.emojiGöster(emojiler?.Onay) || "✅";
                const iptalEmojiStr = interaction.guild.emojiGöster(emojiler?.Iptal) || "❌";
                const onayEmojiStrFinal = typeof onayEmojiStr === 'string' ? onayEmojiStr : onayEmojiStr.toString();
                const iptalEmojiStrFinal = typeof iptalEmojiStr === 'string' ? iptalEmojiStr : iptalEmojiStr.toString();

                // Unique ID için timestamp kullan
                const uniqueId = Date.now().toString();

                const logEmbed = new EmbedBuilder()
                    .setTitle(`${interaction.guild.emojiGöster("wortex_resp") || ""} Yeni Mazeret Bildirimi`)
                    .setDescription(`**Mazeret Detayları:**\n${mazeretDetay}`)
                    .setImage("https://cdn.discordapp.com/attachments/996903857084960778/1220468372697907370/x.gif")
                    .addFields(
                        { name: "Bildirilen Kullanıcı", value: `<@${interaction.user.id}>`, inline: true },
                        { name: "Yetkili Seçimi", value: `Yönetim ekibi tarafından değerlendirilecek`, inline: true },
                        { name: "Sunucu", value: `${interaction.guild.name}`, inline: true },
                        { name: "Durum", value: "🟡 Beklemede", inline: false }
                    )
                    .setColor(randomColor)
                    .setTimestamp()
                    .setFooter({ text: `Mazeret Bildirimi Log | ID: ${uniqueId}` });

                // Onayla ve Reddet butonları
                const onaylaButton = new ButtonBuilder()
                    .setCustomId(`mazaret_onayla_${uniqueId}_${interaction.user.id}`)
                    .setLabel("Onayla")
                    .setStyle(ButtonStyle.Success);
                if (onayEmojiObj) onaylaButton.setEmoji(onayEmojiObj);

                const reddetButton = new ButtonBuilder()
                    .setCustomId(`mazaret_reddet_${uniqueId}_${interaction.user.id}`)
                    .setLabel("Reddet")
                    .setStyle(ButtonStyle.Danger);
                if (iptalEmojiObj) reddetButton.setEmoji(iptalEmojiObj);

                const buttonRow = new ActionRowBuilder().addComponents(onaylaButton, reddetButton);

                // Mazeret sorumlusu ve kurucu rolleri etiketle
                let roleMentions = [];
                if (roller.mazeretSorumlusu && Array.isArray(roller.mazeretSorumlusu)) {
                    roller.mazeretSorumlusu.forEach(roleId => {
                        const role = interaction.guild.roles.cache.get(roleId);
                        if (role) roleMentions.push(`<@&${roleId}>`);
                    });
                }
                if (roller.kurucuRolleri && Array.isArray(roller.kurucuRolleri)) {
                    roller.kurucuRolleri.forEach(roleId => {
                        const role = interaction.guild.roles.cache.get(roleId);
                        if (role) roleMentions.push(`<@&${roleId}>`);
                    });
                }
                const roleMention = roleMentions.join(' ');

                if (logChannel) {
                    await logChannel.send({ content: roleMention || '', embeds: [logEmbed], components: [buttonRow] });
                }
                await interaction.reply({ content: "Mazeret bildiriminiz başarıyla gönderildi!", flags: MessageFlags.Ephemeral });
            }

            // Onayla/Reddet buton işlemleri
            if (interaction.isButton() && (interaction.customId.startsWith("mazaret_onayla_") || interaction.customId.startsWith("mazaret_reddet_")) && !interaction.customId.endsWith("_disabled")) {
                // Ayarları çek
                let Data = await GUILDS_SETTINGS.findOne({ _id: 1 });
                const roller = Data?.Ayarlar || {};

                // Yetki kontrolü - Kurucu, Mazeret Sorumlusu rolü veya Administrator yetkisi
                const hasPermission = interaction.member.permissions.has("Administrator") ||
                    (roller.kurucuRolleri && Array.isArray(roller.kurucuRolleri) &&
                        roller.kurucuRolleri.some(rol => interaction.member.roles.cache.has(rol))) ||
                    (roller.mazeretSorumlusu && Array.isArray(roller.mazeretSorumlusu) &&
                        roller.mazeretSorumlusu.some(rol => interaction.member.roles.cache.has(rol)));

                if (!hasPermission) {
                    return interaction.reply({ content: "Bu işlemi yapmak için yetkiniz yok!", flags: MessageFlags.Ephemeral });
                }

                const parts = interaction.customId.split("_");
                const action = parts[1]; // "onayla" veya "reddet"
                const uniqueId = parts[2];
                const userId = parts[3];

                // Mesajı al
                const message = interaction.message;
                const embed = message.embeds[0];

                if (!embed || !embed.fields) {
                    return interaction.reply({ content: "Mesaj bulunamadı!", flags: MessageFlags.Ephemeral });
                }

                // Mesaj zaten işlenmiş mi kontrol et
                const durumField = embed.fields.find(f => f.name === "Durum");
                if (durumField && (durumField.value.includes("✅") || durumField.value.includes("❌"))) {
                    return interaction.reply({ content: "Bu mazeret bildirimi zaten işlenmiş!", flags: MessageFlags.Ephemeral });
                }

                // Kullanıcıyı al
                const member = await interaction.guild.members.fetch(userId).catch(() => null);
                if (!member) {
                    return interaction.reply({ content: "Kullanıcı bulunamadı!", flags: MessageFlags.Ephemeral });
                }

                // Yeni embed oluştur
                const newEmbed = EmbedBuilder.from(embed);

                // Emoji helper fonksiyonu
                const getEmojiForButton = (emojiValue) => {
                    if (!emojiValue) return null;
                    const emoji = interaction.guild.emojiGöster(emojiValue);
                    if (!emoji) return null;
                    if (typeof emoji === 'string') {
                        const match = emoji.match(/:(\d+)>/);
                        if (match) return { id: match[1] };
                        if (/^\d+$/.test(emoji)) return { id: emoji };
                        return emoji;
                    }
                    if (typeof emoji === 'object' && emoji.id) return { id: emoji.id };
                    if (typeof emoji === 'object' && emoji.name) return { name: emoji.name };
                    return null;
                };

                // Emojileri _emojis.json'dan çek
                const onayEmojiObj = getEmojiForButton(emojiler?.Onay);
                const iptalEmojiObj = getEmojiForButton(emojiler?.Iptal);

                // Embed için emoji string'leri
                const onayEmojiStr = interaction.guild.emojiGöster(emojiler?.Onay) || "✅";
                const iptalEmojiStr = interaction.guild.emojiGöster(emojiler?.Iptal) || "❌";
                const onayEmojiStrFinal = typeof onayEmojiStr === 'string' ? onayEmojiStr : onayEmojiStr.toString();
                const iptalEmojiStrFinal = typeof iptalEmojiStr === 'string' ? iptalEmojiStr : iptalEmojiStr.toString();

                // Durum field'ını güncelle
                const durumIndex = newEmbed.data.fields.findIndex(f => f.name === "Durum");
                if (durumIndex !== -1) {
                    if (action === "onayla") {
                        newEmbed.data.fields[durumIndex].value = `${onayEmojiStrFinal} Onaylandı - <@${interaction.user.id}> tarafından`;
                        newEmbed.setColor(0x00FF00); // Yeşil renk

                        // MongoDB'yi güncelle
                        await MAZERET.updateOne(
                            { _id: userId, guildID: interaction.guild.id, "applications.uniqueId": uniqueId },
                            {
                                $set: {
                                    "applications.$.status": "onaylandı",
                                    "applications.$.processedBy": interaction.user.id,
                                    "applications.$.processedDate": new Date()
                                }
                            }
                        );

                        // Mazeretli rolü ver
                        if (roller.mazeretliRolü) {
                            const mazeretliRol = interaction.guild.roles.cache.get(roller.mazeretliRolü);
                            if (mazeretliRol) {
                                await member.roles.add(mazeretliRol).catch(err => {
                                    console.error("Mazeretli rolü verilirken hata:", err);
                                });
                            }
                        }
                    } else {
                        newEmbed.data.fields[durumIndex].value = `${iptalEmojiStrFinal} Reddedildi - <@${interaction.user.id}> tarafından`;
                        newEmbed.setColor(0xFF0000); // Kırmızı renk

                        // MongoDB'yi güncelle
                        await MAZERET.updateOne(
                            { _id: userId, guildID: interaction.guild.id, "applications.uniqueId": uniqueId },
                            {
                                $set: {
                                    "applications.$.status": "reddedildi",
                                    "applications.$.processedBy": interaction.user.id,
                                    "applications.$.processedDate": new Date()
                                }
                            }
                        );
                    }
                }

                // Footer'a işleyen kişiyi ekle
                newEmbed.setFooter({ text: `Mazeret Bildirimi Log | ID: ${uniqueId} | İşleyen: ${interaction.user.tag}` });

                // Butonları deaktif et
                const disabledOnaylaButton = new ButtonBuilder()
                    .setCustomId(`mazaret_onayla_${uniqueId}_${userId}_disabled`)
                    .setLabel("Onayla")
                    .setStyle(ButtonStyle.Success)
                    .setDisabled(true);
                if (onayEmojiObj) disabledOnaylaButton.setEmoji(onayEmojiObj);

                const disabledReddetButton = new ButtonBuilder()
                    .setCustomId(`mazaret_reddet_${uniqueId}_${userId}_disabled`)
                    .setLabel("Reddet")
                    .setStyle(ButtonStyle.Danger)
                    .setDisabled(true);
                if (iptalEmojiObj) disabledReddetButton.setEmoji(iptalEmojiObj);

                const disabledRow = new ActionRowBuilder().addComponents(disabledOnaylaButton, disabledReddetButton);

                // Mesajı güncelle
                await interaction.update({ embeds: [newEmbed], components: [disabledRow] });
            }
        });
    },
    onRequest: async function (client, message, args) {
        const textContent = `**${appEmoji("wortex")} ${message.guild.name} MAZERET BİLDİRİMİ** ${appEmoji("wortex")} 

Toplantı öncesi mazeretlerinizi bildirmek için lütfen aşağıdaki **"Mazeret Bildir"** butonuna tıklayınız.

Eğer toplantıya katılamayacaksanız, mazeretinizi bildirerek yönetim ekibimizin konuyu değerlendirmesini sağlayabilirsiniz.

Yetkili seçimi yönetim ekibi tarafından yapılacaktır.

Saygılarımızla,
${message.guild.name} Yönetim Ekibi`;

        const button = new ButtonBuilder()
            .setCustomId("mazaretButton")
            .setLabel("Mazeret Bildir")
            .setStyle(ButtonStyle.Danger)
            .setEmoji(message.guild.emojiGöster(emojiler.Arrow)?.id || "wortexileri");

        const row = new ActionRowBuilder().addComponents(button);

        const components = [
            new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(textContent)
                )
                .addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                )
                .addActionRowComponents(row)
        ];

        await message.channel.send({
            components: components,
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });
    }
};
