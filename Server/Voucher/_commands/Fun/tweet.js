const { createCanvas, loadImage } = require('canvas');
const { AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ModalBuilder, TextInputBuilder, TextInputStyle } = require("discord.js");
const mongoose = require("mongoose");

const tweetSchema = new mongoose.Schema({
    _id: String,
    userId: String,
    text: String,
    guildName: String,
    postDate: Date,
    lastInteraction: Date,
    lastInteractionWho: String,
    lastInteractionAction: String,
    userLikes: { type: [String], default: [] },
    userDislikes: { type: [String], default: [] },
    userRetweets: { type: [String], default: [] }
});
const Tweet = mongoose.models.Tweet || mongoose.model('Tweet', tweetSchema, 'Tweets');

const BANNED_WORDS = [
    'amk', 'aq', 'amq', 'amına', 'amina', 'ananı', 'anani', 'orospu', 'oruspu', 'piç', 'pic',
    'siktir', 'sikeyim', 'sikerim', 'sikik', 'sikim', 'yarrak', 'yarrак', 'yarak',
    'göt', 'got', 'götün', 'gotun', 'taşak', 'tasak', 'pezevenk',
    'kahpe', 'ibne', 'gavat', 'döl', 'dol', 'meme', 'amcık', 'amcik',
    'skim', 'skm', 'skrm', 'sktrr', 'orspcu', 'orspu', 'oç', 'oc',
    'a.q', 'a.m.k', 's.ktir', 'am1na', 'anan1', 'p1ç'
];

function containsProfanity(text) {
    const normalized = text.toLowerCase()
        .replace(/[.,\-_*!?@#$%^&(){}\[\]|/\\<>:;'"~`]/g, '')
        .replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/0/g, 'o');
    const words = normalized.split(/\s+/);
    return words.some(w => BANNED_WORDS.some(b => w.includes(b)));
}

function wrapText(ctx, text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let currentLine = '';
    for (const word of words) {
        if (ctx.measureText(word).width > maxWidth) {
            if (currentLine) {
                lines.push(currentLine);
                currentLine = '';
            }
            let chunk = '';
            for (const ch of word) {
                if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
                    lines.push(chunk);
                    chunk = ch;
                } else {
                    chunk += ch;
                }
            }
            currentLine = chunk;
        } else {
            const testLine = currentLine ? `${currentLine} ${word}` : word;
            if (ctx.measureText(testLine).width > maxWidth && currentLine) {
                lines.push(currentLine);
                currentLine = word;
            } else {
                currentLine = testLine;
            }
        }
    }
    if (currentLine) lines.push(currentLine);
    return lines;
}

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function drawHeart(ctx, x, y, size, filled) {
    const s = size / 16;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + 8 * s, y + 14 * s);
    ctx.bezierCurveTo(x + 13 * s, y + 10 * s, x + 16 * s, y + 6 * s, x + 16 * s, y + 4.5 * s);
    ctx.bezierCurveTo(x + 16 * s, y + 2 * s, x + 14 * s, y, x + 12 * s, y);
    ctx.bezierCurveTo(x + 10.5 * s, y, x + 9 * s, y + 1 * s, x + 8 * s, y + 2.5 * s);
    ctx.bezierCurveTo(x + 7 * s, y + 1 * s, x + 5.5 * s, y, x + 4 * s, y);
    ctx.bezierCurveTo(x + 2 * s, y, x, y + 2 * s, x, y + 4.5 * s);
    ctx.bezierCurveTo(x, y + 6 * s, x + 3 * s, y + 10 * s, x + 8 * s, y + 14 * s);
    ctx.closePath();
    if (filled) {
        ctx.fillStyle = '#F91880';
        ctx.fill();
    } else {
        ctx.strokeStyle = '#71767B';
        ctx.lineWidth = 1.5;
        ctx.stroke();
    }
    ctx.restore();
}

function drawRetweetArrows(ctx, x, y, size, active) {
    const s = size / 16;
    ctx.save();
    ctx.strokeStyle = active ? '#00BA7C' : '#71767B';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 1 * s, y + 5 * s);
    ctx.lineTo(x + 12 * s, y + 5 * s);
    ctx.lineTo(x + 9 * s, y + 2 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 15 * s, y + 11 * s);
    ctx.lineTo(x + 4 * s, y + 11 * s);
    ctx.lineTo(x + 7 * s, y + 14 * s);
    ctx.stroke();
    ctx.restore();
}

function drawComment(ctx, x, y, size) {
    const s = size / 16;
    ctx.save();
    ctx.strokeStyle = '#71767B';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 8 * s, y + 14 * s);
    ctx.lineTo(x + 4 * s, y + 11 * s);
    ctx.bezierCurveTo(x + 1 * s, y + 9.5 * s, x, y + 7 * s, x, y + 5 * s);
    ctx.bezierCurveTo(x, y + 2 * s, x + 3.5 * s, y, x + 8 * s, y);
    ctx.bezierCurveTo(x + 12.5 * s, y, x + 16 * s, y + 2 * s, x + 16 * s, y + 5 * s);
    ctx.bezierCurveTo(x + 16 * s, y + 7 * s, x + 15 * s, y + 9.5 * s, x + 12 * s, y + 11 * s);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
}

function drawBrokenHeart(ctx, x, y, size, filled) {
    const s = size / 16;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + 8 * s, y + 14 * s);
    ctx.bezierCurveTo(x + 3 * s, y + 10 * s, x, y + 6 * s, x, y + 4.5 * s);
    ctx.bezierCurveTo(x, y + 2 * s, x + 2 * s, y, x + 4 * s, y);
    ctx.bezierCurveTo(x + 5.5 * s, y, x + 7 * s, y + 1 * s, x + 8 * s, y + 2.5 * s);
    ctx.lineTo(x + 6.5 * s, y + 6 * s);
    ctx.lineTo(x + 9.5 * s, y + 9 * s);
    ctx.closePath();
    if (filled) { ctx.fillStyle = '#F4212E'; ctx.fill(); }
    else { ctx.strokeStyle = '#71767B'; ctx.lineWidth = 1.5; ctx.stroke(); }
    ctx.beginPath();
    ctx.moveTo(x + 8 * s, y + 14 * s);
    ctx.bezierCurveTo(x + 13 * s, y + 10 * s, x + 16 * s, y + 6 * s, x + 16 * s, y + 4.5 * s);
    ctx.bezierCurveTo(x + 16 * s, y + 2 * s, x + 14 * s, y, x + 12 * s, y);
    ctx.bezierCurveTo(x + 10.5 * s, y, x + 9 * s, y + 1 * s, x + 8 * s, y + 2.5 * s);
    ctx.lineTo(x + 9.5 * s, y + 6 * s);
    ctx.lineTo(x + 6.5 * s, y + 9 * s);
    ctx.closePath();
    if (filled) { ctx.fillStyle = '#F4212E'; ctx.fill(); }
    else { ctx.strokeStyle = '#71767B'; ctx.lineWidth = 1.5; ctx.stroke(); }
    ctx.beginPath();
    ctx.moveTo(x + 8 * s, y + 2.5 * s);
    ctx.lineTo(x + 6.5 * s, y + 6 * s);
    ctx.lineTo(x + 9.5 * s, y + 9 * s);
    ctx.lineTo(x + 8 * s, y + 14 * s);
    ctx.strokeStyle = filled ? '#15202B' : '#71767B';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
}

async function generateTweetCanvas(avatarURL, username, displayName, text, likes, retweets, dislikes, postDate, lastInteractionInfo, guildName) {
    const cardWidth = 550;
    const pad = 22;
    const avatarSize = 48;
    const gap = 14;
    const iconRowH = 40;
    const textMaxWidth = cardWidth - pad * 2;

    const tmp = createCanvas(1, 1);
    const tmpCtx = tmp.getContext('2d');
    tmpCtx.font = '18px Arial';
    const lines = wrapText(tmpCtx, text, textMaxWidth);
    const lineHeight = 26;
    const textBlockH = lines.length * lineHeight;

    const avatarAreaH = avatarSize + 16;
    const textAreaH = textBlockH + 16;
    const dateH = 32;
    const cardHeight = pad + avatarAreaH + textAreaH + dateH + iconRowH + pad;

    const canvas = createCanvas(cardWidth, cardHeight);
    const ctx = canvas.getContext('2d');

    roundRect(ctx, 0, 0, cardWidth, cardHeight, 16);
    ctx.fillStyle = '#15202B';
    ctx.fill();

    roundRect(ctx, 0, 0, cardWidth, cardHeight, 16);
    ctx.strokeStyle = '#38444D';
    ctx.lineWidth = 1;
    ctx.stroke();

    const avX = pad;
    const avY = pad;
    const avatar = await loadImage(avatarURL);

    ctx.save();
    ctx.beginPath();
    ctx.arc(avX + avatarSize / 2, avY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(avatar, avX, avY, avatarSize, avatarSize);
    ctx.restore();

    ctx.beginPath();
    ctx.arc(avX + avatarSize / 2, avY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
    ctx.strokeStyle = '#38444D';
    ctx.lineWidth = 2;
    ctx.stroke();

    const nameX = avX + avatarSize + gap;
    const nameBaseY = avY + avatarSize / 2;

    ctx.font = 'bold 15px Arial';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(displayName, nameX, nameBaseY - 9);

    const uW = ctx.measureText(displayName).width;
    const tikCx = nameX + uW + 12;
    const tikCy = nameBaseY - 9;
    ctx.fillStyle = '#1D9BF0';
    ctx.beginPath();
    ctx.arc(tikCx, tikCy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(tikCx - 3, tikCy);
    ctx.lineTo(tikCx - 0.5, tikCy + 2.5);
    ctx.lineTo(tikCx + 3.5, tikCy - 2.5);
    ctx.stroke();

    ctx.font = '13px Arial';
    ctx.fillStyle = '#8899A6';
    ctx.textBaseline = 'middle';
    ctx.fillText(`@${username}`, nameX, nameBaseY + 10);

    ctx.save();
    ctx.font = 'bold 13px Arial';
    ctx.fillStyle = '#8899A6';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(guildName || 'X', cardWidth - pad, pad + 4);
    ctx.restore();

    const textStartY = pad + avatarAreaH;
    ctx.font = '18px Arial';
    ctx.fillStyle = '#E7E9EA';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    lines.forEach((line, i) => {
        ctx.fillText(line, pad, textStartY + i * lineHeight);
    });

    const sep1Y = textStartY + textBlockH + 12;
    ctx.strokeStyle = '#38444D';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(pad, sep1Y);
    ctx.lineTo(cardWidth - pad, sep1Y);
    ctx.stroke();

    const aylar = ['Oca', 'Sub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Agu', 'Eyl', 'Eki', 'Kas', 'Ara'];
    const fmtDate = (d) => {
        const hStr = d.getHours().toString().padStart(2, '0');
        const mStr = d.getMinutes().toString().padStart(2, '0');
        return `${hStr}:${mStr} · ${d.getDate()} ${aylar[d.getMonth()]} ${d.getFullYear()}`;
    };

    ctx.font = '12px Arial';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8899A6';
    ctx.fillText(fmtDate(postDate), pad, sep1Y + dateH / 2);

    if (lastInteractionInfo && lastInteractionInfo.date) {
        ctx.textAlign = 'right';
        ctx.fillStyle = '#71767B';
        const actionText = lastInteractionInfo.action || '';
        const whoText = lastInteractionInfo.who || '';
        const dateStr = fmtDate(lastInteractionInfo.date);
        ctx.fillText(`${whoText} ${actionText} · ${dateStr}`, cardWidth - pad, sep1Y + dateH / 2);
    }

    const sep2Y = sep1Y + dateH;
    ctx.strokeStyle = '#38444D';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(pad, sep2Y);
    ctx.lineTo(cardWidth - pad, sep2Y);
    ctx.stroke();

    const iconY = sep2Y + 10;
    const iconSize = 16;
    const usableW = cardWidth - pad * 2;
    const colW = usableW / 3;

    ctx.font = '13px Arial';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    drawHeart(ctx, pad + 4, iconY + 1, iconSize, likes > 0);
    ctx.fillStyle = likes > 0 ? '#F91880' : '#71767B';
    ctx.fillText(String(likes), pad + iconSize + 10, iconY + iconSize / 2);

    drawBrokenHeart(ctx, pad + colW + 4, iconY + 1, iconSize, dislikes > 0);
    ctx.fillStyle = dislikes > 0 ? '#F4212E' : '#71767B';
    ctx.fillText(String(dislikes), pad + colW + iconSize + 10, iconY + iconSize / 2);

    drawRetweetArrows(ctx, pad + colW * 2 + 4, iconY, iconSize, retweets > 0);
    ctx.fillStyle = retweets > 0 ? '#00BA7C' : '#71767B';
    ctx.fillText(String(retweets), pad + colW * 2 + iconSize + 10, iconY + iconSize / 2);

    return canvas.toBuffer();
}

function buildRow(likeCount, dislikeCount, retweetCount) {
    return new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('tweet_like')
                .setLabel(`Like ${likeCount}`)
                .setEmoji("kalp")
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId('tweet_dislike')
                .setLabel(`Dislike ${dislikeCount}`)
                .setEmoji("face")
                .setStyle(ButtonStyle.Danger),
            new ButtonBuilder()
                .setCustomId('tweet_retweet')
                .setLabel(`Retweet ${retweetCount}`)
                .setEmoji("WortexMessage")
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId('tweet_open_modal')
                .setLabel('Tweetle')
                .setStyle(ButtonStyle.Primary)
                .setEmoji("Linked")
        );
}

async function handleTweetInteraction(i) {
    if (i.customId === 'tweet_open_modal') {
        const member = i.member;
        const user = member.user;
        const isOwner = [i.guild?.ownerId, process.env.BOT_OWNER_ID].includes(user.id);
        const isAdmin = member.permissions.has('Administrator');
        const testerIds = (process.env.TESTER_IDS || '').split(',').filter(Boolean);
        const isTester = testerIds.includes(user.id);
        if (!isOwner && !isAdmin && !isTester) {
            const now = new Date();
            const todayStr = now.toISOString().slice(0, 10);
            const limitDoc = await TweetLimit.findOne({ userId: user.id });
            if (limitDoc && limitDoc.lastTweetDate === todayStr) {
                const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
                const diffMs = tomorrow - now;
                const diffH = Math.floor(diffMs / (1000 * 60 * 60));
                const diffM = Math.floor((diffMs / (1000 * 60)) % 60);
                let kalan = '';
                if (diffH > 0) kalan += `${diffH} saat `;
                kalan += `${diffM} dakika`;
                await i.reply({ content: `Günlük tweet hakkınızı kullandınız. Kalan süre: **${kalan}**`, flags: MessageFlags.Ephemeral });
                return;
            }
        }
        const modal = new ModalBuilder()
            .setCustomId('tweet_modal')
            .setTitle('Tweet Oluştur');
        const textInput = new TextInputBuilder()
            .setCustomId('tweet_text_input')
            .setLabel('Tweet metnini yazın (max 60 kelime)')
            .setStyle(TextInputStyle.Paragraph)
            .setMaxLength(60)
            .setRequired(true)
            .setPlaceholder('Ne düşünüyorsun?');
        modal.addComponents(new ActionRowBuilder().addComponents(textInput));
        await i.showModal(modal);
        return;
    }

    if (i.customId === 'tweet_retweet') {
        const td = await Tweet.findById(i.message.id);
        if (!td) {
            await i.reply({ content: 'Bu tweet verisi bulunamadı.', flags: MessageFlags.Ephemeral }).catch(() => {});
            return;
        }

        let avatarURL, username, displayName;
        if (td.userId && i.guild) {
            try {
                const authorMember = await i.guild.members.fetch(td.userId);
                const authorUser = authorMember.user;
                avatarURL = authorUser.displayAvatarURL({ extension: 'png', forceStatic: true, size: 128 });
                username = authorUser.globalName || authorUser.username;
                displayName = authorMember.nickname || authorUser.username || authorUser.globalName;
            } catch (_) { avatarURL = null; username = 'Bilinmeyen'; displayName = 'Bilinmeyen'; }
        } else { avatarURL = null; username = 'Bilinmeyen'; displayName = 'Bilinmeyen'; }

        const retweets = new Set(td.userRetweets);
        let actionText = '';
        if (retweets.has(i.user.id)) {
            retweets.delete(i.user.id);
            actionText = 'retweet kaldırdı';
            await i.reply({ content: `**${username}** adlı kullanıcının tweetinden retweetinizi kaldırdınız.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
        } else {
            retweets.add(i.user.id);
            actionText = 'retweetledi';
            await i.reply({ content: `**${username}** adlı kullanıcının tweetini retweetlediniz.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
        }
        td.userRetweets = [...retweets];
        td.lastInteraction = new Date();
        td.lastInteractionWho = i.user.username;
        td.lastInteractionAction = actionText;
        await td.save();

        const likeCount = td.userLikes.length;
        const dislikeCount = td.userDislikes.length;
        const retweetCount = retweets.size;
        const lastInfo = {
            date: td.lastInteraction,
            who: td.lastInteractionWho || '',
            action: td.lastInteractionAction || ''
        };

        if (!avatarURL) avatarURL = `https://cdn.discordapp.com/embed/avatars/0.png`;
        const newBuf = await generateTweetCanvas(
            avatarURL, username, displayName, td.text,
            likeCount, retweetCount, dislikeCount,
            td.postDate, lastInfo, td.guildName || i.guild?.name || ''
        );
        const newAttachment = new AttachmentBuilder(newBuf, { name: 'tweet.png' });
        await i.message.edit({ files: [newAttachment], components: [buildRow(likeCount, dislikeCount, retweetCount)], allowedMentions: { parse: [] } }).catch(() => {});
        return;
    }

    const isNormalTweet = i.isModalSubmit && i.isModalSubmit() && i.customId === 'tweet_modal';
    if (isNormalTweet) {
        const text = i.fields.getTextInputValue('tweet_text_input');
        if (!text || text.length > 280) {
            await i.reply({ content: 'Tweet metni 1-280 karakter olmalıdır.', flags: MessageFlags.Ephemeral }).catch(() => {});
            return;
        }

        const wordCount = text.trim().split(/\s+/).length;
        if (wordCount > 60) {
            await i.reply({ content: `Tweetiniz en fazla **60 kelime** olabilir. (Şu an: ${wordCount} kelime)`, flags: MessageFlags.Ephemeral }).catch(() => {});
            return;
        }

        if (containsProfanity(text)) {
            await i.reply({ content: 'Tweetiniz uygunsuz içerik barındırıyor. Lütfen küfür/hakaret içermeyen bir tweet yazın.', flags: MessageFlags.Ephemeral }).catch(() => {});
            return;
        }

        const member = i.member;
        const user = member.user;
        let pendingLimitDoc = null;
        const isOwner = [i.guild?.ownerId, process.env.BOT_OWNER_ID].includes(user.id);
        const isAdmin = member.permissions.has('Administrator');
        const testerIds = (process.env.TESTER_IDS || '').split(',').filter(Boolean);
        const isTester = testerIds.includes(user.id);
        if (!isOwner && !isAdmin && !isTester) {
            const now = new Date();
            const todayStr = now.toISOString().slice(0, 10);
            let limitDoc = await TweetLimit.findOne({ userId: user.id });
            if (limitDoc && limitDoc.lastTweetDate === todayStr) {
                const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
                const diffMs = tomorrow - now;
                const diffH = Math.floor(diffMs / (1000 * 60 * 60));
                const diffM = Math.floor((diffMs / (1000 * 60)) % 60);
                let kalan = '';
                if (diffH > 0) kalan += `${diffH} saat `;
                kalan += `${diffM} dakika`;
                await i.reply({ content: `Günlük tweet hakkınızı kullandınız. Kalan süre: **${kalan}**`, flags: MessageFlags.Ephemeral });
                return;
            }
            if (!limitDoc) {
                limitDoc = new TweetLimit({ userId: user.id, lastTweetDate: todayStr });
            } else {
                limitDoc.lastTweetDate = todayStr;
            }
            // Günlük hak, tweet başarıyla gönderildikten sonra kaydedilir
            pendingLimitDoc = limitDoc;
        }

        const avatarURL = user.displayAvatarURL({ extension: 'png', forceStatic: true, size: 128 });

        try {
            const postDate = new Date();
            const guildName = i.guild?.name || '';
            const imgBuf = await generateTweetCanvas(avatarURL, user.globalName, member.nickname || user.username || user.globalName, text, 0, 0, 0, postDate, null, guildName);

            const attachment = new AttachmentBuilder(imgBuf, { name: 'tweet.png' });
            const row = buildRow(0, 0, 0);

            const response = await i.reply({ files: [attachment], components: [row], allowedMentions: { parse: [] }, withResponse: true });
            // Yanıt nesnesinde mesaj gelmezse gönderilen yanıtı doğrudan çek
            const sentMsg = response?.resource?.message || await i.fetchReply().catch(() => null);
            if (!sentMsg) throw new Error('Gönderilen tweet mesajı alınamadı');

            if (pendingLimitDoc) await pendingLimitDoc.save();

            await Tweet.create({
                _id: sentMsg.id,
                userId: user.id,
                text,
                guildName: i.guild?.name || '',
                postDate,
                lastInteraction: null,
                userLikes: [],
                userDislikes: [],
                userRetweets: []
            });
        } catch (error) {
            console.error(`Tweet resim hatası: ${error?.message || error}`);
            const payload = { content: 'Tweet oluşturulurken bir hata oluştu.', flags: MessageFlags.Ephemeral };
            await (i.replied || i.deferred ? i.followUp(payload) : i.reply(payload)).catch(() => {});
        }
        return;
    }

    if (!['tweet_like', 'tweet_dislike'].includes(i.customId)) return;

    const td = await Tweet.findById(i.message.id);
    if (!td) {
        await i.reply({ content: 'Bu tweet verisi bulunamadı.', flags: MessageFlags.Ephemeral }).catch(() => {});
        return;
    }

    let avatarURL, username, displayName;
    if (td.userId && i.guild) {
        try {
            const authorMember = await i.guild.members.fetch(td.userId);
            const authorUser = authorMember.user;
            avatarURL = authorUser.displayAvatarURL({ extension: 'png', forceStatic: true, size: 128 });
            username = authorUser.globalName || authorUser.username;
            displayName = authorMember.nickname || authorUser.username || authorUser.globalName;
        } catch (_) { avatarURL = null; username = 'Bilinmeyen'; displayName = 'Bilinmeyen'; }
    } else { avatarURL = null; username = 'Bilinmeyen'; displayName = 'Bilinmeyen'; }

    const userId = i.user.id;
    const likes = new Set(td.userLikes);
    const dislikes = new Set(td.userDislikes);
    const retweets = new Set(td.userRetweets);

    let actionText = '';
    if (i.customId === 'tweet_like') {
        if (dislikes.has(userId)) dislikes.delete(userId);
        if (likes.has(userId)) {
            likes.delete(userId);
            actionText = 'beğenmekten vazgeçti';
            await i.reply({ content: `**${username}** adlı kullanıcının tweetini beğenmekten vazgeçtiniz.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
        } else {
            likes.add(userId);
            actionText = 'beğendi';
            await i.reply({ content: `**${username}** adlı kullanıcının tweetini beğendiniz.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
        }
    }

    if (i.customId === 'tweet_dislike') {
        if (likes.has(userId)) likes.delete(userId);
        if (dislikes.has(userId)) {
            dislikes.delete(userId);
            actionText = 'dislike\'ı kaldırdı';
            await i.reply({ content: `**${username}** adlı kullanıcının tweetini beğenmemekten vazgeçtiniz.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
        } else {
            dislikes.add(userId);
            actionText = 'beğenmedi';
            await i.reply({ content: `**${username}** adlı kullanıcının tweetini beğenmediniz.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
        }
    }

    td.userLikes = [...likes];
    td.userDislikes = [...dislikes];
    td.userRetweets = [...retweets];
    td.lastInteraction = new Date();
    td.lastInteractionWho = i.user.username;
    td.lastInteractionAction = actionText;
    await td.save();

    const likeCount = likes.size;
    const dislikeCount = dislikes.size;
    const retweetCount = retweets.size;

    const lastInfo = {
        date: td.lastInteraction,
        who: td.lastInteractionWho || '',
        action: td.lastInteractionAction || ''
    };

    if (!avatarURL) avatarURL = `https://cdn.discordapp.com/embed/avatars/0.png`;
    const newBuf = await generateTweetCanvas(
        avatarURL, username, displayName, td.text,
        likeCount, retweetCount, dislikeCount,
        td.postDate, lastInfo, td.guildName || i.guild?.name || ''
    );
    const newAttachment = new AttachmentBuilder(newBuf, { name: 'tweet.png' });
    await i.message.edit({ files: [newAttachment], components: [buildRow(likeCount, dislikeCount, retweetCount)], allowedMentions: { parse: [] } }).catch(() => {});
}

const TweetLimit = mongoose.models.TweetLimit || mongoose.model('TweetLimit', new mongoose.Schema({
  userId: { type: String, required: true, unique: true },
  lastTweetDate: { type: String, required: true }
}), 'TweetLimits');

module.exports = {
    Isim: "tweetle",
    Komut: ["tweetle", "tweet"],
    Kullanim: "tweetle",
    Aciklama: "Tweet oluşturma panelini açar.",
    Kategori: "User",
    Extend: true,

    onLoad: function (client) {
        if (global._tweetHandler) client.off('interactionCreate', global._tweetHandler);
        global._tweetHandler = (i) => handleTweetInteraction(i);
        client.on('interactionCreate', global._tweetHandler);
    },

    onRequest: async function (client, message, args) {
        const tweetChannel = message.guild.channels.cache.find(channel => channel.name.includes('tweet'));

        if (!tweetChannel) {
            message.reply({ content: "Tweet komutunu yalnızca adında `coin-chat` geçen bir kanalda kullanabilirsiniz. Eğer böyle bir kanal yoksa, lütfen bir yöneticiye bildirin.", allowedMentions: { parse: [] } });
            return;
        }

        if (message.channel.id !== tweetChannel.id) {
            message.reply({ content: `Bu komut sadece <#${tweetChannel.id}> kanalında kullanılabilir.`, allowedMentions: { parse: [] } });
            return;
        }

        const panelRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('tweet_open_modal')
                .setLabel('Tweetle')
                .setStyle(ButtonStyle.Primary)
                .setEmoji('🐦')
        );

        const panelMsg = await message.channel.send({ content: '**Tweet oluşturmak için aşağıdaki butona tıklayın!**', components: [panelRow], allowedMentions: { parse: [] } });
        await message.delete().catch(() => {});

        setTimeout(() => { panelMsg.delete().catch(() => {}); }, 60000);
    }
};
