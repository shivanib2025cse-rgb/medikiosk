let kioskState = {
  step: 1,
  mode: 'AYUSH', // Default AYUSH mode per Ministry of Ayush prompt
  renderedKey: null,
  language: 'en',
  isRecording: false,
  recognition: null,
  voiceTargetId: 'inputComplaint',
  redFlags: [],
  scannedDocs: [],
  demo: false
};

const speechLangCodes = { en: 'en-IN', hi: 'hi-IN', ta: 'ta-IN', te: 'te-IN' };

document.addEventListener('DOMContentLoaded', () => {
  const languageSelect = document.getElementById('langSelect');
  if (languageSelect) {
    kioskState.language = languageSelect.value || 'en';
    languageSelect.addEventListener('change', event => setLanguage(event.target.value));
  }

  // Voice fills whichever answer box the patient tapped last
  const container = document.getElementById('intakeQuestionsContainer');
  if (container) {
    container.addEventListener('focusin', event => {
      if (event.target.matches('input[type="text"], textarea')) kioskState.voiceTargetId = event.target.id;
    });
  }

  applyTranslations();
  selectMode(kioskState.mode);
  updateMicUi();
  const caption = document.getElementById('stepsCaption');
  const first = document.getElementById('stepIndicator1');
  if (caption && first) caption.textContent = first.textContent;
});

// ---------- Language ----------
function setLanguage(languageCode) {
  kioskState.language = I18N[languageCode] ? languageCode : 'en';
  applyTranslations();
  const caption = document.getElementById('stepsCaption');
  const current = document.getElementById(`stepIndicator${kioskState.step || 1}`);
  if (caption && current) caption.textContent = current.textContent;
  if (kioskState.step === 3) renderQuestions();
  updateMicUi();

  // Restart voice input in the new language
  if (kioskState.isRecording && kioskState.recognition) {
    kioskState.restartAfterStop = true;
    try { kioskState.recognition.stop(); } catch (e) { /* not running */ }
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

// ---------- Steps ----------
function goToStep(stepNumber) {
  if (stepNumber === 2) {
    const aadhaarInput = document.getElementById('aadhaarInput');
    const nameInput = document.getElementById('nameInput');
    const ageInput = document.getElementById('ageInput');
    const genderInput = document.getElementById('genderInput');
    const aadhaar = aadhaarInput.value.replace(/\D/g, '');
    if (!/^\d{12}$/.test(aadhaar)) {
      notify(t('errAadhaar'), 'error');
      aadhaarInput.focus();
      return;
    }
    if (!nameInput.value.trim()) {
      notify(t('errName'), 'error');
      nameInput.focus();
      return;
    }
    const age = Number(ageInput.value);
    if (ageInput.value === '' || !Number.isInteger(age) || age < 0 || age > 120) {
      notify(t('errAge'), 'error');
      ageInput.focus();
      return;
    }
    if (!genderInput.value) {
      notify(t('errGender'), 'error');
      genderInput.focus();
      return;
    }
  }
  if (stepNumber === 3 && !document.getElementById('consentCheckbox').checked) {
    notify(t('errConsent'), 'error');
    return;
  }
  if (stepNumber === 4) {
    const complaint = document.getElementById('inputComplaint');
    if (complaint && !complaint.value.trim()) {
      notify(t('errComplaint'), 'error');
      complaint.focus();
      return;
    }
  }
  if (stepNumber !== 3) stopVoiceRecording();

  kioskState.step = stepNumber;
  for (let i = 1; i <= 5; i++) {
    const card = document.getElementById(`step${i}Card`);
    const indicator = document.getElementById(`stepIndicator${i}`);
    if (card) card.style.display = (i === stepNumber) ? 'block' : 'none';
    if (indicator) {
      if (i === stepNumber) indicator.className = 'badge badge-blue';
      else if (i < stepNumber) indicator.className = 'badge badge-green';
      else indicator.className = 'badge';
    }
  }

  const caption = document.getElementById('stepsCaption');
  const current = document.getElementById(`stepIndicator${stepNumber}`);
  if (caption && current) caption.textContent = current.textContent;

  if (stepNumber === 3) renderQuestions();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function selectMode(modeName) {
  kioskState.mode = modeName;
  const cardAllo = document.getElementById('modeAllopathic');
  const cardAyush = document.getElementById('modeAyush');
  if (!cardAllo || !cardAyush) return;

  const allo = modeName === 'ALLOPATHIC';
  cardAllo.classList.toggle('selected', allo);
  cardAyush.classList.toggle('selected', !allo);
  cardAllo.setAttribute('aria-checked', String(allo));
  cardAyush.setAttribute('aria-checked', String(!allo));
}

// ---------- Consent read aloud ----------
function pickVoice(langCode) {
  const voices = window.speechSynthesis.getVoices();
  const base = langCode.split('-')[0];
  return voices.find(v => v.lang === langCode) ||
    voices.find(v => v.lang.replace('_', '-').toLowerCase().startsWith(base + '-')) ||
    voices.find(v => v.lang.toLowerCase() === base) || null;
}

function playAudioConsent() {
  const text = t('consent');
  if (!('speechSynthesis' in window)) {
    notify(text, 'info');
    return;
  }
  const langCode = speechLangCodes[kioskState.language] || 'en-IN';
  const speak = () => {
    const voice = pickVoice(langCode);
    if (!voice && kioskState.language !== 'en') {
      notify(`${t('noVoiceForLang')} "${text}"`, 'info');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langCode;
    if (voice) utterance.voice = voice;
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  };
  // Voices load asynchronously the first time
  if (window.speechSynthesis.getVoices().length) speak();
  else window.speechSynthesis.onvoiceschanged = () => { window.speechSynthesis.onvoiceschanged = null; speak(); };
}

// ---------- Voice input (Web Speech API: Chrome / Edge, needs internet) ----------
function setVoiceStatus(text) {
  const status = document.getElementById('voiceStatus');
  if (status) status.textContent = text;
}

function getRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) return null;
  if (kioskState.recognition) return kioskState.recognition;

  const recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = true;

  recognition.onresult = event => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const text = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        const box = document.getElementById(kioskState.voiceTargetId) || document.getElementById('inputComplaint');
        if (box) {
          box.value = (box.value.trim() + ' ' + text.trim()).trim();
          box.dispatchEvent(new Event('input', { bubbles: true }));
        }
      } else {
        interim += text;
      }
    }
    setVoiceStatus(interim ? `${t('liveTranscript')}: "${interim}"` : t('micListening'));
  };

  recognition.onerror = event => {
    // Silence is normal: keep listening
    if (event.error === 'no-speech' || event.error === 'aborted') return;
    const messages = {
      'not-allowed': t('micBlocked'),
      'service-not-allowed': t('micBlocked'),
      'network': t('micNetwork'),
      'audio-capture': t('micNoMic'),
      'language-not-supported': t('micUnsupported')
    };
    kioskState.isRecording = false;
    updateMicUi();
    setVoiceStatus(messages[event.error] || t('micError'));
  };

  recognition.onend = () => {
    // Chrome stops after a pause or a language change: start again while the mic is ON
    if (kioskState.isRecording) {
      kioskState.restartAfterStop = false;
      recognition.lang = speechLangCodes[kioskState.language] || 'en-IN';
      setTimeout(() => {
        if (!kioskState.isRecording) return;
        try { recognition.start(); } catch (e) { /* already started */ }
      }, 250);
    }
  };

  kioskState.recognition = recognition;
  return recognition;
}

function toggleVoiceRecording() {
  if (kioskState.isRecording) {
    stopVoiceRecording();
    return;
  }
  const recognition = getRecognition();
  if (!recognition) {
    setVoiceStatus(t('micUnsupported'));
    return;
  }
  recognition.lang = speechLangCodes[kioskState.language] || 'en-IN';
  try {
    recognition.start();
    kioskState.isRecording = true;
  } catch (err) {
    kioskState.isRecording = false;
  }
  updateMicUi();
  if (kioskState.isRecording) setVoiceStatus(t('micListening'));
  const box = document.getElementById(kioskState.voiceTargetId);
  if (box) box.focus();
}

function stopVoiceRecording() {
  const wasRecording = kioskState.isRecording;
  kioskState.isRecording = false;
  if (kioskState.recognition) {
    try { kioskState.recognition.stop(); } catch (e) { /* not running */ }
  }
  updateMicUi();
  if (wasRecording) setVoiceStatus(t('micIdle'));
}

function updateMicUi() {
  const btn = document.getElementById('micBtn');
  const wave = document.getElementById('voiceVisualizer');
  if (!btn || !wave) return;
  document.body.classList.toggle('recording', kioskState.isRecording);
  btn.innerHTML = `${icon('mic')}<span></span>`;
  if (kioskState.isRecording) {
    btn.className = 'btn btn-danger';
    btn.querySelector('span').textContent = t('micStop');
    wave.style.opacity = '1';
  } else {
    btn.className = 'btn btn-outline';
    btn.querySelector('span').textContent = t('micStart');
    wave.style.opacity = '0.35';
    setVoiceStatus(t('micIdle'));
  }
}

// ---------- Questions ----------
function option(value, labelText, selected) {
  return `<option value="${value}" ${selected ? 'selected' : ''}>${labelText}</option>`;
}

function renderQuestions() {
  const container = document.getElementById('intakeQuestionsContainer');
  const sub = document.getElementById('kioskSubheading');
  sub.textContent = kioskState.mode === 'AYUSH' ? t('subAyush') : t('subAllo');

  // Re-render only when the mode or language changed, and keep typed answers
  const key = `${kioskState.mode}-${kioskState.language}`;
  if (kioskState.renderedKey === key) return;
  const saved = {};
  container.querySelectorAll('input, textarea, select').forEach(el => { saved[el.id] = el.value; });
  const firstRender = kioskState.renderedKey === null || !kioskState.renderedKey.startsWith(kioskState.mode);
  kioskState.renderedKey = key;

  const demo = kioskState.demo && firstRender;
  const commonFields = `
      <div class="grid-2">
        <div class="form-group">
          <label class="form-label">${t('past')}</label>
          <input type="text" id="inputPast" class="form-control" placeholder="${t('pastPh')}" value="${demo ? 'Hypertension (2 yrs), Hyperacidity' : ''}">
        </div>
        <div class="form-group">
          <label class="form-label">${t('allergies')}</label>
          <input type="text" id="inputAllergies" class="form-control" placeholder="${t('allergiesPh')}" value="${demo ? 'Penicillin (Rash)' : ''}">
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">${t('meds')}</label>
        <input type="text" id="inputMeds" class="form-control" placeholder="${t('medsPh')}" value="${demo ? 'Tab. Amlodipine 5mg OD, Sanjivani Vati 250mg BD' : ''}">
      </div>
  `;

  if (kioskState.mode === 'AYUSH') {
    container.innerHTML = `
      <div class="form-group">
        <label class="form-label">${t('complaintLabel')}</label>
        <textarea id="inputComplaint" class="form-control" rows="3" placeholder="${t('complaintPh')}">${demo ? 'Chest discomfort on climbing stairs and worsening joint pain in both knees for 2 weeks.' : ''}</textarea>
      </div>

      <div class="grid-2">
        <div class="form-group">
          <label class="form-label">${t('prakriti')}</label>
          <select id="inputPrakriti" class="form-control">
            ${option('', t('notSure'))}
            ${option('Vata-Pitta', 'Vata-Pitta', demo)}
            ${option('Kapha-Pitta', 'Kapha-Pitta')}
            ${option('Vata-Kapha', 'Vata-Kapha')}
            ${option('Tridoshaja', 'Tridoshaja')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">${t('agni')}</label>
          <select id="inputAgni" class="form-control">
            ${option('', t('notSure'))}
            ${option('Manda (Sluggish digestion)', 'Manda (Sluggish / Low appetite)', demo)}
            ${option('Tikshna (Intense)', 'Tikshna (Intense / Acidic)')}
            ${option('Vishama (Irregular)', 'Vishama (Irregular / Bloating)')}
            ${option('Sama (Balanced)', 'Sama (Balanced)')}
          </select>
        </div>
      </div>

      <div class="grid-2">
        <div class="form-group">
          <label class="form-label">${t('koshtha')}</label>
          <select id="inputKoshtha" class="form-control">
            ${option('', t('notSure'))}
            ${option('Krura (Constipated / Hard)', 'Krura (Hard / Constipated)', demo)}
            ${option('Mridu (Loose / Soft)', 'Mridu (Loose / Frequent)')}
            ${option('Madhyama (Regular)', 'Madhyama (Regular)')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">${t('ahara')}</label>
          <input type="text" id="inputAhara" class="form-control" placeholder="${t('aharaPh')}" value="${demo ? 'High spicy & fried food, irregular night sleep' : ''}">
        </div>
      </div>
      ${commonFields}
    `;
  } else {
    container.innerHTML = `
      <div class="form-group">
        <label class="form-label">${t('complaintLabel')}</label>
        <textarea id="inputComplaint" class="form-control" rows="3" placeholder="${t('complaintPh')}">${demo ? 'Chest discomfort on climbing stairs for 2 weeks.' : ''}</textarea>
      </div>

      <div class="form-group">
        <label class="form-label">${t('socrates')}</label>
        <input type="text" id="inputSOCRATES" class="form-control" placeholder="${t('socratesPh')}" value="${demo ? 'Heavy pressure on chest while climbing stairs, subsides with rest' : ''}">
      </div>
      ${commonFields}
    `;
  }

  // Put back anything the patient had already typed
  Object.entries(saved).forEach(([id, value]) => {
    const el = document.getElementById(id);
    if (el && value) el.value = value;
  });
  if (!document.getElementById(kioskState.voiceTargetId)) kioskState.voiceTargetId = 'inputComplaint';
}

// ---------- Red flags ----------
function triggerRedFlag(flagKey) {
  const englishText = I18N.en[flagKey + 'Text'] || flagKey; // the doctor sees English
  if (!kioskState.redFlags.includes(englishText)) kioskState.redFlags.push(englishText);
  document.getElementById('redFlagText').textContent = `"${t(flagKey)}"`;
  document.getElementById('redFlagModal').style.display = 'flex';
}

function closeRedFlagModal() {
  document.getElementById('redFlagModal').style.display = 'none';
}

// ---------- Documents ----------
function triggerFileUpload() {
  document.getElementById('fileInput').click();
}

function setList(listId, items) {
  const list = document.getElementById(listId);
  if (!list) return;
  list.innerHTML = '';
  (items.length ? items : [t('noneFound')]).forEach(item => {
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

// ---------- Submit ----------
function valueOf(id) {
  const el = document.getElementById(id);
  return el ? el.value.trim() : '';
}

async function submitKioskIntake() {
  const submitBtn = document.getElementById('submitIntakeBtn');
  if (!/^\d{12}$/.test(valueOf('aadhaarInput').replace(/\D/g, ''))) {
    notify(t('errAadhaar'), 'error');
    goToStep(1);
    return;
  }
  if (!document.getElementById('consentCheckbox').checked) {
    notify(t('errConsent'), 'error');
    goToStep(2);
    return;
  }
  const chiefComplaint = valueOf('inputComplaint');
  if (!chiefComplaint) {
    notify(t('errComplaint'), 'error');
    goToStep(3);
    return;
  }

  const normalizedAadhaar = valueOf('aadhaarInput').replace(/\D/g, '');
  const ayushData = kioskState.mode === 'AYUSH' ? {
    prakriti: valueOf('inputPrakriti'),
    agni: valueOf('inputAgni'),
    koshtha: valueOf('inputKoshtha'),
    aharaVihara: valueOf('inputAhara')
  } : null;

  const payload = {
    aadhaarId: normalizedAadhaar,
    name: valueOf('nameInput'),
    age: Number(valueOf('ageInput')),
    gender: valueOf('genderInput'),
    phone: valueOf('phoneInput'),
    mode: kioskState.mode,
    language: kioskState.language,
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
          note.textContent = t('emergencyNote');
          note.style.display = 'block';
        } else if (data.patient.priority === 'URGENT') {
          note.textContent = t('urgentNote');
          note.style.display = 'block';
        } else {
          note.style.display = 'none';
        }
      }
      goToStep(5);
    } else {
      notify(t('errSubmit') + (data.error || ''), 'error');
    }
  } catch (err) {
    console.error('Submission failed:', err);
    notify(t('errNetwork'), 'error');
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

function resetKiosk() {
  window.location.reload();
}
