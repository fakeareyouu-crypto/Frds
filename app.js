// My TG - Fixed Version - ESM GramJS
let client = null;
let allDialogs = [];
let currentDialog = null;

// GramJS ko ESM se load karo - 3 CDN try karega
async function loadGramJS(){
  const urls = [
    "https://cdn.jsdelivr.net/npm/telegram@2.26.5/+esm",
    "https://esm.sh/telegram@2.26.5",
    "https://unpkg.com/telegram@2.26.5/+esm"
  ];
  let lastErr = null;
  for(const url of urls){
    try{
      const mod = await import(/* @vite-ignore */ url);
      if(mod.TelegramClient) return mod;
      if(mod.default && mod.default.TelegramClient) return mod.default;
      return mod;
    }catch(e){
      lastErr = e;
      console.log("CDN fail:", url);
    }
  }
  throw new Error("GramJS load nahi hua - Net / AdBlock check kar. Error: " + lastErr);
}

async function login(){
  const apiId = parseInt(document.getElementById('apiId').value);
  const apiHash = document.getElementById('apiHash').value.trim();
  const sessionStr = document.getElementById('sessionStr').value.trim();
  const errEl = document.getElementById('loginError');
  const btn = document.getElementById('loginBtn');

  if(!apiId || !apiHash || !sessionStr){
    errEl.innerText = "Teeno bharega: API ID, API HASH, Session String";
    return;
  }
  btn.innerText = "Connecting..."; btn.disabled = true;
  errEl.innerText = "";

  try{
    const Telegram = await loadGramJS();
    const TelegramClient = Telegram.TelegramClient;
    const StringSession = Telegram.sessions.StringSession;

    localStorage.setItem('tg_api_id', apiId);
    localStorage.setItem('tg_api_hash', apiHash);
    localStorage.setItem('tg_session', sessionStr);

    client = new TelegramClient(new StringSession(sessionStr), apiId, apiHash, { connectionRetries: 5 });
    await client.connect();

    const me = await client.getMe();
    document.getElementById('myName').innerText = "👤 " + (me.username ? "@"+me.username : me.firstName);

    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('chatScreen').classList.remove('hidden');

    await loadChats();
  }catch(e){
    errEl.innerText = "❌ " + e.message;
    btn.innerText = "LOGIN →"; btn.disabled = false;
  }
}

async function loadChats(){
  const listEl = document.getElementById('chatList');
  try{
    const dialogs = await client.getDialogs({ limit: 50 });
    allDialogs = dialogs;
    renderChats(dialogs);
  }catch(e){
    listEl.innerHTML = "<p class='loading'>❌ " + e.message + "</p>";
  }
}

function renderChats(dialogs){
  const listEl = document.getElementById('chatList');
  if(!dialogs.length){ listEl.innerHTML = "<p class='loading'>Koi chat nahi mili</p>"; return; }
  listEl.innerHTML = dialogs.map((d, i)=>{
    const name = d.name || d.title || "Unknown";
    const letter = name.charAt(0).toUpperCase();
    const last = d.message ? (d.message.message || "📎 Media") : "";
    return `<div class="chat-item" onclick="openChat(${i})">
      <div class="avatar">${letter}</div>
      <div class="chat-info"><div class="chat-name">${escapeHtml(name)}</div><div class="chat-last">${escapeHtml(last.substring(0,40))}</div></div>
    </div>`;
  }).join('');
}

function filterChats(){
  const q = document.getElementById('searchInput').value.toLowerCase();
  const filtered = allDialogs.filter(d => (d.name||d.title||"").toLowerCase().includes(q));
  renderChats(filtered);
}

async function openChat(index){
  // Search chal raha hai toh filtered list se lo
  let listToUse = allDialogs;
  const q = document.getElementById('searchInput').value;
  if(q){
    listToUse = allDialogs.filter(d => (d.name||d.title||"").toLowerCase().includes(q.toLowerCase()));
  }
  currentDialog = listToUse[index];
  const name = currentDialog.name || currentDialog.title || "Chat";
  document.getElementById('openChatName').innerText = name;
  document.getElementById('chatScreen').classList.add('hidden');
  document.getElementById('openChatScreen').classList.remove('hidden');
  document.getElementById('messages').innerHTML = "<p class='loading'>⏳ Messages load ho rahe hai...</p>";

  try{
    const msgs = await client.getMessages(currentDialog.inputEntity, { limit: 30 });
    const box = document.getElementById('messages');
    if(!msgs.length){ box.innerHTML = "<p class='loading'>Koi message nahi</p>"; return; }
    box.innerHTML = msgs.reverse().map(m=>{
      const isMe = m.out;
      const text = m.message || "📎 Media / Photo";
      return `<div class="msg ${isMe?'me':'other'}">${escapeHtml(text)}<div class="msg-time">${new Date(m.date*1000).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</div></div>`;
    }).join('');
    box.scrollTop = box.scrollHeight;
  }catch(e){
    document.getElementById('messages').innerHTML = "<p class='loading'>❌ " + e.message + "</p>";
  }
}

async function sendMsg(){
  const input = document.getElementById('msgInput');
  const text = input.value.trim();
  if(!text || !currentDialog) return;
  input.value = "";
  try{
    await client.sendMessage(currentDialog.inputEntity, { message: text });
    const box = document.getElementById('messages');
    box.innerHTML += `<div class="msg me">${escapeHtml(text)}<div class="msg-time">Now</div></div>`;
    box.scrollTop = box.scrollHeight;
  }catch(e){ alert("Send fail: " + e.message); }
}

function backToList(){
  document.getElementById('openChatScreen').classList.add('hidden');
  document.getElementById('chatScreen').classList.remove('hidden');
  loadChats();
}

function logout(){
  if(confirm("Logout karega? Session browser se delete ho jayega.")){
    localStorage.removeItem('tg_api_id');
    localStorage.removeItem('tg_api_hash');
    localStorage.removeItem('tg_session');
    location.reload();
  }
}

function escapeHtml(s){ return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }

// IMPORTANT: Module me function global nahi hote, isliye window pe daalo
window.login = login;
window.logout = logout;
window.filterChats = filterChats;
window.openChat = openChat;
window.sendMsg = sendMsg;
window.backToList = backToList;

// Auto-login agar pehle se saved hai
window.addEventListener('load', ()=>{
  const savedApiId = localStorage.getItem('tg_api_id');
  const savedHash = localStorage.getItem('tg_api_hash');
  const savedSession = localStorage.getItem('tg_session');
  if(savedApiId && savedHash && savedSession){
    document.getElementById('apiId').value = savedApiId;
    document.getElementById('apiHash').value = savedHash;
    document.getElementById('sessionStr').value = savedSession;
    login();
  }
});
