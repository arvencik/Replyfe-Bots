const { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, PermissionFlagsBits, ChannelType, MessageFlags } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const Custom = require('../../../../Global/Databases/Schemas/Others/Custom.List.Menu')

// Components-v2 Helper Functions
function createAddButton() {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId("ekle")
            .setLabel("Ekleme & Düzenleme")
            .setEmoji("Yellow")
            .setStyle(ButtonStyle.Success)
    );
}

function createMenuOptions(Data, message) {
    const options = [];
    for (const x of Data) {
        options.push(
            new StringSelectMenuOptionBuilder()
                .setLabel(x.Name)
                .setDescription(`${tarihsel(x.Date)} ${message.guild.members.cache.get(x.Author) ? `- ${message.guild.members.cache.get(x.Author).user.tag}` : ""}`)
                .setValue(x.Name)
        );
    }
    return options;
}

function createDeleteMenu(options) {
    return new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId("sil")
            .setPlaceholder("Aşağıdan silmek istediğiniz menüyü seçin!")
            .addOptions(options)
    );
}

function createSetupMenu(options) {
    return new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId("kur")
            .setPlaceholder("Aşağıdan oluşturmak istediğiniz menüyü seçin!")
            .addOptions(options)
    );
}

function createRoleSelectMenu(kurulcak, message) {
    const options = [];
    kurulcak.Roles.forEach(r => {
        const role = message.guild.roles.cache.get(r);
        options.push(
            new StringSelectMenuOptionBuilder()
                .setLabel(role ? role.name : "@Rol Bulunamadı!")
                .setValue(r)
                .setEmoji({ id: message.guild.emojiGöster(emojiler.Arrow)?.id || "wortexileri" })
        );
    });
    options.push(
        new StringSelectMenuOptionBuilder()
            .setLabel("Rol İstemiyorum")
            .setValue("rolsil")
            .setEmoji("Block")
    );

    return new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(kurulcak.Secret)
            .setPlaceholder(`${kurulcak.Name}`)
            .setOptions(options)
    );
}

function buildComponents(Data, message) {
    const addButton = createAddButton();

    if (!Data || Data.length === 0) {
        return [addButton];
    }

    const menuOptions = createMenuOptions(Data, message);
    const deleteMenu = createDeleteMenu(menuOptions);
    const setupMenu = createSetupMenu(menuOptions);

    return [addButton, deleteMenu, setupMenu];
}

module.exports = {
    Isim: "menü",
    Komut: ["menü-oluştur", "menu", "menu-olustur"],
    Kullanim: "etkinlik",
    Aciklama: "Belirlenen yetkilinin sunucu içerisinde ki bilgileri gösterir ve yükseltir düşürür.",
    Kategori: "kurucu",
    Extend: true,

    /**
    * @param {Client} client 
    */

    onLoad: async function (client) {
        client.on("interactionCreate", async (interaction) => {
            if (!interaction.isStringSelectMenu()) return;

            // Önce veritabanından bu customId'ye sahip menüyü bulalım
            let Data = await Custom.findOne({ Secret: interaction.customId });
            if (!Data) return;

            // Etkileşimi hemen defer edelim (3 saniye sınırını aşmamak için)
            // Bu sayede "Unknown interaction" hatasının önüne geçeriz
            await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => { });

            try {
                const member = interaction.member || await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
                if (!member) return await interaction.editReply({ content: "Üye bilgisi alınamadı." }).catch(() => { });

                let roles = Data.Roles || [];
                let selectedRoles = interaction.values.filter(id => id !== "rolsil");

                if (interaction.values.includes("rolsil")) {
                    try {
                        await member.roles.remove(roles, "Menü üzerinden rol temizleme");
                        return await interaction.editReply({ content: "Üzerinizdeki menüye ait tüm roller temizlendi." }).catch(() => { });
                    } catch (err) {
                        return await interaction.editReply({ content: "Roller temizlenirken bir hata oluştu. Muhtemelen rollerim yetersiz." }).catch(() => { });
                    }
                }

                // Yetki kontrolü
                if (Data.Access && Data.Access.length > 0) {
                    const hasAccess = Data.Access.some(r => member.roles.cache.has(r)) ||
                        member.permissions.has(PermissionFlagsBits.Administrator) ||
                        member.permissions.has(PermissionFlagsBits.ManageRoles);

                    if (!hasAccess) {
                        return await interaction.editReply({
                            content: `Bu seçenekleri seçmek için gerekli yetkiye sahip değilsiniz.`
                        }).catch(() => { });
                    }
                }

                // Rol güncelleme işlemi
                const me = interaction.guild.members.me;
                if (!me.permissions.has(PermissionFlagsBits.ManageRoles)) {
                    return await interaction.editReply({ content: "Rolleri yönetme yetkim bulunmadığı için işlem yapamıyorum." }).catch(() => { });
                }

                // Botun en üst rolünün pozisyonu
                const botHighestRole = me.roles.highest.position;

                // Seçilen rollerden botun gücünün yetmedikleri var mı?
                const problematicRoles = selectedRoles.filter(roleId => {
                    const role = interaction.guild.roles.cache.get(roleId);
                    return role && role.position >= botHighestRole;
                });

                if (problematicRoles.length > 0) {
                    return await interaction.editReply({ content: "Seçtiğiniz bazı rolleri vermeye yetkim (sıralamam) yetmiyor." }).catch(() => { });
                }

                // Önce eski rolleri çıkaralım (Botun gücü yettiklerini)
                const removableRoles = roles.filter(roleId => {
                    const role = interaction.guild.roles.cache.get(roleId);
                    return role && role.position < botHighestRole;
                });

                await member.roles.remove(removableRoles).catch(err => { console.error("Rol kaldırma hatası:", err); });

                if (selectedRoles.length > 0) {
                    await member.roles.add(selectedRoles).catch(err => {
                        console.error("Rol ekleme hatası:", err);
                        throw err;
                    });
                }

                await interaction.editReply({ content: "Rolleriniz başarıyla güncellendi." }).catch(() => { });
            } catch (err) {
                console.error("Menü rol işlemi hatası:", err);
                await interaction.editReply({ content: "İşlem sırasında bir hata oluştu veya yetkim yetersiz." }).catch(() => { });
            }
        })
    },

    /**
    * @param {Client} client 
    * @param {Message} message 
    * @param {Array<String>} args 
    */

    onRequest: async function (client, message, args) {
        let Data = await Custom.find({})
        const comp = buildComponents(Data, message)

        message.channel.send({
            embeds: [new genEmbed().setDescription(`**Merhaba!** ${message.member.user.tag} (${message.member}),
${ayarlar.serverName ? ayarlar.serverName : message.guild.name} sunucusuna ait olan rol seçim menüsü listesi aşağıda mevcut ekleme, düzenleme ve kaldırma işlemini buradan yapabilirsiniz. :tada: :tada: :tada: 

**Kullanım Koşulları!**
\` ❯ \` Sunucuda bir rol seçim menüsü oluşturmak istiyorsan aşağıda ki düğme yardımıyla ekleyebilirsin.
\` ❯ \` Ekleme işlemleri bittikten sonra anlık olarak kurulum işlemini tekrar bu panel üzerinden yapabilirsin.
\` ❯ \` Düzenleme işlemi yaparken tekrardan aşağıda ki düğmeye basarak, düzenlenmesini istediğiniz rol seçim menüsü ismini girerek tekrardan ayarlarını güncelleyebilirsiniz.`)], components: comp
        }).then(async (msg) => {
            const filter = i => i.user.id == message.member.id
            const collector = msg.createMessageComponentCollector({ filter: filter, errors: ["time"], time: 120000 })
            collector.on("collect", async (i) => {
                if (i.customId == "sil") {
                    await Custom.deleteOne({ Name: i.values })
                    i.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla **${i.values}** isimli rol seçim menüsü silindi.`, flags: MessageFlags.Ephemeral })
                    msg.delete().catch(err => { })
                    message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
                }
                if (i.customId == "kur") {
                    let kurulcak = await Custom.findOne({ Name: i.values })
                    if (kurulcak) {
                        const listMenu = createRoleSelectMenu(kurulcak, message)
                        message.channel.send({ content: `${kurulcak.Text}`, components: [listMenu] })
                        i.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla **${kurulcak.Name}** isimli rol seçim menüsü kuruldu.`, flags: MessageFlags.Ephemeral })
                        msg.delete().catch(err => { })
                        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
                    }
                }
                if (i.customId == "ekle") {
                    msg.delete().catch(err => { })
                    message.channel.send({
                        content: `:tada: **${ayarlar.serverName ? ayarlar.serverName : message.guild.name}**
Yeni bir rol seçim menüsü oluşturuluyor...`, embeds: [new genEmbed().setDescription(`
Rol Seçim Menüsü: \` Ayarlanmadı! \`
Açıklama: \` Ayarlanmadı! \`
Roller: \` Ayarlanmadı! \`

Yeni oluşturulmakta olan rol seçim menünüze bir isim belirleyin.`)]
                    }).then(async (isimbelirleme) => {
                        let rolSeçim = {
                            Name: String,
                            Roles: Array,
                            Text: String,
                            Date: Date.now(),
                            Secret: secretOluştur(10),
                            Author: message.member.id,
                        }
                        var filt = m => m.author.id == message.member.id
                        let collector = isimbelirleme.channel.createMessageCollector({ filter: filt, time: 60000, max: 1, errors: ["time"] })
                        collector.on("collect", async (m) => {
                            let mesaj = m.content
                            if (mesaj == "iptal" || mesaj == "ıptal") {
                                return isimbelirleme.edit({ content: null, embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} Başarıyla rol seçim menü oluşturma aracı iptal edildi.`)] }).then(x => {
                                    setTimeout(() => {
                                        isimbelirleme.delete().catch(err => { })
                                    }, 15000);
                                })
                            }
                            rolSeçim.Name = mesaj
                            message.channel.send({
                                content: `:tada: **${ayarlar.serverName ? ayarlar.serverName : message.guild.name}**
Yeni bir rol seçim menüsü oluşturuluyor...`, embeds: [new genEmbed().setDescription(`
Rol Seçim Menüsü: \`${rolSeçim.Name}\`
Açıklama: \` Ayarlanmadı! \`
Roller: \` Ayarlanmadı! \`

Yeni oluşturulmakta olan rol seçim menünüze bir açıklama belirtin. Örn: \`Aşağıda ki rollerden istediğiniz rolü alabilirsiniz!\``)]
                            })
                                .then(async (açıklamabelirleme) => {
                                    var filt = m => m.author.id == message.member.id
                                    let collector = açıklamabelirleme.channel.createMessageCollector({ filter: filt, time: 60000, max: 1, errors: ["time"] })
                                    collector.on("collect", async (m) => {
                                        let mesaj = m.content
                                        if (mesaj == "iptal" || mesaj == "ıptal") {
                                            return açıklamabelirleme.edit({ content: null, embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} Başarıyla rol seçim menü oluşturma aracı iptal edildi.`)] }).then(x => {
                                                setTimeout(() => {
                                                    açıklamabelirleme.delete().catch(err => { })
                                                }, 15000);
                                            })
                                        }
                                        rolSeçim.Text = m.content
                                        açıklamabelirleme.delete().catch(err => { })
                                        message.channel.send({
                                            content: `:tada: **${ayarlar.serverName ? ayarlar.serverName : message.guild.name}**
Yeni bir rol seçim menüsü oluşturuluyor...`, embeds: [new genEmbed().setDescription(`
Rol Seçim Menüsü: \`${rolSeçim.Name}\`
Açıklama: \`${rolSeçim.Text}\`
Roller: \` Ayarlanmadı! \`

Yeni oluşturulmakta olan rol seçim menünüzde listelenecek rolleri belirtin.`).setFooter({ text: `En az 3 tane, iconURL: en fazla 25 tane rol ekleyebilirsiniz.` })]
                                        }).then(async (rolbelirleme) => {
                                            var filt = m => m.author.id == message.member.id
                                            let collector = msg.channel.createMessageCollector({ filter: filt, time: 60000, max: 1, errors: ["time"] })
                                            collector.on("collect", async (m) => {
                                                let mesaj = m.content
                                                if (mesaj == "iptal" || mesaj == "ıptal") {
                                                    return rolbelirleme.edit({ content: null, embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} Başarıyla rol seçim menü oluşturma aracı iptal edildi.`)] }).then(x => {
                                                        setTimeout(() => {
                                                            rolbelirleme.delete().catch(err => { })
                                                        }, 15000);
                                                    })
                                                }
                                                rolbelirleme.delete().catch(err => { })
                                                let rolPushing = []
                                                if (m.mentions.roles.size >= 1) {
                                                    rolPushing = m.mentions.roles.map(role => role.id)
                                                } else {
                                                    let argss = m.content.split(" ");
                                                    argss = argss.splice(0)
                                                    let rolVerAbime = argss.filter(role => message.guild.roles.cache.some(role2 => role == role2.id))
                                                    rolPushing.push(...rolVerAbime)
                                                }
                                                rolSeçim.Roles = rolPushing
                                                message.channel.send({
                                                    embeds: [new genEmbed().setDescription(`
Rol Seçim Menüsü: \`${rolSeçim.Name}\`
Açıklama: \`${rolSeçim.Text}\`
Roller: ${rolSeçim.Roles.map(x => message.guild.roles.cache.get(x)).join(", ")}

${message.guild.emojiGöster(emojiler.Onay)} Başarıyla **${rolSeçim.Name}** isimli rol seçim menüsü \`${tarihsel(Date.now())}\` tarihinde oluşturuldu.`)]
                                                }).then(async (oluşturuldu) => {
                                                    message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
                                                    let secretKodu = secretOluştur(10)
                                                    await Custom.updateOne({ Name: rolSeçim.Name }, { $set: { "Text": rolSeçim.Text, "Roles": rolSeçim.Roles, "Date": Date.now(), Secret: secretKodu, "Author": message.member.id, } }, { upsert: true })

                                                })
                                            })
                                        })
                                    })
                                })
                            isimbelirleme.delete().catch(err => { })


                        })

                    })

                }
            })

        })

    }
};



function secretOluştur(length) {
    var result = '';
    var characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    var charactersLength = characters.length;
    for (var i = 0; i < length; i++) {
        result += characters.charAt(Math.floor(Math.random() * charactersLength));
    }
    return result;
}