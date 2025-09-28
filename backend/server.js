const express = require("express");
const http = require("http");
const socketIo = require("socket.io");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// Setup
const app = express();
const server = http.createServer(app);
const io = socketIo(server, { cors: { origin: "*" } });

app.use(cors());
app.use(express.json());

// DB connection
mongoose.connect("mongodb://localhost:27017/chatroom");

// User Schema
const UserSchema = new mongoose.Schema({
  username: { type: String, unique: true },
  password: String,
  avatar: String, // optional
});
const User = mongoose.model("User", UserSchema);

// Message Schema (private messaging)
const MessageSchema = new mongoose.Schema({
  sender: String,
  receiver: String,
  text: String,
  time: { type: Date, default: Date.now }
});
const Message = mongoose.model("Message", MessageSchema);

// Password validation function
function isValidPassword(password) {
  // At least one uppercase, one lowercase, one digit, one special char, min length 5
  const regex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{5,}$/;
  return regex.test(password);
}

// Register route
app.post("/register", async (req, res) => {
  const { username, password } = req.body;
  if (!isValidPassword(password)) {
    return res.status(400).json({
      error: "Password must be at least 5 characters and include uppercase, lowercase, number, and special character."
    });
  }
  const hashed = await bcrypt.hash(password, 10);
  try {
    const user = new User({ username, password: hashed });
    await user.save();
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: "Username already exists" });
  }
});

// Login route
app.post("/login", async (req, res) => {
  const { username, password } = req.body;
  const user = await User.findOne({ username });
  if (!user) return res.status(400).json({ error: "User not found" });
  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(400).json({ error: "Invalid password" });
  // Create JWT token
  const token = jwt.sign({ id: user._id, username: user.username }, "SECRET_KEY");
  res.json({ token, username: user.username, avatar: user.avatar });
});

// REST route (fetch messages between two users)
app.get("/messages/:user1/:user2", async (req, res) => {
  const { user1, user2 } = req.params;
  const msgs = await Message.find({
    $or: [
      { sender: user1, receiver: user2 },
      { sender: user2, receiver: user1 }
    ]
  }).sort({ time: 1 });
  res.json(msgs);
});

// REST route (fetch all users, always include Copilot)
app.get("/users", async (req, res) => {
  const users = await User.find({}, "username avatar");
  users.push({ username: "Copilot", avatar: "" }); // Always include Copilot
  res.json(users);
});

// Copilot AI chatbot route
app.post("/copilot", async (req, res) => {
  const { text, sender } = req.body;
  let reply = "I'm Copilot! How can I help you?";
  if (text.toLowerCase().includes("hello")) reply = "Hello! 👋";
  if (text.toLowerCase().includes("help")) reply = "Ask me anything about coding or chatroom features!";
  if (text.toLowerCase().includes("bye")) reply = "Goodbye! Have a great day!";
  res.json({ sender: "Copilot", receiver: sender, text: reply });
});

// Socket.IO events for private messaging
io.on("connection", (socket) => {
  console.log("New user connected");

  // Listen for private messages
  socket.on("sendPrivateMessage", async (data) => {
    const newMsg = new Message(data);
    await newMsg.save();
    // Emit to both sender and receiver (can be improved with rooms)
    io.emit("receivePrivateMessage", data);
  });

  socket.on("disconnect", () => {
    console.log("User disconnected");
  });
});

server.listen(5000, () => console.log("Server running on port 5000"));