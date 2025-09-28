const socket = io("http://localhost:5000");
let token = "";
let currentUser = "";
let chattingWith = "";

// Register
async function register() {
  const username = document.getElementById("authUsername").value;
  const password = document.getElementById("authPassword").value;
  const res = await fetch("http://localhost:5000/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password })
  });
  const data = await res.json();
  document.getElementById("authMsg").innerText = data.success ? "Registered! Please login." : data.error;
}

// Login
async function login() {
  const username = document.getElementById("authUsername").value;
  const password = document.getElementById("authPassword").value;
  const res = await fetch("http://localhost:5000/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password })
  });
  const data = await res.json();
  if (data.token) {
    token = data.token;
    currentUser = data.username;
    document.getElementById("authSection").style.display = "none";
    document.getElementById("profileSection").style.display = "block";
    document.getElementById("profileUsername").innerText = "Logged in as: " + currentUser;
    loadUsers();
  } else {
    document.getElementById("authMsg").innerText = data.error;
  }
}

// Logout
function logout() {
  token = "";
  currentUser = "";
  chattingWith = "";
  document.getElementById("authSection").style.display = "block";
  document.getElementById("profileSection").style.display = "none";
  document.getElementById("chatWith").style.display = "none";
  document.getElementById("chatWindow").innerHTML = "";
}

// Load users
async function loadUsers() {
  const res = await fetch("http://localhost:5000/users");
  const users = await res.json();
  const userList = document.getElementById("userList");
  userList.innerHTML = "";
  users.forEach(u => {
    if (u.username !== currentUser) {
      const li = document.createElement("li");
      li.innerText = u.username;
      li.style.cursor = "pointer";
      li.onclick = () => startChat(u.username);
      userList.appendChild(li);
    }
  });
}

// Start chat with selected user
async function startChat(user) {
  chattingWith = user;
  document.getElementById("chatWithUser").innerText = user;
  document.getElementById("chatWith").style.display = "block";
  document.getElementById("chatWindow").innerHTML = "";
  // Load chat history
  const res = await fetch(`http://localhost:5000/messages/${currentUser}/${chattingWith}`);
  const msgs = await res.json();
  msgs.forEach(addMessage);
}

// Add message to chat window
function addMessage(msg) {
  const div = document.createElement("div");
  div.innerHTML = `<b>${msg.sender}:</b> ${msg.text}`;
  document.getElementById("chatWindow").appendChild(div);
  document.getElementById("chatWindow").scrollTop = document.getElementById("chatWindow").scrollHeight;
}

// Send private message
async function sendPrivateMessage() {
  const text = document.getElementById("messageInput").value;
  if (!text.trim() || !chattingWith) return;
  if (chattingWith === "Copilot") {
    // Send to Copilot endpoint
    const res = await fetch("http://localhost:5000/copilot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, sender: currentUser })
    });
    const msg = await res.json();
    addMessage({ sender: currentUser, receiver: "Copilot", text });
    addMessage(msg);
  } else {
    socket.emit("sendPrivateMessage", {
      sender: currentUser,
      receiver: chattingWith,
      text
    });
  }
  document.getElementById("messageInput").value = "";
}

// Receive private message
socket.on("receivePrivateMessage", (msg) => {
  // Only show messages relevant to current chat
  if (
    (msg.sender === currentUser && msg.receiver === chattingWith) ||
    (msg.sender === chattingWith && msg.receiver === currentUser)
  ) {
    addMessage(msg);
  }
});