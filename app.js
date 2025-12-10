const API = "http://localhost:3000";

let currentUser = null;
let currentChatUser = null;
let chatInterval = null;

const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const appSection = document.getElementById("app");
const profilesDiv = document.getElementById("profiles");
const matchesDiv = document.getElementById("matches");
const logoutBtn = document.getElementById("logoutBtn");
const notifSound = document.getElementById("notifSound");

// Tab switching
const profilesTab = document.getElementById("profilesTab");
const matchesTab = document.getElementById("matchesTab");
const chatTab = document.getElementById("chatTab");
const profilesSection = document.getElementById("profilesSection");
const matchesSection = document.getElementById("matchesSection");
const chatSection = document.getElementById("chatSection");

// Chat elements
const chatList = document.getElementById("chatList");
const chatWindow = document.getElementById("chatWindow");
const chatMessages = document.getElementById("chatMessages");
const messageInput = document.getElementById("messageInput");
const sendMessageBtn = document.getElementById("sendMessageBtn");

// Event listeners
registerForm.addEventListener("submit", async e => {
    e.preventDefault();
    const fd = new FormData(registerForm);

    try {
        const res = await fetch(API + "/api/register", {
            method: "POST",
            body: fd
        });

        const data = await res.json();
        if (data.id) {
            showNotification("Inscription réussie ! Connecte-toi maintenant.", "success");
            registerForm.reset();
        } else {
            showNotification(data.error, "error");
        }
    } catch (error) {
        showNotification("Erreur de connexion au serveur", "error");
    }
});

loginForm.addEventListener("submit", async e => {
    e.preventDefault();

    const body = {
        username: loginForm.username.value,
        password: loginForm.password.value
    };

    try {
        const res = await fetch(API + "/api/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });

        const data = await res.json();

        if (!data.user) {
            showNotification("Identifiants incorrects", "error");
            return;
        }

        currentUser = data.user;
        document.getElementById("auth").classList.add("hidden");
        appSection.classList.remove("hidden");
        logoutBtn.classList.remove("hidden");

        showNotification(`Bienvenue ${currentUser.username} !`, "success");

        loadProfiles();
        loadMatches();
        switchTab('profiles');
    } catch (error) {
        showNotification("Erreur de connexion au serveur", "error");
    }
});

logoutBtn.addEventListener("click", () => {
    currentUser = null;
    currentChatUser = null;
    if (chatInterval) clearInterval(chatInterval);
    document.getElementById("auth").classList.remove("hidden");
    appSection.classList.add("hidden");
    logoutBtn.classList.add("hidden");
    chatWindow.classList.add("hidden");
    loginForm.reset();
    showNotification("Déconnexion réussie", "info");
});

// Tab switching
profilesTab.addEventListener("click", () => switchTab('profiles'));
matchesTab.addEventListener("click", () => switchTab('matches'));
chatTab.addEventListener("click", () => switchTab('chat'));

function switchTab(tab) {
    // Remove active class from all tabs
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    // Hide all sections
    document.querySelectorAll('.section').forEach(s => s.classList.add('hidden'));

    if (tab === 'profiles') {
        profilesTab.classList.add('active');
        profilesSection.classList.remove('hidden');
        loadProfiles();
    } else if (tab === 'matches') {
        matchesTab.classList.add('active');
        matchesSection.classList.remove('hidden');
        loadMatches();
    } else if (tab === 'chat') {
        chatTab.classList.add('active');
        chatSection.classList.remove('hidden');
        loadChatList();
    }
}

async function loadProfiles() {
    try {
        const res = await fetch(API + "/api/profiles/" + currentUser.id);
        const data = await res.json();

        profilesDiv.innerHTML = "";
        if (data.profiles.length === 0) {
            profilesDiv.innerHTML = "<p style='text-align: center; color: #666;'>Aucun profil disponible pour le moment.</p>";
            return;
        }

        data.profiles.forEach(p => {
            const card = document.createElement('div');
            card.className = 'card profile';
            card.innerHTML = `
                <img src="${p.image || 'assets/assets/placeholder.PNG'}" alt="${p.username}" onerror="this.src='assets/assets/placeholder.PNG'">
                <h3>${p.username}</h3>
                <p>${p.age || '?'} ans</p>
                <p>${p.bio || 'Aucune bio'}</p>
                <button onclick="like(${p.id})" class="like-btn">
                    <i class="fas fa-heart"></i> Like
                </button>
            `;
            profilesDiv.appendChild(card);
        });
    } catch (error) {
        showNotification("Erreur lors du chargement des profils", "error");
    }
}

async function like(id) {
    try {
        const res = await fetch(API + "/api/like", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                liker_id: currentUser.id,
                liked_id: id
            })
        });

        const data = await res.json();

        if (data.match) {
            notifSound.play();
            showNotification("🔥 MATCH ! Vous avez matché avec quelqu'un !", "success");
            loadMatches();
            loadChatList();
        } else {
            showNotification("Like envoyé !", "info");
        }

        // Refresh profiles to update UI
        loadProfiles();
    } catch (error) {
        showNotification("Erreur lors de l'envoi du like", "error");
    }
}

async function loadMatches() {
    try {
        const res = await fetch(API + "/api/matches/" + currentUser.id);
        const data = await res.json();

        matchesDiv.innerHTML = "";
        if (data.matches.length === 0) {
            matchesDiv.innerHTML = "<p style='text-align: center; color: #666;'>Aucun match pour le moment. Continuez à liker !</p>";
            return;
        }

        data.matches.forEach(m => {
            const card = document.createElement('div');
            card.className = 'card match';
            card.innerHTML = `
                <img src="${m.image || 'assets/assets/placeholder.PNG'}" alt="${m.username}" onerror="this.src='assets/assets/placeholder.PNG'">
                <h3>${m.username}</h3>
                <p>🔥 Match confirmé</p>
                <button onclick="openChat(${m.id}, '${m.username}')" class="chat-btn">
                    <i class="fas fa-comments"></i> Chatter
                </button>
            `;
            matchesDiv.appendChild(card);
        });
    } catch (error) {
        showNotification("Erreur lors du chargement des matches", "error");
    }
}

async function loadChatList() {
    try {
        const res = await fetch(API + "/api/matches/" + currentUser.id);
        const data = await res.json();

        chatList.innerHTML = "";
        if (data.matches.length === 0) {
            chatList.innerHTML = "<p style='text-align: center; color: #666;'>Aucun match à chatter pour le moment.</p>";
            return;
        }

        data.matches.forEach(m => {
            const chatItem = document.createElement('div');
            chatItem.className = 'chat-item';
            chatItem.innerHTML = `
                <img src="${m.image || 'assets/assets/placeholder.PNG'}" alt="${m.username}" style="width: 50px; height: 50px; border-radius: 50%; margin-right: 10px;">
                <strong>${m.username}</strong>
            `;
            chatItem.onclick = () => openChat(m.id, m.username);
            chatList.appendChild(chatItem);
        });
    } catch (error) {
        showNotification("Erreur lors du chargement des chats", "error");
    }
}

function openChat(userId, username) {
    currentChatUser = { id: userId, username: username };
    chatWindow.classList.remove("hidden");
    chatMessages.innerHTML = `<p style='text-align: center; color: #666;'>Chargement des messages...</p>`;
    loadMessages();

    if (chatInterval) clearInterval(chatInterval);
    chatInterval = setInterval(loadMessages, 3000); // Refresh every 3 seconds
}

async function loadMessages() {
    if (!currentChatUser) return;

    try {
        const res = await fetch(API + "/api/messages/" + currentUser.id + "/" + currentChatUser.id);
        const data = await res.json();

        chatMessages.innerHTML = "";
        if (data.messages.length === 0) {
            chatMessages.innerHTML = "<p style='text-align: center; color: #666;'>Aucun message. Commencez la conversation !</p>";
            return;
        }

        data.messages.forEach(msg => {
            const messageDiv = document.createElement('div');
            messageDiv.className = `message ${msg.sender_id == currentUser.id ? 'sent' : 'received'}`;
            messageDiv.textContent = msg.content;
            chatMessages.appendChild(messageDiv);
        });

        chatMessages.scrollTop = chatMessages.scrollHeight;
    } catch (error) {
        console.error("Erreur chargement messages:", error);
    }
}

sendMessageBtn.addEventListener("click", sendMessage);
messageInput.addEventListener("keypress", e => {
    if (e.key === "Enter") sendMessage();
});

async function sendMessage() {
    if (!currentChatUser || !messageInput.value.trim()) return;

    try {
        const res = await fetch(API + "/api/messages", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                sender_id: currentUser.id,
                receiver_id: currentChatUser.id,
                content: messageInput.value.trim()
            })
        });

        if (res.ok) {
            messageInput.value = "";
            loadMessages();
        } else {
            showNotification("Erreur envoi message", "error");
        }
    } catch (error) {
        showNotification("Erreur envoi message", "error");
    }
}

function showNotification(message, type = "info") {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i>
        ${message}
    `;

    // Style the notification
    Object.assign(notification.style, {
        position: 'fixed',
        top: '20px',
        right: '20px',
        background: type === 'success' ? '#4CAF50' : type === 'error' ? '#f44336' : '#2196F3',
        color: 'white',
        padding: '15px 20px',
        borderRadius: '8px',
        boxShadow: '0 4px 15px rgba(0,0,0,0.2)',
        zIndex: '1000',
        fontSize: '14px',
        maxWidth: '300px',
        opacity: '0',
        transform: 'translateX(100%)',
        transition: 'all 0.3s ease'
    });

    document.body.appendChild(notification);

    // Animate in
    setTimeout(() => {
        notification.style.opacity = '1';
        notification.style.transform = 'translateX(0)';
    }, 100);

    // Animate out and remove
    setTimeout(() => {
        notification.style.opacity = '0';
        notification.style.transform = 'translateX(100%)';
        setTimeout(() => document.body.removeChild(notification), 300);
    }, 4000);
}

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    // Add loading animation to body
    document.body.style.opacity = '0';
    setTimeout(() => {
        document.body.style.transition = 'opacity 0.5s ease';
        document.body.style.opacity = '1';
    }, 100);
});