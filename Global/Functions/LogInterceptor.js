/**
 * Global Log Interceptor
 * Intercepts channel.send() calls and redirects them to the Logger system
 * for all log channels except guard-log and tag-log
 */

const sendLog = require('./Logger.Helper');

// Store original send methods
const originalSend = new Map();

/**
 * Initialize the log interceptor for a guild
 * @param {Guild} guild - Discord guild object
 */
function initLogInterceptor(guild) {
    if (!guild) return;
    
    // Override the kanalBul method to return intercepted channels
    const originalKanalBul = guild.kanalBul;
    
    guild.kanalBul = function(channelName) {
        const channel = originalKanalBul.call(this, channelName);
        
        // Skip interception for guard logs and tag logs
        if (channelName === 'guard-log' || channelName === 'tag-log' || channelName === 'yasaklı-tag-log') {
            return channel;
        }
        
        // Check if this is a log channel (contains "log" in the name)
        if (channelName && channelName.includes('log') && channel) {
            // Return a proxy channel that intercepts send calls
            return createLogProxyChannel(channel, channelName, this.id);
        }
        
        return channel;
    };
}

/**
 * Create a proxy channel that intercepts send calls
 * @param {TextChannel} originalChannel - Original Discord channel
 * @param {string} channelName - Name of the channel
 * @param {string} guildID - Guild ID
 * @returns {Object} Proxy channel object
 */
function createLogProxyChannel(originalChannel, channelName, guildID) {
    const proxy = new Proxy(originalChannel, {
        get(target, prop) {
            // Intercept the send method
            if (prop === 'send') {
                return function(...args) {
                    // Redirect to Logger system
                    const content = args[0];
                    const type = (content && content.embeds) ? 'embed' : 'text';
                    
                    sendLog({
                        guildID: guildID,
                        channelName: channelName,
                        content: content,
                        type: type
                    }).catch(() => {});
                    
                    // Return a promise that resolves with a mock message object
                    return Promise.resolve({
                        id: 'logger-' + Date.now(),
                        delete: () => Promise.resolve(),
                        edit: () => Promise.resolve(),
                        react: () => Promise.resolve(),
                        then: (cb) => cb({ delete: () => {} }),
                        catch: (cb) => {}
                    });
                };
            }
            
            // Return all other properties normally
            return target[prop];
        }
    });
    
    return proxy;
}

module.exports = { initLogInterceptor };
