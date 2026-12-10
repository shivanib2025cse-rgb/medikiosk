let kioskState = {
  step: 1,
  mode: 'AYUSH', // Default AYUSH mode per Ministry of Ayush prompt
  language: 'en',
  isRecording: true,
  redFlags: [],
  ayushData: {
    prakriti: 'Vata-Pitta',
    vikriti: 'Vata-Kapa Imbalance with Agni-Mandya',
    agni: 'Manda (Sluggish digestion)',
    koshtha: 'Krura (Constipated)',
    aharaVihara: 'Spicy & fried foods, irregular meals'
  },
  scannedDocs: []
};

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

document.addEventListener('DOMContentLoaded', () => {
  const languageSelect = document.getElementById('langSelect');
  if (languageSelect) {
    languageSelect.addEventListener('change', event => {
      kioskState.language = event.target.value;
      applyLanguage(event.target.value);
    });
  }
  selectMode(kioskState.mode);
});

function applyLanguage(languageCode) {
  const content = languageContent[languageCode] || languageContent.en;
  const consentText = document.getElementById('consentAudioText');
  if (consentText) consentText.innerText = `"${content.consent}"`;
  const listenButton = document.querySelector('button[onclick="playAudioConsent()"]');
  if (listenButton) listenButton.innerHTML = `▶ ${content.listenLabel}`;
  if (kioskState.step === 3) {
    const sub = document.getElementById('kioskSubheading');
    if (sub) sub.innerText = content.listening;
  }
}

function goToStep(stepNumber) {
  if (stepNumber === 2) {
    const aadhaarInput = document.getElementById('aadhaarInput');
    const nameInput = document.getElementById('nameInput');
    const ageInput = document.getElementById('ageInput');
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
    if (!ageInput.value || Number(ageInput.value) < 1 || Number(ageInput.value) > 120) {
      alert('Please enter a valid patient age.');
      ageInput.focus();
      return;
    }
  }
  if (stepNumber === 3 && !document.getElementById('consentCheckbox').checked) {
    alert('Patient consent is required before starting clinical intake.');
    return;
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
}

function selectMode(modeName) {
  kioskState.mode = modeName;
  const cardAllo = document.getElementById('modeAllopathic');
  const cardAyush = document.getElementById('modeAyush');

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
  alert(`▶ Playing DPDP Act 2023 Consent Guidance:\n\n"${content.consent}"`);
}

function toggleVoiceRecording() {
  const btn = document.getElementById('micBtn');
  const status = document.getElementById('voiceStatus');
  const wave = document.getElementById('voiceVisualizer');

  kioskState.isRecording = !kioskState.isRecording;
  if (kioskState.isRecording) {
    btn.className = 'btn btn-danger';
    btn.innerHTML = '🎙️ Mic ON';
    status.innerText = 'Live Transcript: "सीने में भारीपन और दोनों घुटनों में दर्द है..."';
    wave.style.opacity = '1';
  } else {
    btn.className = 'btn btn-outline';
    btn.innerHTML = '🎙️ Mic Muted';
    status.innerText = 'Voice recording paused. Tap options below to answer.';
    wave.style.opacity = '0.3';
  }
}

function renderQuestions() {
  const container = document.getElementById('intakeQuestionsContainer');
  const sub = document.getElementById('kioskSubheading');
  
  if (kioskState.mode === 'AYUSH') {
    sub.innerText = 'AYUSH Mode: Capturing Dashavidha Pariksha & Ayurvedic Parameters';
    container.innerHTML = `
      <div class="form-group">
        <label class="form-label">Chief Complaint & Primary Symptoms (मुख्य लक्षण)</label>
        <textarea id="inputComplaint" class="form-control" rows="2">Chest discomfort on climbing stairs and worsening joint pain in both knees for 2 weeks.</textarea>
      </div>

      <div class="grid-2">
        <div class="form-group">
          <label class="form-label">Prakriti (Physical Constitution)</label>
          <select id="inputPrakriti" class="form-control" onchange="kioskState.ayushData.prakriti = this.value">
            <option value="Vata-Pitta" selected>Vata-Pitta (Predominant Air & Fire)</option>
            <option value="Kapha-Pitta">Kapha-Pitta</option>
            <option value="Vata-Kapha">Vata-Kapha</option>
            <option value="Tridoshaja">Tridoshaja</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Agni (Digestive Fire Capacity)</label>
          <select id="inputAgni" class="form-control" onchange="kioskState.ayushData.agni = this.value">
            <option value="Manda (Sluggish digestion)" selected>Manda (Sluggish / Low appetite)</option>
            <option value="Tikshna (Intense)">Tikshna (Intense / Acidic)</option>
            <option value="Vishama (Irregular)">Vishama (Irregular bloating)</option>
            <option value="Sama (Balanced)">Sama (Balanced)</option>
          </select>
        </div>
      </div>

      <div class="grid-2">
        <div class="form-group">
          <label class="form-label">Koshtha (Bowel Nature & Evacuation)</label>
          <select id="inputKoshtha" class="form-control" onchange="kioskState.ayushData.koshtha = this.value">
            <option value="Krura (Constipated / Hard)" selected>Krura (Hard / Constipated)</option>
            <option value="Mridu (Loose / Soft)">Mridu (Loose / Frequent)</option>
            <option value="Madhyama (Regular)">Madhyama (Regular)</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Ahara-Vihara (Diet & Lifestyle Habits)</label>
          <input type="text" id="inputAhara" class="form-control" value="High spicy & fried food, irregular night sleep">
        </div>
      </div>
    `;
  } else {
    sub.innerText = 'Allopathic Mode: Capturing SOCRATES HPI & Review of Systems';
    container.innerHTML = `
      <div class="form-group">
        <label class="form-label">Chief Complaint & Duration</label>
        <textarea id="inputComplaint" class="form-control" rows="2">Chest discomfort on climbing stairs for 2 weeks.</textarea>
      </div>

      <div class="grid-2">
        <div class="form-group">
          <label class="form-label">Onset & Character (SOCRATES)</label>
          <input type="text" id="inputSOCRATES" class="form-control" value="Heavy pressure on chest while climbing stairs, subsides with rest">
        </div>
        <div class="form-group">
          <label class="form-label">Past Medical History</label>
          <input type="text" id="inputPast" class="form-control" value="Hypertension (2 yrs), Dyslipidemia">
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Current Medications</label>
        <input type="text" id="inputMeds" class="form-control" value="Tab. Amlodipine 5mg OD, Tab. Atorvastatin 10mg HS">
      </div>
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

function handleFileSelect(event) {
  const file = event.target.files[0];
  if (file) {
    document.getElementById('ocrFileName').innerText = file.name;
    document.getElementById('ocrResultBox').style.display = 'block';

    kioskState.scannedDocs.push({
      fileName: file.name,
      extractedMeds: ["Tab. Amlodipine 5mg OD", "Sanjivani Vati 250mg BD"],
      outOfBounds: ["HbA1c: 8.5% (HIGH)", "Total Cholesterol: 235 mg/dL (HIGH)"]
    });
  }
}

async function submitKioskIntake() {
  const name = document.getElementById('nameInput').value;
  const aadhaarId = document.getElementById('aadhaarInput').value;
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

  const normalizedAadhaar = aadhaarId.replace(/\D/g, '');
  const age = parseInt(document.getElementById('ageInput').value) || 52;
  const gender = document.getElementById('genderInput').value;

  const complaintElement = document.getElementById('inputComplaint');
  const chiefComplaint = complaintElement ? complaintElement.value : "Exertional chest discomfort and joint pain";

  const ayushData = { ...kioskState.ayushData };
  const prakritiElement = document.getElementById('inputPrakriti');
  const agniElement = document.getElementById('inputAgni');
  const koshthaElement = document.getElementById('inputKoshtha');
  const aharaElement = document.getElementById('inputAhara');
  if (prakritiElement) ayushData.prakriti = prakritiElement.value;
  if (agniElement) ayushData.agni = agniElement.value;
  if (koshthaElement) ayushData.koshtha = koshthaElement.value;
  if (aharaElement) ayushData.aharaVihara = aharaElement.value;

  const socratesElement = document.getElementById('inputSOCRATES');
  const pastElement = document.getElementById('inputPast');
  const medsElement = document.getElementById('inputMeds');

  const payload = {
    aadhaarId: normalizedAadhaar,
    abhaId: `91-${normalizedAadhaar.slice(0, 4)}-${normalizedAadhaar.slice(4, 8)}-${normalizedAadhaar.slice(8)}`,
    name,
    age,
    gender,
    phone: "+91 98765 43210",
    mode: kioskState.mode,
    chiefComplaint,
    hpi: socratesElement ? socratesElement.value : "Patient reports 2-week history of exertion-induced chest heaviness and knee joint pain.",
    pastHistory: pastElement ? pastElement.value : "Hypertension, Hyperacidity",
    medications: medsElement ? medsElement.value.split(',').map(value => value.trim()).filter(Boolean) : ["Tab. Amlodipine 5mg OD", "Sanjivani Vati 250mg BD"],
    allergies: "Penicillin",
    ayushData,
    redFlags: kioskState.redFlags,
    scannedDocs: kioskState.scannedDocs.length ? kioskState.scannedDocs : [
      { fileName: "Prescription_AIIA_Nov2025.jpg", extractedMeds: ["Sanjivani Vati", "Yograj Guggulu"] }
    ]
  };

  try {
    const res = await fetch('/api/kiosk/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (data.success) {
      document.getElementById('tokenDisplay').innerText = data.patient.tokenNumber;
      document.getElementById('tokenPatientName').innerText = data.patient.name;
      goToStep(5);
    } else {
      alert("Error submitting intake: " + data.message);
    }
  } catch (err) {
    console.error("Submission failed:", err);
    alert("Unable to submit the intake. Please check the connection and try again.");
  }
}
