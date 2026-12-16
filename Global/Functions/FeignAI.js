/**
 * FeignAI.js — AI Game Master for Vampir Köylü (Mafia/Werewolf)
 * Features:
 * - Story narration using Gemini AI
 * - Canvas-based "Village Newspaper" generation
 * - NPC villager control for odd player counts
 */
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { createCanvas, loadImage, registerFont } = require('canvas');
const { AttachmentBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');

const REQUEST_TIMEOUT = 8000;

// Gemini model cache
let model = null;
let newspaperModel = null;

function getAIModel() {
    if (model) return model;
    const sistem = global.sistem || require('../Settings/_system.json');
    const apiKey = sistem.GEMINI_API_KEY;
    if (!apiKey) throw new Error('[FEIGN_AI] GEMINI_API_KEY not found in _system.json');
    
    const genAI = new GoogleGenerativeAI(apiKey);
    model = genAI.getGenerativeModel({
        model: 'gemini-2.0-flash',
        generationConfig: {
            maxOutputTokens: 800,
            temperature: 0.8,
        }
    });
    return model;
}

function getNewspaperModel() {
    if (newspaperModel) return newspaperModel;
    const sistem = global.sistem || require('../Settings/_system.json');
    const apiKey = sistem.GEMINI_API_KEY;
    if (!apiKey) throw new Error('[FEIGN_AI] GEMINI_API_KEY not found in _system.json');
    
    const genAI = new GoogleGenerativeAI(apiKey);
    newspaperModel = genAI.getGenerativeModel({
        model: 'gemini-2.0-flash',
        generationConfig: {
            maxOutputTokens: 400,
            temperature: 0.7,
        }
    });
    return newspaperModel;
}

/**
 * Gece olaylarını hikaye formatında anlatır
 * @param {Object} game - Oyun durumu
 * @param {Object} nightResult - Gece sonuçları
 * @returns {Promise<string>} - AI tarafından üretilen hikaye
 */
async function generateNightStory(game, nightResult) {
    try {
        const m = getAIModel();
        
        const alivePlayers = game.players.filter(p => p.alive);
        const deadPlayers = nightResult.deadIds.map(id => game.players.find(p => p.id === id)).filter(Boolean);
        
        const context = buildStoryContext(game, alivePlayers, deadPlayers, nightResult);
        
        const prompt = `Sen karanlık bir vampir köylü oyununun anlatıcısısın. Aşağıdaki olayları dramatik, gizemli ve korkutucu bir hikaye formatında anlat. 3-5 cümle kullan. Karanlık, sisli bir köy atmosferi yarat.

Oyun Turu: ${game.round}
${context}

Hikayeyi Türkçe yaz. Çok uzun olmasın (max 400 karakter).`;

        const result = await Promise.race([
            m.generateContent(prompt),
            new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), REQUEST_TIMEOUT))
        ]);

        const story = result.response.text().trim();
        return story || generateFallbackStory(game, deadPlayers);
    } catch (err) {
        console.error('[FEIGN_AI] Story generation error:', err.message);
        return generateFallbackStory(game, nightResult.deadIds.map(id => game.players.find(p => p.id === id)).filter(Boolean));
    }
}

function buildStoryContext(game, alivePlayers, deadPlayers, nightResult) {
    const lines = [];
    
    lines.push(`Hayatta kalanlar: ${alivePlayers.map(p => p.member?.displayName || p.name).join(', ')}`);
    
    if (deadPlayers.length === 0) {
        lines.push('Bu gece kimse ölmedi. Köydeki gerginlik artıyor...');
    } else {
        lines.push(`Ölenler: ${deadPlayers.map(p => p.member?.displayName || p.name).join(', ')}`);
        deadPlayers.forEach(p => {
            lines.push(`- ${p.member?.displayName || p.name} (${p.deathReason || 'gizemli bir şekilde'})`);
        });
    }
    
    if (game.round === 1) {
        lines.push('Köye ilk gece çöktü. Kimse ne olacağını bilmiyor...');
    }
    
    return lines.join('\n');
}

function generateFallbackStory(game, deadPlayers) {
    const round = game.round;
    
    if (deadPlayers.length === 0) {
        return round === 1 
            ? "🌙 Karanlık çöktü, köy sessizliğe gömüldü. Bu gece kimse ölmedi, ama herkesin kalbinde bir korku tohumu ekildi..."
            : `🌙 Tur ${round}: Bu gece sakin geçti. Vampirler açlıklarını dizginledi mi, yoksa daha büyük bir plan mı yapıyorlar?`;
    }
    
    const names = deadPlayers.map(p => p.member?.displayName || p.name).join(', ');
    return `🌙 Korku dolu bir geceydi. Sabah olduğunda ${names} artık aramızda değildi... Köydeki herkes gözlerini birbirine şüpheyle dikti.`;
}

/**
 * Köy Gazetesi görseli oluşturur
 * @param {Object} game - Oyun durumu
 * @param {Object} nightResult - Gece sonuçları
 * @param {string} story - AI tarafından üretilen hikaye
 * @returns {Promise<AttachmentBuilder>} - Canvas görseli
 */
async function generateNewspaper(game, nightResult, story) {
    try {
        const canvas = createCanvas(800, 1000);
        const ctx = canvas.getContext('2d');
        
        // Arka plan - eski gazete rengi
        ctx.fillStyle = '#f5e6c8';
        ctx.fillRect(0, 0, 800, 1000);
        
        // Eski kağıt efekti
        ctx.fillStyle = 'rgba(0,0,0,0.03)';
        for (let i = 0; i < 100; i++) {
            ctx.fillRect(Math.random() * 800, Math.random() * 1000, 2, 2);
        }
        
        // Başlık bandı
        ctx.fillStyle = '#2c1810';
        ctx.fillRect(0, 0, 800, 120);
        
        // Gazete başlığı
        ctx.fillStyle = '#f5e6c8';
        ctx.font = 'bold 48px serif';
        ctx.textAlign = 'center';
        ctx.fillText('KOY GAZETESI', 400, 70);
        
        // Alt başlık
        ctx.font = 'italic 16px serif';
        ctx.fillText(`Sabah Baskisi - Tur ${game.round} | ${new Date().toLocaleDateString('tr-TR')}`, 400, 100);
        
        // Ana hikaye kutusu
        ctx.fillStyle = '#2c1810';
        ctx.fillRect(20, 140, 760, 350);
        ctx.fillStyle = '#f5e6c8';
        ctx.fillRect(25, 145, 750, 340);
        
        // Hikaye başlığı
        ctx.fillStyle = '#8b0000';
        ctx.font = 'bold 28px serif';
        ctx.textAlign = 'center';
        ctx.fillText('GECE OLAYLARI', 400, 185);
        
        // Hikaye metni
        ctx.fillStyle = '#2c1810';
        ctx.font = '18px serif';
        ctx.textAlign = 'left';
        
        const maxWidth = 710;
        const lineHeight = 28;
        let y = 220;
        
        const words = story.split(' ');
        let line = '';
        
        for (let n = 0; n < words.length; n++) {
            const testLine = line + words[n] + ' ';
            const metrics = ctx.measureText(testLine);
            const testWidth = metrics.width;
            
            if (testWidth > maxWidth && n > 0) {
                ctx.fillText(line, 50, y);
                line = words[n] + ' ';
                y += lineHeight;
            } else {
                line = testLine;
            }
        }
        ctx.fillText(line, 50, y);
        
        // Ölüm listesi
        const deadPlayers = nightResult.deadIds.map(id => game.players.find(p => p.id === id)).filter(Boolean);
        
        y += 50;
        if (deadPlayers.length > 0) {
            ctx.fillStyle = '#8b0000';
            ctx.font = 'bold 22px serif';
            ctx.fillText('BU GECE ARAMIZDAN AYRILANLAR:', 50, y);
            y += 35;
            
            ctx.fillStyle = '#2c1810';
            ctx.font = '18px serif';
            deadPlayers.forEach(p => {
                const name = p.member?.displayName || p.name;
                const role = p.role || 'bilinmiyor';
                ctx.fillText(`• ${name} (${role})`, 70, y);
                y += 30;
            });
        } else {
            ctx.fillStyle = '#228b22';
            ctx.font = 'bold 20px serif';
            ctx.fillText('Bu gece koyde olum olmadi...', 50, y);
        }
        
        // Hayatta kalanlar
        y += 50;
        const alivePlayers = game.players.filter(p => p.alive);
        ctx.fillStyle = '#2c1810';
        ctx.font = 'bold 20px serif';
        ctx.fillText(`Hayatta Kalanlar: ${alivePlayers.length} kisi`, 50, y);
        y += 30;
        ctx.font = '14px serif';
        
        let aliveText = alivePlayers.map(p => p.member?.displayName || p.name).join(', ');
        // Metni kısalt
        if (aliveText.length > 80) {
            aliveText = aliveText.substring(0, 80) + '...';
        }
        ctx.fillText(aliveText, 50, y);
        
        // Ayak izi süslemeleri - emoji kaldırıldı
        
        // Alt bilgi
        ctx.fillStyle = '#666';
        ctx.font = 'italic 12px serif';
        ctx.textAlign = 'center';
        ctx.fillText('Bu gazete AI tarafından otomatik olarak oluşturulmuştur.', 400, 980);
        
        // Kenarlık
        ctx.strokeStyle = '#2c1810';
        ctx.lineWidth = 3;
        ctx.strokeRect(10, 10, 780, 980);
        
        const buffer = canvas.toBuffer('image/png');
        return new AttachmentBuilder(buffer, { name: `koy_gazetesi_tur_${game.round}.png` });
    } catch (err) {
        console.error('[FEIGN_AI] Newspaper generation error:', err.message);
        return null;
    }
}

// Rol tanımlarını export et
const ROLE_DEFS = {
    buyucu: { hasNightAction: true },
    doktor: { hasNightAction: true },
    gozcu: { hasNightAction: true },
    dedektif: { hasNightAction: true },
    vampir: { hasNightAction: true },
    seriKatil: { hasNightAction: true },
    bombaci: { hasNightAction: true },
    provokator: { hasNightAction: true },
    koylu: { hasNightAction: false },
    deli: { hasNightAction: false },
    soytari: { hasNightAction: false },
};

module.exports = {
    generateNightStory,
    generateNewspaper,
};
