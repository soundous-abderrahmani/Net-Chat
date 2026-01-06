const express = require('express');
const http = require('http');
const { Server } = require("socket.io");
const Database = require('./database');
const Security = require('./security'); 
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 1e7 });

app.use(express.static(path.join(__dirname, 'public')));

let connectedUsers = {};
let pendingRequests = {};

io.on('connection', (socket) => {
    let clientIp = socket.handshake.headers['x-forwarded-for'] || socket.handshake.address;
    if (clientIp.startsWith("::ffff:")) clientIp = clientIp.substr(7);

    socket.on('join', (username) => {
        const validUsername = Security.validateUsername(username);
        if (!validUsername) {
            socket.emit('error', 'Invalid username (2-30 chars)');
            return;
        }

        const existingUser = Object.values(connectedUsers).find(u => u.username === validUsername);
        if (existingUser) {
            socket.emit('nameExists', 'Username taken. Choose another.');
            return;
        }
        
        socket.username = validUsername;
        connectedUsers[socket.id] = { username: validUsername, ip: clientIp };
        Database.addUser(validUsername, clientIp);

        io.emit('updateUserList', Object.values(connectedUsers).map(Security.sanitizeUser));
        
        Database.getRecentMessages((msgs) => {
            socket.emit('loadHistory', msgs);
        });
        
        socket.broadcast.emit('message', {
            username: 'System', content: `${validUsername} joined`, type: 'text', isPrivate: false, timestamp: new Date().toISOString()
        });
    });

    socket.on('requestPrivateChat', (targetUser) => {
        const targetSocketId = Object.keys(connectedUsers).find(id => connectedUsers[id].username === targetUser);
        if (targetSocketId) {
            io.to(targetSocketId).emit('incomingRequest', socket.username);
            const timer = setTimeout(() => {
                socket.emit('requestFailed', `No response from ${targetUser}.`);
                io.to(targetSocketId).emit('requestCancelled', socket.username); 
                delete pendingRequests[socket.username];
            }, 30000);
            pendingRequests[socket.username] = { target: targetUser, timer: timer };
        }
    });

    socket.on('acceptPrivateChat', (requesterUser) => {
        if (pendingRequests[requesterUser] && pendingRequests[requesterUser].target === socket.username) {
            clearTimeout(pendingRequests[requesterUser].timer);
            delete pendingRequests[requesterUser];

            const requesterSocketId = Object.keys(connectedUsers).find(id => connectedUsers[id].username === requesterUser);
            if (requesterSocketId) {
                io.to(requesterSocketId).emit('startPrivateChat', socket.username); 
                socket.emit('startPrivateChat', requesterUser);
            }
        }
    });

    socket.on('leavePrivateChat', (partnerName) => {
        Database.getRecentMessages((msgs) => socket.emit('loadHistory', msgs));
        const partnerSocketId = Object.keys(connectedUsers).find(id => connectedUsers[id].username === partnerName);
        if (partnerSocketId) {
            io.to(partnerSocketId).emit('forceExitPrivate');
            Database.getRecentMessages((msgs) => io.to(partnerSocketId).emit('loadHistory', msgs));
        }
    });

    socket.on('chatMessage', (data) => {
        const sanitizedContent = Security.validateMessage(data.content, data.type);
        if (!sanitizedContent) return;

        const timestamp = new Date().toISOString(); 

        const msgData = {
            username: Security.escapeHTML(socket.username),
            content: sanitizedContent,
            type: data.type,
            timestamp: timestamp 
        };

        if (data.toUser) {
            const targetSocketId = Object.keys(connectedUsers).find(id => connectedUsers[id].username === data.toUser);
            if (targetSocketId) {
                socket.emit('privateMessage', { ...msgData, toUser: data.toUser });
                io.to(targetSocketId).emit('privateMessage', { ...msgData, fromUser: socket.username });
            }
        } else {
            Database.saveMessage(socket.username, sanitizedContent, data.type, false, timestamp);
            io.emit('message', msgData);
        }
    });

    socket.on('disconnect', () => {
        if (socket.username) {
            Database.removeUser(socket.username);
            delete connectedUsers[socket.id];
            io.emit('updateUserList', Object.values(connectedUsers).map(Security.sanitizeUser));
        }
    });
});

setInterval(() => { Database.cleanupMessages(); }, 60 * 1000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));