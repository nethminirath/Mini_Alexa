const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const resetBtn = document.getElementById('resetBtn');
const sendBtn = document.getElementById('sendBtn');
const manualInput = document.getElementById('manualInput');
const statusEl = document.getElementById('status');
const chatLog = document.getElementById('chatLog');
const ttsCheckbox = document.getElementById('ttsEnabled');

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition;
let listening = false;

function appendMessage(text, role) {
  const message = document.createElement('div');
  message.classList.add('message', role);
  message.textContent = text;
  chatLog.appendChild(message);
  chatLog.scrollTop = chatLog.scrollHeight;
}

function setStatus(text) {
  statusEl.textContent = text;
}

function speakText(text) {
  if (!ttsCheckbox.checked) return;
  if (!window.speechSynthesis) return;

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1;
  utterance.pitch = 1.05;
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}

const KB_STORAGE_KEY = 'miniAlexaKnowledge';
const baseKnowledgeBase = {
  'capital of france': 'The capital of France is Paris.',
  'capital of japan': 'The capital of Japan is Tokyo.',
  'capital of the united states': 'The capital of the United States is Washington, D.C.',
  'capital of india': 'The capital of India is New Delhi.',
  'capital of canada': 'The capital of Canada is Ottawa.',
  'capital of germany': 'The capital of Germany is Berlin.',
  'capital of brazil': 'The capital of Brazil is Brasília.',
  'what is photosynthesis': 'Photosynthesis is the process plants use to turn sunlight into energy.',
  'what is gravity': 'Gravity is a force that attracts objects toward each other.',
  'what is democracy': 'Democracy is a system of government where the people vote for their leaders.',
  'who is albert einstein': 'Albert Einstein was a theoretical physicist best known for the theory of relativity.',
  'who is isaac newton': 'Isaac Newton was a scientist known for laws of motion and universal gravitation.',
  'what is mini alexa': 'Mini Alexa is a browser-based assistant that listens, types, and speaks answers for you.',
  'what is the speed of light': 'The speed of light is approximately 299,792 kilometers per second.',
  'who invented the telephone': 'Alexander Graham Bell is credited with inventing the first practical telephone.',
  'what is the largest planet': 'The largest planet in our solar system is Jupiter.',
  'who was martin luther king jr': 'Martin Luther King Jr. was a civil rights leader who championed racial equality through nonviolent protest.'
};

function loadKnowledgeBase() {
  try {
    const saved = localStorage.getItem(KB_STORAGE_KEY);
    if (!saved) return { ...baseKnowledgeBase };
    const parsed = JSON.parse(saved);
    return { ...baseKnowledgeBase, ...parsed };
  } catch (error) {
    return { ...baseKnowledgeBase };
  }
}

function saveKnowledge(question, answer) {
  const current = JSON.parse(localStorage.getItem(KB_STORAGE_KEY) || '{}');
  current[question] = answer;
  localStorage.setItem(KB_STORAGE_KEY, JSON.stringify(current));
}

function normalizeQuestion(text) {
  return text.toLowerCase().replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

let knowledgeBase = loadKnowledgeBase();

async function fetchWikipediaAnswer(query) {
  try {
    const encodedSearch = encodeURIComponent(query);
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodedSearch}&format=json&origin=*`;
    const searchResponse = await fetch(searchUrl);
    if (!searchResponse.ok) return null;

    const searchData = await searchResponse.json();
    const searchResults = searchData?.query?.search;
    if (!Array.isArray(searchResults) || searchResults.length === 0) return null;

    const title = searchResults[0].title;
    const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
    const summaryResponse = await fetch(summaryUrl);
    if (!summaryResponse.ok) return null;

    const summaryData = await summaryResponse.json();
    if (summaryData?.extract) {
      return summaryData.extract;
    }
  } catch (error) {
    console.error('Wikipedia lookup failed:', error);
  }
  return null;
}

async function createResponse(transcript) {
  const raw = transcript.trim();
  const normalized = normalizeQuestion(raw);

  if (/^teach:/i.test(raw)) {
    const command = raw.slice(raw.indexOf(':') + 1).trim();
    const parts = command.split('=');
    if (parts.length >= 2) {
      const question = normalizeQuestion(parts[0]);
      const answer = parts.slice(1).join('=').trim();
      if (question && answer) {
        knowledgeBase[question] = answer;
        saveKnowledge(question, answer);
        return 'Thank you! I have learned that answer and will use it next time.';
      }
    }
    return 'To teach me, type: teach: question = answer';
  }

  const directResponses = [
    { pattern: /\b(hi|hello|hey|good (morning|afternoon|evening))\b/, answer: 'Hello! I am Mini Alexa. How can I help you today?' },
    { pattern: /\bwhat(?:'s| is) your name\b|\bwho are you\b/, answer: 'My name is Mini Alexa, your browser-powered voice assistant.' },
    { pattern: /\bwhat(?:'s| is) the time\b|\bwhat time is it\b|\bcurrent time\b|\btime now\b/, answer: `The current time is ${new Date().toLocaleTimeString()}.` },
    { pattern: /\bwhat(?:'s| is) the date\b|\bwhat day is it\b|\bwhat(?:'s| is) today\b|\btoday\b/, answer: `Today is ${new Date().toLocaleDateString()}.` },
    { pattern: /\bhow are you\b/, answer: 'I am doing well, thank you! How can I help you today?' },
    { pattern: /\bthank(?:s)?\b/, answer: 'You are welcome! I am here whenever you need me.' },
    { pattern: /\b(weather|temperature|forecast)\b/, answer: 'I can hear you, but I cannot fetch live weather yet. Try asking about the time or say hello.' }
  ];

  for (const item of directResponses) {
    if (item.pattern.test(normalized)) {
      return item.answer;
    }
  }

  for (const key in knowledgeBase) {
    if (normalized.includes(key)) {
      return knowledgeBase[key];
    }
  }

  const capitalMatch = normalized.match(/\bcapital of ([a-z\s]+)\b/);
  if (capitalMatch) {
    const place = capitalMatch[1].trim();
    const normalizedPlace = place.replace(/\s+/g, ' ');
    const capitalLookup = {
      'france': 'Paris',
      'japan': 'Tokyo',
      'the united states': 'Washington, D.C.',
      'united states': 'Washington, D.C.',
      'india': 'New Delhi',
      'canada': 'Ottawa',
      'germany': 'Berlin',
      'brazil': 'Brasília'
    };
    if (capitalLookup[normalizedPlace]) {
      return `The capital of ${place} is ${capitalLookup[normalizedPlace]}.`;
    }
  }

  const wikiAnswer = await fetchWikipediaAnswer(raw);
  if (wikiAnswer) {
    return wikiAnswer;
  }

  return 'I am still learning. If I missed it, you can teach me using: teach: question = answer';
}

async function handleTranscript(transcript) {
  appendMessage(transcript, 'user');
  setStatus('Finding the best answer...');
  const response = await createResponse(transcript);
  appendMessage(response, 'assistant');
  setStatus('Assistant responded.');
  speakText(response);
}

function startListening() {
  if (!SpeechRecognition) {
    setStatus('Speech recognition is not supported in this browser.');
    return;
  }

  recognition = new SpeechRecognition();
  recognition.interimResults = false;
  recognition.continuous = false;
  recognition.lang = 'en-US';

  recognition.onstart = () => {
    listening = true;
    setStatus('Listening... Speak now.');
    startBtn.disabled = true;
    stopBtn.disabled = false;
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript.trim();
    setStatus('Processing your message...');
    handleTranscript(transcript);
  };

  recognition.onerror = (event) => {
    setStatus(`Recognition error: ${event.error}`);
  };

  recognition.onend = () => {
    listening = false;
    startBtn.disabled = false;
    stopBtn.disabled = true;
    setStatus('Ready to listen again.');
  };

  recognition.start();
}

function stopListening() {
  if (recognition && listening) {
    recognition.stop();
  }
}

startBtn.addEventListener('click', () => {
  if (!listening) {
    startListening();
  }
});

stopBtn.addEventListener('click', () => {
  stopListening();
});

resetBtn.addEventListener('click', () => {
  chatLog.innerHTML = '';
  setStatus('Chat log cleared. Ready to listen.');
});

sendBtn.addEventListener('click', () => {
  const text = manualInput.value.trim();
  if (!text) return;
  manualInput.value = '';
  handleTranscript(text);
});

manualInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    sendBtn.click();
  }
});

setStatus('Ready to listen. Click Start Listening to speak.');
