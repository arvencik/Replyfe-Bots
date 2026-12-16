const {
    ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize,
    MediaGalleryBuilder, MediaGalleryItemBuilder, MessageFlags
} = require("discord.js");

/**
 * Oyun mesajları için tek parça Components V2 kartı.
 * Sıra: başlık → görsel → metin → alt bilgi → kontroller
 * image: "attachment://dosya.gif" veya https URL
 */
function buildCard({ title, body, footer, color, image, controls = [] }) {
    const container = new ContainerBuilder();
    if (color != null) container.setAccentColor(color);

    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ${title}`));

    if (image) {
        container.addMediaGalleryComponents(
            new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(image))
        );
    }

    const text = Array.isArray(body) ? body.join('\n') : body;
    if (text && text.trim()) container.addTextDisplayComponents(new TextDisplayBuilder().setContent(text.slice(0, 3900)));

    if (footer) {
        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${footer}`));
    }

    if (controls.length) {
        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(!footer));
        container.addActionRowComponents(...controls);
    }

    return { components: [container], flags: MessageFlags.IsComponentsV2 };
}

/** İlk kart mesajını gönderir. */
async function replyCard(message, card) {
    const sent = await message.reply(buildCard(card));
    sent._cv2Card = { ...card };
    return sent;
}

/**
 * Kart mesajını düzenler. `file` verilirse (AttachmentBuilder) eski ekler silinip kartın görseli olur.
 * Yüklenen görselin URL'si saklanır, böylece sonraki dosyasız düzenlemelerde görsel kaybolmaz.
 */
async function editCard(message, card, file = null) {
    const payload = { ...buildCard(file ? { ...card, image: `attachment://${file.name}` } : card) };
    if (file) { payload.files = [file]; payload.attachments = []; }
    else if (!card.image) { payload.files = []; payload.attachments = []; }

    const edited = await message.edit(payload).catch(err => { console.error("[CV2Card] Kart düzenlenemedi:", err?.message || err); return null; });
    if (!edited) return null;

    const image = file ? (edited.attachments.find(a => a.name === file.name)?.url || null) : (card.image || null);
    message._cv2Card = { ...card, image };
    return edited;
}

/** Son kartı kontroller olmadan yeniden çizer (collector bitince). */
async function stripControls(message) {
    const last = message._cv2Card;
    if (!last) return null;
    return editCard(message, { ...last, controls: [] });
}

module.exports = { buildCard, replyCard, editCard, stripControls };
