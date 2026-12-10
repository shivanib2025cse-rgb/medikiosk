let kioskState = {
  step: 1,
  mode: 'AYUSH', // Default AYUSH mode per Ministry of Ayush prompt
  renderedMode: null,
  language: 'en',
  isRecording: false,
  recognition: null,
  redFlags: [],
  ayushData: {
    prakriti: '',
    vikriti: '',
    agni: '',
    koshtha: '',
    aharaVihara: ''
  },
  scannedDocs: []
};

const speechLangCodes = { en: 'en-IN', hi: 'hi-IN', ta: 'ta-IN', te: 'te-IN' };

const languageContent = {
  hi: {
    consent: 'आपकी सहमति से आपकी स्वास्थ्य जानकारी डॉक्टर और अस्पताल नेटवर्क के साथ सुरक्षित रूप से साझा की जाएगी।',
    listenLabel: 'सहायता सुनें',
    listening: 'आवाज़ द्वारा और टच से साक्षात्कार जारी है...',
    submitError: 'कृपया 12 अंकों का आधार नंबर दर्ज करें।'
  },
  en: {
    consent: 'Your health information will be securely shared with doctors and the hospital network with your consent.',
    listenLabel: 'Listen',
    listening: 'Listening via Voice & Touch Assistant...',
    submitError: 'Please enter a valid 12-digit Aadhaar number.'
  },
  ta: {
    consent: 'உங்கள் சம்மதத்துடன் உங்கள் சுகாதார தகவல்கள் மருத்துவருக்கும் மருத்துவமனை நெட்வொர்க்கிற்கும் பாதுகாப்பாக பகிரப்படும்.',
    listenLabel: 'கேளுங்கள்',
    listening: 'குரல் மற்றும் தொடு உதவியாளர் மூலம் கேட்கிறது...',
    submitError: 'சரியான 12 இலக்க ஆதார் எண்ணை உள்ளிடவும்.'
  },
  te: {
    consent: 'మీ సమ్మతితో మీ ఆరోగ్య సమాచారం వైద్యులకు మరియు ఆసుపత్రి నెట్వర్క్కు సురక్షితంగా భాగస్వామ్యం చేయబడుతుంది.',
    listenLabel: 'వినండి',
    listening: 'వాయిస్ మరియు టచ్ సహాయకం ద్వారా వినడం...',
    submitError: 'దయచేసి సరైన 12 అంకెల ఆధార్ నంబర్ నమోదు చేయండి.'
  }
};

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
}

document.addEventListener('DOMContentLoaded', () => {
  const languageSelect = document.getElementById('langSelect');
  if (languageSelect) {
    languageSelect.addEventListener('change', event => {
      kioskState.language = event.target.value;
      applyLanguage(event.target.value);
      if (kioskState.recognition) kioskState.recognition.lang = speechLangCodes[kioskState.language] || 'en-IN';
    });
  }
  selectMode(kioskState.mode);
  updateMicUi();
});

function applyLanguage(languageCode) {
  const content = languageContent[languageCode] || languageContent.en;
  const consentText = document.getElementById('consentAudioText');
  if (consentText) consentText.innerText = `"${content.consent}"`;
  const listenButton = document.querySelector('button[onclick="playAudioConsent()"]');
  if (listenButton) listenButton.innerText = `▶ ${content.listenLabel}`;
  if (kioskState.step === 3) {
    const sub = document.getElementById('kioskSubheading');
    if (sub) sub.innerText = content.listening;
  }
}

function fillDemoPatient() {
  document.getElementById('aadhaarInput').value = '9876-5432-1098';
  document.getElementById('nameInput').value = 'Ramesh Sharma';
  document.getElementById('ageInput').value = '52';
  document.getElementById('genderInput').value = 'Male';
  const phone = document.getElementById('phoneInput');
  if (phone) phone.value = '+91 98765 43210';
  kioskState.demo = true;
}

function goToStep(stepNumber) {
  if (stepNumber === 2) {
    const aadhaarInput = document.getElementById('aadhaarInput');
    const nameInput = document.getElementById('nameInput');
    const ageInput = document.getElementById('ageInput');
    const genderInput = document.getElementById('genderInput');
    const aadhaar = aadhaarInput ? aadhaarInput.value.replace(/\D/g, '') : '';
    if (!/^\d{12}$/.test(aadhaar)) {
      alert(languageContent[kioskState.language].submitError);
      aadhaarInput.focus();
      return;
    }
    if (!nameInput.value.trim()) {
      alert('Please enter the patient name.');
      nameInput.focus();
      return;
    }
    const age = Number(ageInput.value);
    if (ageInput.value === '' || !Number.isInteger(age) || age < 0 || age > 120) {
      alert('Please enter a valid patient age (0–120).');
      ageInput.focus();
      return;
    }
    if (!genderInput.value) {
      alert('Please select a gender.');
      genderInput.focus();
      return;
    }
  }
  if (stepNumber === 3 && !document.getElementById('consentCheckbox').checked) {
    alert('Patient consent is required before starting clinical intake.');
    return;
  }
  if (stepNumber === 4) {
    const complaint = document.getElementById('inputComplaint');
    if (complaint && !complaint.value.trim()) {
      alert('Please describe the main health problem.');
      complaint.focus();
      return;
    }
    stopVoiceRecording();
  }

  kioskState.step = stepNumber;
  for (let i = 1; i <= 5; i++) {
    const card = document.getElementById(`step${i}Card`);
    const indicator = document.getElementById(`stepIndicator${i}`);
    if (card) card.style.display = (i === stepNumber) ? 'block' : 'none';
    if (indicator) {
      if (i === stepNumber) {
        indicator.className = 'badge badge-blue';
      } else if (i < stepNumber) {
        indicator.className = 'badge badge-green';
      } else {
        indicator.className = 'badge';
      }
    }
  }

  if (stepNumber === 3) {
    renderQuestions();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function selectMode(modeName) {
  kioskState.mode = modeName;
  const cardAllo = document.getElementById('modeAllopathic');
  const cardAyush = document.getElementById('modeAyush');
  if (!cardAllo || !cardAyush) return;

  if (modeName === 'ALLOPATHIC') {
    cardAllo.style.border = '2px solid var(--primary)';
    cardAllo.style.background = 'var(--primary-light)';
    cardAyush.style.border = '1px solid var(--border)';
    cardAyush.style.background = 'white';
  } else {
    cardAyush.style.border = '2px solid var(--ayush-green)';
    cardAyush.style.background = 'var(--ayush-light)';
    cardAllo.style.border = '1px solid var(--border)';
    cardAllo.style.background = 'white';
  }
}

function playAudioConsent() {
  const content = languageContent[kioskState.language] || languageContent.en;
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(content.consent);
    utterance.lang = speechLangCodes[kioskState.language] || 'en-IN';
    window.speechSynthesis.speak(utterance);
  } else {
    alert(`DPDP Act 2023 Consent Guidance:\n\n"${content.consent}"`);
  }
}

// ---------- Real voice input (Web Speech API, works in Chrome / Edge) ----------
function getRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) return null;
  if (kioskState.recognition) return kioskState.recognition;

  const recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = speechLangCodes[kioskState.language] || 'en-IN';

  recognition.onresult = event => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const text = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        const box = document.getElementById('inputComplaint');
        if (box) box.value = (box.value.trim() + ' ' + text.trim()).trim();
      } else {
        interim += text;
      }
    }
    const status = document.getElementById('voiceStatus');
    if (status) status.innerText = interim ? `Live Transcript: "${interim}"` : 'Listening… speak now.';
  };
  recognition.onerror = event => {
    const status = document.getElementById('voiceStatus');
    if (status) status.innerText = event.error === 'not-allowed'
      ? 'Microphone permission was blocked. Allow it in the browser, or type your answers below.'
      : `Voice input stopped (${event.error}). Tap the mic to try again, or type below.`;
    kioskState.isRecording = false;
    updateMicUi(true);
  };
  recognition.onend = () => {
    if (kioskState.isRecording) {
      try { recognition.start(); } catch (e) { /* already started */ }
    }
  };
  kioskState.recognition = recognition;
  return recognition;
}

function toggleVoiceRecording() {
  const recognition = getRecognition();
  if (!recognition) {
    document.getElementById('voiceStatus').innerText =
      'Voice input is not supported in this browser (use Chrome or Edge). Please type your answers below.';
    return;
  }
  if (kioskState.isRecording) {
    stopVoiceRecording();
  } else {
    recognition.lang = speechLangCodes[kioskState.language] || 'en-IN';
    try {
      recognition.start();
      kioskState.isRecording = true;
    } catch (err) {
      kioskState.isRecording = false;
    }
    updateMicUi();
  }
}

function stopVoiceRecording() {
  kioskState.isRecording = false;
  if (kioskState.recognition) {
    try { kioskState.recognition.stop(); } catch (e) { /* not running */ }
  }
  updateMicUi();
}

function updateMicUi(keepStatus) {
  const btn = document.getElementById('micBtn');
  const status = document.getElementById('voiceStatus');
  const wave = document.getElementById('voiceVisualizer');
  if (!btn || !status || !wave) return;
  if (kioskState.isRecording) {
    btn.className = 'btn btn-danger';
    btn.innerText = '🎙️ Mic ON — tap to stop';
    status.innerText = 'Listening… speak now. Your words are added to the main complaint box.';
    wave.style.opacity = '1';
  } else {
    btn.className = 'btn btn-outline';
    btn.innerText = '🎙️ Tap to speak';
    if (!keepStatus) status.innerText = 'Tap the mic to answer by voice, or type your answers below.';
    wave.style.opacity = '0.3';
  }
}

function renderQuestions() {
  const container = document.getElementById('intakeQuestionsContainer');
  const sub = document.getElementById('kioskSubheading');
  sub.innerText = kioskState.mode === 'AYUSH'
    ? 'AYUSH Mode: Capturing Dashavidha Pariksha & Ayurvedic Parameters'
    : 'Allopathic Mode: Capturing SOCRATES HPI & Review of Systems';

  // Keep what the patient already typed if they go Back and return
  if (kioskState.renderedMode === kioskState.mode) return;
  kioskState.renderedMode = kioskState.mode;

  const demo = kioskState.demo;
  const commonFields = `
      <div class="grid-2">
        <div class="form-group">
          <label class="form-label">Past Medical History</label>
          <input type="text" id="inputPast" class="form-control" placeholder="e.g. Diabetes for 4 years, BP" value="${demo ? 'Hypertension (2 yrs), Hyperacidity' : ''}">
        </div>
        <div class="form-group">
          <label class="form-label">Allergies (medicines / food)</label>
          <input type="text" id="inputAllergies" class="form-control" placeholder="e.g. Penicillin, or 'None'" value="${demo ? 'Penicillin (Rash)' : ''}">
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Current Medicines (separate with commas)</label>
        <input type="text" id="inputMeds" class="form-control" placeholder="e.g. Tab. Metformin 500mg BD" value="${demo ? 'Tab. Amlodipine 5mg OD, Sanjivani Vati 250mg BD' : ''}">
      </div>
  `;

  if (kioskState.mode === 'AYUSH') {
    container.innerHTML = `
      <div class="form-group">
        <label class="form-label">Chief Complaint & Primary Symptoms (मुख्य लक्षण)</label>
        <textarea id="inputComplaint" class="form-control" rows="2" placeholder="Describe the main problem and how long you have had it">${demo ? 'Chest discomfort on climbing stairs and worsening joint pain in both knees for 2 weeks.' : ''}</textarea>
      </div>

      <div class="grid-2">
        <div class="form-group">
          <label class="form-label">Prakriti (Physical Constitution)</label>
          <select id="inputPrakriti" class="form-control">
            <option value="">— Not sure —</option>
            <option value="Vata-Pitta" ${demo ? 'selected' : ''}>Vata-Pitta (Predominant Air & Fire)</option>
            <option value="Kapha-Pitta">Kapha-Pitta</option>
            <option value="Vata-Kapha">Vata-Kapha</option>
            <option value="Tridoshaja">Tridoshaja</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Agni (Digestive Fire Capacity)</label>
          <select id="inputAgni" class="form-control">
            <option value="">— Not sure —</option>
            <option value="Manda (Sluggish digestion)" ${demo ? 'selected' : ''}>Manda (Sluggish / Low appetite)</option>
            <option value="Tikshna (Intense)">Tikshna (Intense / Acidic)</option>
            <option value="Vishama (Irregular)">Vishama (Irregular bloating)</option>
            <option value="Sama (Balanced)">Sama (Balanced)</option>
          </select>
        </div>
      </div>

      <div class="grid-2">
        <div class="form-group">
          <label class="form-label">Koshtha (Bowel Nature & Evacuation)</label>
          <select id="inputKoshtha" class="form-control">
            <option value="">— Not sure —</option>
            <option value="Krura (Constipated / Hard)" ${demo ? 'selected' : ''}>Krura (Hard / Constipated)</option>
            <option value="Mridu (Loose / Soft)">Mridu (Loose / Frequent)</option>
            <option value="Madhyama (Regular)">Madhyama (Regular)</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Ahara-Vihara (Diet & Lifestyle Habits)</label>
          <input type="text" id="inputAhara" class="form-control" placeholder="e.g. spicy food, late nights" value="${demo ? 'High spicy & fried food, irregular night sleep' : ''}">
        </div>
      </div>
      ${commonFields}
    `;
  } else {
    container.innerHTML = `
      <div class="form-group">
        <label class="form-label">Chief Complaint & Duration</label>
        <textarea id="inputComplaint" class="form-control" rows="2" placeholder="Describe the main problem and how long you have had it">${demo ? 'Chest discomfort on climbing stairs for 2 weeks.' : ''}</textarea>
      </div>

      <div class="form-group">
        <label class="form-label">Onset & Character (SOCRATES)</label>
        <input type="text" id="inputSOCRATES" class="form-control" placeholder="When did it start? What does it feel like? What makes it better or worse?" value="${demo ? 'Heavy pressure on chest while climbing stairs, subsides with rest' : ''}">
      </div>
      ${commonFields}
    `;
  }
}

function triggerRedFlag(flagText) {
  if (!kioskState.redFlags.includes(flagText)) {
    kioskState.redFlags.push(flagText);
  }
  document.getElementById('redFlagText').innerText = `"${flagText}"`;
  document.getElementById('redFlagModal').style.display = 'flex';
}

function closeRedFlagModal() {
  document.getElementById('redFlagModal').style.display = 'none';
}

function triggerFileUpload() {
  document.getElementById('fileInput').click();
}

function setList(listId, items) {
  const list = document.getElementById(listId);
  if (!list) return;
  list.innerHTML = '';
  (items.length ? items : ['None detected']).forEach(item => {
    const li = document.createElement('li');
    li.textContent = item;
    list.appendChild(li);
  });
}

function handleFileSelect(event) {
  const file = event.target.files[0];
  if (!file) return;

  // OCR is simulated in this prototype: the extracted values below are demo data
  // and are marked "simulated" so the doctor knows to verify the original document.
  const doc = {
    fileName: file.name,
    extractedMeds: ['Tab. Amlodipine 5mg OD', 'Sanjivani Vati 250mg BD'],
    outOfBounds: ['HbA1c: 8.5% (HIGH)', 'Total Cholesterol: 235 mg/dL (HIGH)'],
    simulated: true
  };
  kioskState.scannedDocs.push(doc);

  document.getElementById('ocrFileName').textContent = kioskState.scannedDocs.map(d => d.fileName).join(', ');
  setList('ocrMedList', doc.extractedMeds);
  setList('ocrLabList', doc.outOfBounds);
  document.getElementById('ocrResultBox').style.display = 'block';
  event.target.value = ''; // allow picking the same file again
}

function valueOf(id) {
  const el = document.getElementById(id);
  return el ? el.value.trim() : '';
}

async function submitKioskIntake() {
  const submitBtn = document.getElementById('submitIntakeBtn');
  const name = valueOf('nameInput');
  const aadhaarId = valueOf('aadhaarInput');
  if (!/^\d{12}$/.test(aadhaarId.replace(/\D/g, ''))) {
    alert(languageContent[kioskState.language].submitError);
    goToStep(1);
    document.getElementById('aadhaarInput').focus();
    return;
  }
  if (!document.getElementById('consentCheckbox').checked) {
    alert('Patient consent is required before submitting the clinical intake.');
    goToStep(2);
    document.getElementById('consentCheckbox').focus();
    return;
  }
  const chiefComplaint = valueOf('inputComplaint');
  if (!chiefComplaint) {
    alert('Please describe the main health problem.');
    goToStep(3);
    return;
  }

  const normalizedAadhaar = aadhaarId.replace(/\D/g, '');
  const ayushData = kioskState.mode === 'AYUSH' ? {
    prakriti: valueOf('inputPrakriti'),
    agni: valueOf('inputAgni'),
    koshtha: valueOf('inputKoshtha'),
    aharaVihara: valueOf('inputAhara')
  } : null;

  const payload = {
    aadhaarId: normalizedAadhaar,
    name,
    age: Number(valueOf('ageInput')),
    gender: valueOf('genderInput'),
    phone: valueOf('phoneInput'),
    mode: kioskState.mode,
    consent: true,
    chiefComplaint,
    hpi: valueOf('inputSOCRATES'),
    pastHistory: valueOf('inputPast'),
    medications: valueOf('inputMeds').split(',').map(v => v.trim()).filter(Boolean),
    allergies: valueOf('inputAllergies'),
    ayushData,
    redFlags: kioskState.redFlags,
    scannedDocs: kioskState.scannedDocs
  };

  if (submitBtn) submitBtn.disabled = true;
  try {
    const res = await fetch('/api/kiosk/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (data.success) {
      document.getElementById('tokenDisplay').textContent = data.patient.tokenNumber;
      document.getElementById('tokenPatientName').textContent = data.patient.name;
      const note = document.getElementById('tokenPriorityNote');
      if (note) {
        if (data.patient.priority === 'EMERGENCY') {
          note.textContent = '🚨 EMERGENCY: Please go to the Emergency desk immediately. Staff have been alerted.';
          note.style.display = 'block';
        } else if (data.patient.priority === 'URGENT') {
          note.textContent = '⚠️ You have been marked URGENT and will be seen sooner.';
          note.style.display = 'block';
        } else {
          note.style.display = 'none';
        }
      }
      goToStep(5);
    } else {
      alert('Could not submit the intake: ' + (data.error || 'Unknown error'));
    }
  } catch (err) {
    console.error('Submission failed:', err);
    alert('Unable to submit the intake. Please check the connection and try again.');
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

function resetKiosk() {
  window.location.reload();
}
