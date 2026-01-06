const Security = {
    escapeHTML: function(text) {
        if (typeof text !== 'string') return text;
        const map = {
            '&': '&amp;',
            '<': '&lt;', 
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };
        return text.replace(/[&<>"']/g, m => map[m]);
    },

    validateUsername: function(username) {
        if (!username || typeof username !== 'string') return false;
        const trimmed = username.trim();
        if (trimmed.length < 2 || trimmed.length > 30) return false;
        if (!/^[a-zA-Z0-9_\-.\s]+$/.test(trimmed)) return false;
        return trimmed;
    },

    validateMessage: function(content, type = 'text') {
        if (type === 'text') {
            if (content.length > 5000) return false;
            return Security.escapeHTML(content);
        }
        if (type === 'image') {
            if (!content.startsWith('data:image/')) return false;
            if (!content.includes(';base64,')) return false;
            const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
            const mimeMatch = content.match(/^data:(image\/[a-z]+);base64,/);
            if (!mimeMatch || !validTypes.includes(mimeMatch[1])) return false;
            const base64 = content.split(',')[1];
            if (base64.length > 1.5 * 1024 * 1024) return false;
            return content;
        }
        return false;
    },

    sanitizeUser: function(user) {
        return {
            username: Security.escapeHTML(user.username),
            ip: user.ip
        };
    }
};

module.exports = Security;