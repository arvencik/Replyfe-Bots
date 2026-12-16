const data = new Set();
const { genEmbed } = require('../../../Init/Embed');
const Discord = require('discord.js');
const { createCanvas, loadImage } = require('canvas');

// ─── Canvas Helpers ──────────────────────────────────────────────

function roundRect(ctx, x, y, w, h, r) {
	ctx.beginPath();
	ctx.moveTo(x + r, y);
	ctx.lineTo(x + w - r, y);
	ctx.quadraticCurveTo(x + w, y, x + w, y + r);
	ctx.lineTo(x + w, y + h - r);
	ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
	ctx.lineTo(x + r, y + h);
	ctx.quadraticCurveTo(x, y + h, x, y + h - r);
	ctx.lineTo(x, y + r);
	ctx.quadraticCurveTo(x, y, x + r, y);
	ctx.closePath();
}

function drawGradientBg(ctx, w, h) {
	const grad = ctx.createLinearGradient(0, 0, w, h);
	grad.addColorStop(0, '#0a0a0a');
	grad.addColorStop(0.5, '#111111');
	grad.addColorStop(1, '#0d0d0d');
	ctx.fillStyle = grad;
	roundRect(ctx, 0, 0, w, h, 20);
	ctx.fill();
	ctx.strokeStyle = 'rgba(255,255,255,0.025)';
	ctx.lineWidth = 1;
	for (let i = 0; i < w; i += 30) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke(); }
	for (let i = 0; i < h; i += 30) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke(); }
}

function drawCircleAvatar(ctx, img, x, y, r) {
	ctx.save();
	ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
	ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
	ctx.restore();
}

function drawGlow(ctx, x, y, r, color) {
	ctx.save();
	ctx.shadowColor = color; ctx.shadowBlur = 25;
	ctx.beginPath(); ctx.arc(x, y, r + 3, 0, Math.PI * 2);
	ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.stroke();
	ctx.restore();
}

function drawBorder(ctx, x, y, r, color) {
	ctx.beginPath(); ctx.arc(x, y, r + 4, 0, Math.PI * 2);
	ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.stroke();
}

async function loadAvatarSafe(url) {
	try { return await loadImage(url); } catch {
		const c = createCanvas(128, 128), cx = c.getContext('2d');
		cx.fillStyle = '#5865F2'; cx.beginPath(); cx.arc(64, 64, 64, 0, Math.PI * 2); cx.fill();
		cx.fillStyle = '#fff'; cx.font = 'bold 48px sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('?', 64, 64);
		return await loadImage(c.toBuffer('image/png'));
	}
}

function shortName(name, max = 14) { return name.length > max ? name.slice(0, max - 2) + '..' : name; }

function drawDivider(ctx, w, y, color) {
	const g = ctx.createLinearGradient(50, 0, w - 50, 0);
	g.addColorStop(0, 'transparent'); g.addColorStop(0.5, color); g.addColorStop(1, 'transparent');
	ctx.strokeStyle = g; ctx.lineWidth = 1;
	ctx.beginPath(); ctx.moveTo(50, y); ctx.lineTo(w - 50, y); ctx.stroke();
}

// ─── Challenge Canvas ────────────────────────────────────────────

async function createChallengeCanvas(challenger, opponent, bahis, prize) {
	const W = 700, H = 280, canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
	drawGradientBg(ctx, W, H);

	// Title
	const tg = ctx.createLinearGradient(0, 0, W, 0);
	tg.addColorStop(0, 'rgba(255,215,0,0.15)'); tg.addColorStop(0.5, 'rgba(255,215,0,0.05)'); tg.addColorStop(1, 'rgba(255,215,0,0.15)');
	ctx.fillStyle = tg; ctx.fillRect(0, 0, W, 50);
	ctx.fillStyle = '#FFD700'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
	ctx.fillText('TAS KAGIT MAKAS', W / 2, 33);
	drawDivider(ctx, W, 52, '#FFD700');

	const aY = 140;
	const [cImg, oImg] = await Promise.all([
		loadAvatarSafe(challenger.displayAvatarURL({ extension: 'png', size: 128 })),
		loadAvatarSafe(opponent.displayAvatarURL({ extension: 'png', size: 128 })),
	]);

	drawGlow(ctx, 160, aY, 50, '#3498db'); drawCircleAvatar(ctx, cImg, 160, aY, 50); drawBorder(ctx, 160, aY, 50, '#3498db');
	ctx.fillStyle = '#fff'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center';
	ctx.fillText(shortName(challenger.displayName), 160, aY + 72);

	ctx.save(); ctx.shadowColor = '#FFD700'; ctx.shadowBlur = 20;
	ctx.fillStyle = '#FFD700'; ctx.font = 'bold 36px sans-serif'; ctx.fillText('VS', W / 2, aY + 10); ctx.restore();

	drawGlow(ctx, W - 160, aY, 50, '#e74c3c'); drawCircleAvatar(ctx, oImg, W - 160, aY, 50); drawBorder(ctx, W - 160, aY, 50, '#e74c3c');
	ctx.fillStyle = '#fff'; ctx.font = 'bold 16px sans-serif';
	ctx.fillText(shortName(opponent.displayName), W - 160, aY + 72);

	ctx.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(ctx, 50, H - 50, W - 100, 35, 10); ctx.fill();
	ctx.fillStyle = '#aaa'; ctx.font = '14px sans-serif'; ctx.textAlign = 'center';
	ctx.fillText(`Bahis: ${bahis.toLocaleString('tr-TR')}  |  Odul: ${prize.toLocaleString('tr-TR')}`, W / 2, H - 28);
	return canvas.toBuffer('image/png');
}

// ─── Selection Canvas ────────────────────────────────────────────

async function createSelectionCanvas(challenger, opponent) {
	const W = 700, H = 250, canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
	drawGradientBg(ctx, W, H);

	ctx.fillStyle = '#FFD700'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
	ctx.fillText('SECIMINIZI YAPIN', W / 2, 35);
	drawDivider(ctx, W, 47, '#FFD700');

	const aY = 120;
	const [cImg, oImg] = await Promise.all([
		loadAvatarSafe(challenger.displayAvatarURL({ extension: 'png', size: 128 })),
		loadAvatarSafe(opponent.displayAvatarURL({ extension: 'png', size: 128 })),
	]);

	drawGlow(ctx, 160, aY, 40, '#3498db'); drawCircleAvatar(ctx, cImg, 160, aY, 40); drawBorder(ctx, 160, aY, 40, '#3498db');
	ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
	ctx.fillText(shortName(challenger.displayName), 160, aY + 58);
	ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.font = 'bold 56px sans-serif'; ctx.fillText('?', 160, aY + 105);

	ctx.save(); ctx.shadowColor = '#FFD700'; ctx.shadowBlur = 15;
	ctx.fillStyle = '#FFD700'; ctx.font = 'bold 30px sans-serif'; ctx.fillText('VS', W / 2, aY + 5); ctx.restore();
	ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.font = '13px sans-serif'; ctx.fillText('Secim bekleniyor...', W / 2, aY + 80);

	drawGlow(ctx, W - 160, aY, 40, '#e74c3c'); drawCircleAvatar(ctx, oImg, W - 160, aY, 40); drawBorder(ctx, W - 160, aY, 40, '#e74c3c');
	ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif';
	ctx.fillText(shortName(opponent.displayName), W - 160, aY + 58);
	ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.font = 'bold 56px sans-serif'; ctx.fillText('?', W - 160, aY + 105);

	ctx.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(ctx, 100, H - 45, W - 200, 30, 10); ctx.fill();
	ctx.fillStyle = '#aaa'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
	ctx.fillText('Asagidaki butonlardan seciminizi yapin', W / 2, H - 25);
	return canvas.toBuffer('image/png');
}

// ─── Result Canvas ───────────────────────────────────────────────

const CHOICE_ICON = { '✊': 'T', '✋': 'K', '✌️': 'M' };
const CHOICE_NAME = { '✊': 'TAS', '✋': 'KAGIT', '✌️': 'MAKAS' };

async function createResultCanvas(challenger, opponent, cChoice, oChoice, result, bahis, prize) {
	const W = 700, H = 350, canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
	drawGradientBg(ctx, W, H);

	const isDraw = result === 'draw';
	const isChalWin = result === 'challenger';
	const bannerColor = isDraw ? '#f39c12' : '#FFD700';

	// Banner
	const bg = ctx.createLinearGradient(0, 0, W, 0);
	bg.addColorStop(0, 'rgba(255,215,0,0)'); bg.addColorStop(0.3, 'rgba(255,215,0,0.12)');
	bg.addColorStop(0.5, 'rgba(255,215,0,0.2)'); bg.addColorStop(0.7, 'rgba(255,215,0,0.12)'); bg.addColorStop(1, 'rgba(255,215,0,0)');
	ctx.fillStyle = bg; ctx.fillRect(0, 0, W, 55);

	let bannerText;
	if (isDraw) { bannerText = 'BERABERE'; }
	else {
		const wn = shortName(isChalWin ? challenger.displayName : opponent.displayName, 16);
		bannerText = `${wn} KAZANDI!`;
	}
	ctx.save(); ctx.shadowColor = bannerColor; ctx.shadowBlur = 15;
	ctx.fillStyle = bannerColor; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center';
	ctx.fillText(bannerText, W / 2, 37); ctx.restore();
	drawDivider(ctx, W, 57, bannerColor);

	const aY = 140;
	const [cImg, oImg] = await Promise.all([
		loadAvatarSafe(challenger.displayAvatarURL({ extension: 'png', size: 128 })),
		loadAvatarSafe(opponent.displayAvatarURL({ extension: 'png', size: 128 })),
	]);

	// Challenger
	const cGlow = isChalWin ? '#FFD700' : (isDraw ? '#f39c12' : '#555');
	drawGlow(ctx, 150, aY, 50, cGlow); drawCircleAvatar(ctx, cImg, 150, aY, 50);
	drawBorder(ctx, 150, aY, 50, isChalWin ? '#FFD700' : '#3498db');
	if (isChalWin) { ctx.save(); ctx.shadowColor = '#FFD700'; ctx.shadowBlur = 10; ctx.fillStyle = '#FFD700'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('WINNER', 150, aY - 60); ctx.restore(); }
	ctx.fillStyle = isChalWin ? '#FFD700' : '#fff'; ctx.font = `bold ${isChalWin ? 16 : 14}px sans-serif`; ctx.textAlign = 'center';
	ctx.fillText(shortName(challenger.displayName), 150, aY + 68);

	// Challenger choice box
	ctx.fillStyle = 'rgba(255,255,255,0.08)'; roundRect(ctx, 110, aY + 78, 80, 45, 10); ctx.fill();
	ctx.strokeStyle = isChalWin ? '#FFD700' : 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1.5; roundRect(ctx, 110, aY + 78, 80, 45, 10); ctx.stroke();
	ctx.fillStyle = '#fff'; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center';
	ctx.fillText(CHOICE_ICON[cChoice] || cChoice, 150, aY + 106);
	ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = 'bold 10px sans-serif';
	ctx.fillText(CHOICE_NAME[cChoice] || '', 150, aY + 120);

	// Center
	ctx.save(); ctx.shadowColor = bannerColor; ctx.shadowBlur = 20;
	ctx.fillStyle = bannerColor; ctx.font = 'bold 28px sans-serif'; ctx.textAlign = 'center';
	ctx.fillText('VS', W / 2, aY + 5); ctx.restore();

	if (isDraw) { ctx.fillStyle = '#f39c12'; ctx.font = 'bold 14px sans-serif'; ctx.fillText('BERABERE', W / 2, aY + 35); }

	// Opponent
	const isOppWin = result === 'opponent';
	const oGlow = isOppWin ? '#FFD700' : (isDraw ? '#f39c12' : '#555');
	drawGlow(ctx, W - 150, aY, 50, oGlow); drawCircleAvatar(ctx, oImg, W - 150, aY, 50);
	drawBorder(ctx, W - 150, aY, 50, isOppWin ? '#FFD700' : '#e74c3c');
	if (isOppWin) { ctx.save(); ctx.shadowColor = '#FFD700'; ctx.shadowBlur = 10; ctx.fillStyle = '#FFD700'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('WINNER', W - 150, aY - 60); ctx.restore(); }
	ctx.fillStyle = isOppWin ? '#FFD700' : '#fff'; ctx.font = `bold ${isOppWin ? 16 : 14}px sans-serif`; ctx.textAlign = 'center';
	ctx.fillText(shortName(opponent.displayName), W - 150, aY + 68);

	// Opponent choice box
	ctx.fillStyle = 'rgba(255,255,255,0.08)'; roundRect(ctx, W - 190, aY + 78, 80, 45, 10); ctx.fill();
	ctx.strokeStyle = isOppWin ? '#FFD700' : 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1.5; roundRect(ctx, W - 190, aY + 78, 80, 45, 10); ctx.stroke();
	ctx.fillStyle = '#fff'; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center';
	ctx.fillText(CHOICE_ICON[oChoice] || oChoice, W - 150, aY + 106);
	ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = 'bold 10px sans-serif';
	ctx.fillText(CHOICE_NAME[oChoice] || '', W - 150, aY + 120);

	// Bottom bar
	ctx.fillStyle = 'rgba(0,0,0,0.4)'; roundRect(ctx, 40, H - 60, W - 80, 45, 12); ctx.fill();
	ctx.textAlign = 'center'; ctx.font = 'bold 14px sans-serif';
	if (isDraw) {
		ctx.fillStyle = '#f39c12';
		ctx.fillText(`Bahisler iade edildi  |  ${bahis.toLocaleString('tr-TR')} iade`, W / 2, H - 32);
	} else {
		ctx.fillStyle = '#FFD700';
		ctx.fillText(`Kazanan ${prize.toLocaleString('tr-TR')} kazandi!  |  Bahis: ${bahis.toLocaleString('tr-TR')}`, W / 2, H - 32);
	}
	return canvas.toBuffer('image/png');
}

// ─── Status Canvas ───────────────────────────────────────────────

async function createStatusCanvas(title, sub) {
	const W = 500, H = 130, canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
	drawGradientBg(ctx, W, H);
	// Accent line top
	const lg = ctx.createLinearGradient(100, 0, W - 100, 0);
	lg.addColorStop(0, 'transparent'); lg.addColorStop(0.5, '#e74c3c'); lg.addColorStop(1, 'transparent');
	ctx.strokeStyle = lg; ctx.lineWidth = 2;
	ctx.beginPath(); ctx.moveTo(100, 20); ctx.lineTo(W - 100, 20); ctx.stroke();
	ctx.fillStyle = '#e74c3c'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(title, W / 2, 55);
	if (sub) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.font = '13px sans-serif'; ctx.fillText(sub, W / 2, 85); }
	return canvas.toBuffer('image/png');
}

// ─── Game Logic ──────────────────────────────────────────────────

function determineWinner(cChoice, oChoice) {
	if (cChoice === oChoice) return 'draw';
	const wins = { '✊': '✌️', '✌️': '✋', '✋': '✊' };
	return wins[cChoice] === oChoice ? 'challenger' : 'opponent';
}

function randomId(len = 20) {
	const ch = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'; let s = '';
	for (let i = 0; i < len; i++) s += ch[Math.floor(Math.random() * ch.length)];
	return s;
}


// ─── Main Export ─────────────────────────────────────────────────

module.exports = async (options) => {
	if (!options.message) throw new Error('RPS Error: message not specified.');
	if (!options.opponent) throw new Error('RPS Error: opponent not specified.');
	if (!options.client) throw new Error('RPS Error: client not specified.');

	const { message, opponent, client, bahis, ödül } = options;
	if (!options.embed) options.embed = {};
	if (!options.embed.color) options.embed.color = '#FFD700';
	if (!options.buttons) options.buttons = {};
	if (!options.buttons.rock) options.buttons.rock = 'Taş';
	if (!options.buttons.paper) options.buttons.paper = 'Kağıt';
	if (!options.buttons.scissors) options.buttons.scissors = 'Makas';
	if (!options.buttons.accept) options.buttons.accept = 'Kabul Et';
	if (!options.buttons.deny) options.buttons.deny = 'Reddet';
	if (!options.time) options.time = 60000;
	if (!options.acceptMessage) options.acceptMessage = '<@{{challenger}}> size **{{bahis}}** bahisli Taş Kağıt Makas teklif etti!\nKazanan **{{ödül}}** kazanacak!';
	if (!options.winMessage) options.winMessage = 'Tebrikler <@{{winner}}>! Oyunu kazandınız!';
	if (!options.drawMessage) options.drawMessage = 'Berabere! Bahisler iade edildi.';
	if (!options.cancelMessage) options.cancelMessage = '<@{{opponent}}> oyunu reddetti.';
	if (!options.endMessage) options.endMessage = '<@{{opponent}}> zamanında cevap vermedi.';
	if (!options.timeEndMessage) options.timeEndMessage = 'Her iki oyuncu da zamanında seçim yapmadı.';
	if (!options.choseMessage) options.choseMessage = 'Seçiminiz: {{emoji}}';
	if (!options.noChangeMessage) options.noChangeMessage = 'Seçiminizi değiştiremezsiniz!';
	if (!options.othersMessage) options.othersMessage = 'Sadece {{author}} butonları kullanabilir!';

	if (opponent.user?.bot || opponent.id === message.author.id) return;
	if (data.has(message.author.id) || data.has(opponent.id)) return;
	data.add(message.author.id);
	data.add(opponent.id);

	const cleanup = () => { data.delete(message.author.id); data.delete(opponent.id); };

	try {
		// ═══ PHASE 1: Challenge ═══
		const chalBuf = await createChallengeCanvas(message.member || message.author, opponent, bahis, ödül);
		const chalAtt = new Discord.AttachmentBuilder(chalBuf, { name: 'tkm-challenge.png' });

		const onayEmoji = message.guild.emojiGöster(emojiler.Onay);
		const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal);
		const acceptBtn = new Discord.ButtonBuilder().setStyle(Discord.ButtonStyle.Success).setLabel(options.buttons.accept).setCustomId('rps_accept').setEmoji(onayEmoji?.id || onayEmoji);
		const denyBtn = new Discord.ButtonBuilder().setStyle(Discord.ButtonStyle.Danger).setLabel(options.buttons.deny).setCustomId('rps_deny').setEmoji(iptalEmoji?.id || iptalEmoji);
		const acceptRow = new Discord.ActionRowBuilder().addComponents(acceptBtn, denyBtn);

		const desc = options.acceptMessage
			.replace('{{challenger}}', message.author.id).replace('{{opponent}}', opponent.id)
			.replace('{{bahis}}', bahis.toLocaleString('tr-TR')).replace('{{ödül}}', ödül.toLocaleString('tr-TR'));

		const chalEmbed = new genEmbed().setDescription(desc).setImage('attachment://tkm-challenge.png').setColor(options.embed.color);
		const question = await message.reply({ embeds: [chalEmbed], files: [chalAtt], components: [acceptRow] });

		const acceptCollector = question.createMessageComponentCollector({ filter: (i) => i, time: options.time });

		acceptCollector.on('collect', async (btn) => {
			if (btn.member.id !== opponent.id) {
				return btn.reply({ content: options.othersMessage.replace('{{author}}', `<@${opponent.id}>`), flags: Discord.MessageFlags.Ephemeral });
			}
			await btn.deferUpdate();

			if (btn.customId === 'rps_deny') {
				acceptCollector.stop('denied');
				cleanup();
				const buf = await createStatusCanvas('OYUN REDDEDILDI', `${opponent.displayName} oyunu reddetti.`);
				const att = new Discord.AttachmentBuilder(buf, { name: 'tkm-cancel.png' });
				const emb = new genEmbed().setDescription(options.cancelMessage.replace('{{opponent}}', opponent.id)).setImage('attachment://tkm-cancel.png').setColor('#e74c3c');
				return question.edit({ embeds: [emb], files: [att], components: [] });
			}

			if (btn.customId === 'rps_accept') {
				acceptCollector.stop('accepted');

				// Deduct bets NOW on accept
				await client.Economy.updateBalance(message.author.id, bahis, 'remove', 1);
				await client.Economy.updateBalance(opponent.id, bahis, 'remove', 1);

				// ═══ PHASE 2: Selection ═══
				const selBuf = await createSelectionCanvas(message.member || message.author, opponent);
				const selAtt = new Discord.AttachmentBuilder(selBuf, { name: 'tkm-select.png' });

				const id1 = randomId(), id2 = randomId(), id3 = randomId();
				const rockBtn = new Discord.ButtonBuilder().setCustomId(id2).setLabel(options.buttons.rock).setStyle(Discord.ButtonStyle.Secondary).setEmoji('✊');
				const paperBtn = new Discord.ButtonBuilder().setCustomId(id3).setLabel(options.buttons.paper).setStyle(Discord.ButtonStyle.Secondary).setEmoji('✋');
				const scissorsBtn = new Discord.ButtonBuilder().setCustomId(id1).setLabel(options.buttons.scissors).setStyle(Discord.ButtonStyle.Secondary).setEmoji('✌️');
				const gameRow = new Discord.ActionRowBuilder().addComponents(rockBtn, paperBtn, scissorsBtn);

				const selEmbed = new genEmbed().setDescription('Aşağıdaki butonlardan seçiminizi yapın!').setImage('attachment://tkm-select.png').setColor(options.embed.color);
				await question.edit({ embeds: [selEmbed], files: [selAtt], components: [gameRow] });

				const choiceMap = { [id2]: '✊', [id3]: '✋', [id1]: '✌️' };
				let challengerChoice, opponentChoice;

				const gameCollector = question.createMessageComponentCollector({ filter: (i) => i, time: options.time });

				gameCollector.on('collect', async (button) => {
					const isChal = button.member.id === message.author.id;
					const isOpp = button.member.id === opponent.id;

					if (!isChal && !isOpp) {
						return button.reply({ content: options.othersMessage.replace('{{author}}', `<@${message.author.id}> & <@${opponent.id}>`), flags: Discord.MessageFlags.Ephemeral });
					}

					const choice = choiceMap[button.customId];
					if (!choice) return;

					if (isChal) {
						if (challengerChoice) return button.reply({ content: options.noChangeMessage, flags: Discord.MessageFlags.Ephemeral });
						challengerChoice = choice;
					} else {
						if (opponentChoice) return button.reply({ content: options.noChangeMessage, flags: Discord.MessageFlags.Ephemeral });
						opponentChoice = choice;
					}
					await button.reply({ content: options.choseMessage.replace('{{emoji}}', choice), flags: Discord.MessageFlags.Ephemeral });

					// Both chose → resolve
					if (challengerChoice && opponentChoice) {
						gameCollector.stop('done');
						const result = determineWinner(challengerChoice, opponentChoice);

						if (result === 'draw') {
							await client.Economy.updateBalance(message.author.id, bahis, 'add', 1);
							await client.Economy.updateBalance(opponent.id, bahis, 'add', 1);
						} else if (result === 'challenger') {
							await client.Economy.updateBalance(message.author.id, ödül, 'add', 1);
						} else {
							await client.Economy.updateBalance(opponent.id, ödül, 'add', 1);
						}

						const resBuf = await createResultCanvas(message.member || message.author, opponent, challengerChoice, opponentChoice, result, bahis, ödül);
						const resAtt = new Discord.AttachmentBuilder(resBuf, { name: 'tkm-result.png' });

						let resText;
						if (result === 'draw') resText = options.drawMessage;
						else resText = options.winMessage.replace('{{winner}}', result === 'challenger' ? message.author.id : opponent.id);

						const resEmbed = new genEmbed().setDescription(resText).setImage('attachment://tkm-result.png').setColor(result === 'draw' ? '#f39c12' : '#FFD700');
						cleanup();
						return question.edit({ embeds: [resEmbed], files: [resAtt], components: [] });
					}
				});

				gameCollector.on('end', async (_, reason) => {
					if (reason === 'done') return;
					if (reason === 'time') {
						await client.Economy.updateBalance(message.author.id, bahis, 'add', 1);
						await client.Economy.updateBalance(opponent.id, bahis, 'add', 1);
						const buf = await createStatusCanvas('SURE DOLDU', 'Oyuncular secim yapmadi. Bahisler iade edildi.');
						const att = new Discord.AttachmentBuilder(buf, { name: 'tkm-timeout.png' });
						const emb = new genEmbed().setDescription(options.timeEndMessage).setImage('attachment://tkm-timeout.png').setColor('#e74c3c');
						cleanup();
						return question.edit({ embeds: [emb], files: [att], components: [] });
					}
				});
			}
		});

		acceptCollector.on('end', async (_, reason) => {
			if (reason === 'accepted' || reason === 'denied') return;
			if (reason === 'time') {
				cleanup();
				const buf = await createStatusCanvas('SURE DOLDU', `${opponent.displayName} zamaninda cevap vermedi.`);
				const att = new Discord.AttachmentBuilder(buf, { name: 'tkm-timeout.png' });
				const emb = new genEmbed().setDescription(options.endMessage.replace('{{opponent}}', opponent.id)).setImage('attachment://tkm-timeout.png').setColor('#e74c3c');
				return question.edit({ embeds: [emb], files: [att], components: [] });
			}
		});
	} catch (err) {
		cleanup();
		throw err;
	}
};