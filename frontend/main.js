// VTuber Application Logic (Enhanced UX & Accessibility)

const characters = {
  amika: { 
    name: 'Amika', color: '#00f2ff', 
    idleImg: 'amika_placeholder.png', 
    talkingImg: 'amika_talking.png' 
  },
  infinix: { 
    name: 'Infinix', color: '#00f2ff', 
    idleImg: 'infinix_placeholder.png', 
    talkingImg: 'infinix_talking.png',
    cinematicImg: 'infinix_cinematic.png',
    cinematicTalkingImg: 'infinix_cinematic_talking.png'
  },
  kuro: { 
    name: 'Kuro', color: '#7000ff', 
    idleImg: 'kuro_placeholder.png', 
    talkingImg: 'kuro_talking.png' 
  },
  companion: { 
    name: 'Assistant', color: '#00f2ff', 
    idleImg: 'companion_idle.png', 
    talkingImg: 'companion_talking.png',
    cinematicImg: 'companion_idle.png',
    cinematicTalkingImg: 'companion_talking.png'
  }
};

let currentCharacter = 'amika';
let liveMode = false;
let isSpeaking = false;
let cinematicMode = false;
let seniorMode = false;
let currentAudio = null;
let globalVolume = 1.0;
const api_base = window.location.hostname === 'localhost' ? 'http://localhost:8000' : '';
const API_URL = api_base || 'http://localhost:8000';

// Audio Context
let audioCtx, analyser, dataArray, source;
const canvas = document.getElementById('waveform');
const canvasCtx = canvas.getContext('2d');

// DOM Elements
const chatInput = document.getElementById('chat-input');
const sendBtn = document.getElementById('send-btn');
const micBtn = document.getElementById('mic-btn');
const stopBtn = document.getElementById('stop-btn');
const liveToggle = document.getElementById('live-toggle');
const liveIndicator = document.getElementById('live-indicator');
const chatMessages = document.getElementById('chat-messages');
const typingIndicator = document.getElementById('typing-indicator');
const avatarImg = document.getElementById('avatar-img');
const avatarWrapper = document.getElementById('avatar-wrapper');
const expressionGlow = document.getElementById('expression-glow');
const headerName = document.getElementById('header-name');

// Settings Elements
const settingsDrawer = document.getElementById('settings-drawer');
const openSettings = document.getElementById('open-settings');
const closeSettings = document.getElementById('close-settings');
const volumeControl = document.getElementById('volume-control');
const clearChatBtn = document.getElementById('clear-chat');
const cinematicToggle = document.getElementById('cinematic-toggle');
const seniorToggle = document.getElementById('senior-toggle');
const avatarContainer = document.querySelector('.avatar-container');
const appBody = document.body;

function updateIcons() { lucide.createIcons(); }

// Drawer Logic
openSettings.addEventListener('click', () => settingsDrawer.classList.add('open'));
closeSettings.addEventListener('click', () => settingsDrawer.classList.remove('open'));

// Volume Logic
volumeControl.addEventListener('input', (e) => {
  globalVolume = e.target.value;
  if (currentAudio) currentAudio.volume = globalVolume;
});

// Clear Chat Logic
clearChatBtn.addEventListener('click', () => {
  chatMessages.innerHTML = `<div class="message ai">Memory cleared. How can I help you now?</div>`;
  settingsDrawer.classList.remove('open');
});

// Visual Character Selector
document.querySelectorAll('.char-card').forEach(card => {
  card.addEventListener('click', () => {
    document.querySelector('.char-card.selected').classList.remove('selected');
    card.classList.add('selected');
    currentCharacter = card.dataset.id;
    updateUIForCharacter();
  });
});

function updateUIForCharacter() {
  const char = characters[currentCharacter];
  headerName.innerText = char.name;
  
  if (cinematicMode && char.cinematicImg) {
    avatarImg.src = char.cinematicImg;
  } else {
    avatarImg.src = char.idleImg;
  }
  
  expressionGlow.style.background = `radial-gradient(circle, ${char.color} 0%, transparent 70%)`;
  document.documentElement.style.setProperty('--neon-blue', char.color);
}

// Cinematic Logic
cinematicToggle.addEventListener('click', () => {
  cinematicMode = !cinematicMode;
  cinematicToggle.classList.toggle('active');
  avatarContainer.classList.toggle('cinematic');
  avatarWrapper.classList.toggle('breathing');
  
  if (cinematicMode) {
    const char = characters[currentCharacter];
    if (char.cinematicImg) avatarImg.src = char.cinematicImg;
    // Start blinking loop
    avatarWrapper.classList.add('blinking');
  } else {
    avatarWrapper.classList.remove('blinking');
    updateUIForCharacter();
  }
});

// Parallax Effect
document.addEventListener('mousemove', (e) => {
  if (!cinematicMode) return;
  const x = (window.innerWidth / 2 - e.pageX) / 40;
  const y = (window.innerHeight / 2 - e.pageY) / 40;
  avatarWrapper.style.transform = `rotateY(${x}deg) rotateX(${-y}deg)`;
});

// Global Stop Logic
function stopSpeaking() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  isSpeaking = false;
  stopBtn.style.display = 'none';
  avatarImg.src = characters[currentCharacter].idleImg;
  avatarImg.style.transform = 'scale(1)';
  avatarWrapper.classList.remove('speaking-glow');
  avatarImg.classList.remove('glitch');
}

stopBtn.addEventListener('click', stopSpeaking);

// Senior Mode Logic
seniorToggle.addEventListener('click', () => {
  seniorMode = !seniorMode;
  seniorToggle.classList.toggle('active');
  appBody.classList.toggle('senior-mode');
  
  if (seniorMode) {
    currentCharacter = 'companion';
    updateUIForCharacter();
    addMessage("Senior Companion Mode enabled. I am here to help you patiently.", 'ai');
  } else {
    updateUIForCharacter();
  }
});

// Conversation Logic
async function sendMessage(text) {
  if (!text.trim()) return;
  addMessage(text, 'user');
  chatInput.value = '';
  typingIndicator.style.display = 'block';
  typingIndicator.innerText = seniorMode ? "I am listening and thinking..." : `${characters[currentCharacter].name} is thinking...`;

  try {
    const response = await fetch(`${API_URL}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        message: text, 
        character: currentCharacter, 
        history: [],
        is_senior_mode: seniorMode // Pass senior flag to backend
      })
    });
    
    const data = await response.json();
    typingIndicator.style.display = 'none';

    if (response.ok) {
      if (data.response) {
        addMessage(data.response, 'ai');
        triggerExpression(data.expression || 'idle');
        if (data.audio_url) playAIDialogue(data.audio_url);
      } else {
        addMessage("Received empty response from server.", 'ai');
      }
    } else {
      const errorMsg = data.detail || "Server error. Please check your API key or backend status.";
      addMessage(`[ERROR]: ${errorMsg}`, 'ai');
      triggerExpression('sad');
    }
  } catch (err) {
    console.error(err);
    typingIndicator.style.display = 'none';
    addMessage("Critical Error: Connection to backend failed. Make sure the server is running.", 'ai');
  }
}

function addMessage(text, sender) {
  const msgDiv = document.createElement('div');
  msgDiv.className = `message ${sender}`;
  msgDiv.innerText = text;
  chatMessages.appendChild(msgDiv);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Voice System
let recognition;
if ('webkitSpeechRecognition' in window) {
  recognition = new webkitSpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    micBtn.classList.add('active');
    if (liveMode) liveIndicator.classList.add('active');
  };

  recognition.onend = () => {
    micBtn.classList.remove('active');
    if (liveMode && !isSpeaking) {
      setTimeout(() => { try { recognition.start(); } catch(e){} }, 600);
    }
  };

  recognition.onresult = (event) => {
    const text = event.results[0][0].transcript;
    sendMessage(text);
  };
}

micBtn.addEventListener('click', () => {
  try { recognition.start(); } catch(e) { recognition.stop(); }
});

liveToggle.addEventListener('click', () => {
  liveMode = !liveMode;
  liveToggle.classList.toggle('active');
  if (liveMode) {
    liveIndicator.classList.add('active');
    try { recognition.start(); } catch(e){}
  } else {
    liveIndicator.classList.remove('active');
    recognition.stop();
  }
});

// Audio Analysis & Animation
function initAudio() {
  if (audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  dataArray = new Uint8Array(analyser.frequencyBinCount);
}

function playAIDialogue(url) {
  initAudio();
  if (currentAudio) stopSpeaking();
  
  const audio = new Audio(url);
  audio.crossOrigin = "anonymous";
  currentAudio = audio;
  currentAudio.volume = globalVolume;

  source = audioCtx.createMediaElementSource(audio);
  source.connect(analyser);
  analyser.connect(audioCtx.destination);

  isSpeaking = true;
  stopBtn.style.display = 'flex';
  if (liveMode) recognition.stop(); 

  audio.play();
  animateVoice();

  audio.onended = () => {
    if (currentAudio === audio) stopSpeaking();
    if (liveMode) {
      setTimeout(() => { try { recognition.start(); } catch(e){} }, 500);
    }
  };
}

function animateVoice() {
  if (!isSpeaking) return;
  requestAnimationFrame(animateVoice);
  analyser.getByteFrequencyData(dataArray);

  let sum = 0;
  for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
  let average = sum / dataArray.length;

  // Lip Sync
  if (average > 25) {
    if (!cinematicMode) {
      avatarImg.src = characters[currentCharacter].talkingImg;
    } else {
      const char = characters[currentCharacter];
      if (char.cinematicTalkingImg) avatarImg.src = char.cinematicTalkingImg;
      avatarImg.style.filter = `brightness(${100 + average/3}%) contrast(${100 + average/6}%) blur(0.5px)`;
    }
  } else {
    if (!cinematicMode) {
      avatarImg.src = characters[currentCharacter].idleImg;
    } else {
      const char = characters[currentCharacter];
      if (char.cinematicImg) avatarImg.src = char.cinematicImg;
      avatarImg.style.filter = 'brightness(100%) contrast(100%) blur(0px)';
    }
  }

  // Depth Pulse & Scale
  let baseScale = cinematicMode ? 1.05 : 1;
  const scale = baseScale + (average / 255) * (cinematicMode ? 0.15 : 0.12);
  const brightness = 100 + (average / 255) * 40;
  
  avatarImg.style.transform = `scale(${scale})`;
  avatarImg.style.filter = `brightness(${brightness}%)`;
  
  if (average > 25) {
    avatarWrapper.classList.add('speaking-glow');
    if (average > 55) avatarImg.classList.add('glitch');
    else avatarImg.classList.remove('glitch');
  } else {
    avatarWrapper.classList.remove('speaking-glow');
    avatarImg.classList.remove('glitch');
  }

  drawWaveform();
}

function drawWaveform() {
  canvasCtx.clearRect(0, 0, canvas.width, canvas.height);
  canvasCtx.lineWidth = 3;
  canvasCtx.strokeStyle = characters[currentCharacter].color;
  canvasCtx.beginPath();
  const sliceWidth = canvas.width / dataArray.length;
  let x = 0;
  for (let i = 0; i < dataArray.length; i++) {
    const v = dataArray[i] / 128.0;
    const y = v * canvas.height / 2;
    if (i === 0) canvasCtx.moveTo(x, y);
    else canvasCtx.lineTo(x, y);
    x += sliceWidth;
  }
  canvasCtx.stroke();
}

function triggerExpression(exp) {
  const colors = { happy: '#00ff88', sad: '#0088ff', angry: '#ff3300', thinking: '#7000ff' };
  if (colors[exp]) {
    expressionGlow.style.background = `radial-gradient(circle, ${colors[exp]} 0%, transparent 70%)`;
    expressionGlow.style.opacity = '0.5';
    setTimeout(() => expressionGlow.style.opacity = '0.1', 2500);
  }
}

sendBtn.addEventListener('click', () => sendMessage(chatInput.value));
chatInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendMessage(chatInput.value); });

window.onload = () => {
  updateUIForCharacter();
  updateIcons();
};
