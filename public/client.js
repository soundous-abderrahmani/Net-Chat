const socket = io();

let myUsername = "";
let currentPrivateUser = null; 
let pendingIncomingRequests = []; 
let globalUsers = [];

// DOM Elements
const chatWindow = document.getElementById('chat-window');
const userList = document.getElementById('users-list');
const msgInput = document.getElementById('msg-input');
const sendBtn = document.querySelector('.send-btn');
const statusDiv = document.getElementById('current-chat-status');
const backBtn = document.getElementById('back-global-btn');
const loginScreen = document.getElementById('login-screen');
const usernameInput = document.getElementById('username-input');

// --- ENTER KEY FIX ---
msgInput.addEventListener("keypress", function(event) {
    if (event.key === "Enter") {
        event.preventDefault();
        sendMessage();
    }
});

function joinChat() {
    if (usernameInput.value.trim() !== "") {
        myUsername = usernameInput.value;
        socket.emit('join', myUsername);
    }
}

socket.on('nameExists', (message) => {
    alert(message);
    usernameInput.value = '';
});

socket.on('error', (message) => {
    alert(message);
});

function handleUserClick(targetUser) {
    if (pendingIncomingRequests.includes(targetUser)) {
        socket.emit('acceptPrivateChat', targetUser);
        pendingIncomingRequests = pendingIncomingRequests.filter(u => u !== targetUser);
        updateUserListUI(); 
        return;
    }
    if (confirm(`Request private chat with ${targetUser}?`)) {
        statusDiv.innerHTML = `Waiting for <b>${targetUser}</b>... (30s)`;
        toggleInput(false, "Waiting for acceptance...");
        socket.emit('requestPrivateChat', targetUser);
    }
}

socket.on('incomingRequest', (requester) => {
    if (!pendingIncomingRequests.includes(requester)) {
        pendingIncomingRequests.push(requester);
        updateUserListUI(); 
    }
});

socket.on('requestCancelled', (requester) => {
    pendingIncomingRequests = pendingIncomingRequests.filter(u => u !== requester);
    updateUserListUI();
});

socket.on('startPrivateChat', (partner) => {
    currentPrivateUser = partner;
    toggleInput(true, "Type a private message...");
    chatWindow.innerHTML = ''; 
    statusDiv.innerHTML = `🔒 Chat with: <b>${partner}</b>`;
    backBtn.style.display = 'block';
    appendSystemMessage(`🔒 Private chat started with ${partner}`);
});

socket.on('requestFailed', (reason) => {
    resetToGlobalUI();
    socket.emit('join', myUsername); 
});

function exitPrivateChat() {
    if (currentPrivateUser) {
        socket.emit('leavePrivateChat', currentPrivateUser); 
        resetToGlobalUI();
    }
}

socket.on('forceExitPrivate', () => {
    resetToGlobalUI();
});

function resetToGlobalUI() {
    currentPrivateUser = null;
    statusDiv.innerHTML = `Chatting in: <b>Global</b>`;
    backBtn.style.display = 'none';
    chatWindow.innerHTML = ''; 
    toggleInput(true, "Type a message...");
}

function sendMessage() {
    const content = msgInput.value;
    if (content.trim() === "") return;
    const data = { content, type: 'text' };
    
    if (currentPrivateUser) {
        data.toUser = currentPrivateUser;
        socket.emit('chatMessage', data);
    } else {
        socket.emit('chatMessage', data);
    }
    msgInput.value = "";
}

socket.on('message', (msg) => {
    if (!currentPrivateUser) appendMessage(msg, 'global');
});

socket.on('privateMessage', (msg) => {
    if (currentPrivateUser && (msg.toUser === currentPrivateUser || msg.username === currentPrivateUser)) {
        appendMessage(msg, 'private');
    }
});

socket.on('loadHistory', (msgs) => {
    loginScreen.style.display = 'none'; // Success!
    if(!currentPrivateUser) {
        chatWindow.innerHTML = ''; 
        msgs.forEach(msg => appendMessage(msg, 'global'));
    }
});

socket.on('updateUserList', (users) => {
    globalUsers = users;
    updateUserListUI();
});

function updateUserListUI() {
    userList.innerHTML = '';
    globalUsers.forEach(user => {
        if (user.username === myUsername) return;
        const li = document.createElement('li');
        li.innerHTML = `<span class="user-name">${user.username}</span><span class="user-ip">${user.ip}</span>`;
        if (pendingIncomingRequests.includes(user.username)) li.classList.add('notification');
        li.onclick = () => handleUserClick(user.username);
        userList.appendChild(li);
    });
}

function appendMessage(msg, scope) {
    const div = document.createElement('div');
    const isMe = msg.username === myUsername;
    div.className = `message ${isMe ? 'my-msg' : 'other-msg'} ${scope === 'private' ? 'private-msg' : ''}`;
    
    // Store timestamp for cleanup
    div.dataset.time = msg.timestamp || new Date().toISOString();

    let content = msg.type === 'image' ? `<img src="${msg.content}">` : `<span>${msg.content}</span>`;
    div.innerHTML = `<span class="meta">${msg.username}</span>${content}`;
    
    chatWindow.appendChild(div);
    chatWindow.scrollTop = chatWindow.scrollHeight;

    // FIFO: Max 20
    while (chatWindow.children.length > 20) {
        chatWindow.removeChild(chatWindow.firstChild);
    }
}

function appendSystemMessage(text) {
    const div = document.createElement('div');
    div.style.textAlign = "center"; div.style.color = "#2e7d32"; div.style.margin = "10px"; div.style.fontWeight = "bold";
    div.innerText = text;
    chatWindow.appendChild(div);
    chatWindow.scrollTop = chatWindow.scrollHeight;
}

function toggleInput(enable, placeholder) {
    msgInput.disabled = !enable;
    sendBtn.disabled = !enable;
    msgInput.placeholder = placeholder;
}

document.getElementById('image-input').addEventListener('change', function() {
    const file = this.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const data = { content: e.target.result, type: 'image' };
            if (currentPrivateUser) data.toUser = currentPrivateUser;
            socket.emit('chatMessage', data);
        };
        reader.readAsDataURL(file);
    }
    this.value = '';
});

// Visual Cleanup
setInterval(() => {
    const messages = chatWindow.children;
    const now = new Date();
    for (let i = messages.length - 1; i >= 0; i--) {
        const div = messages[i];
        if(!div.dataset.time) continue;
        const msgTime = new Date(div.dataset.time);
        
        // 5 Minutes check
        if ((now - msgTime) / 1000 / 60 >= 5) {
            div.remove();
        }
    }
}, 5000);