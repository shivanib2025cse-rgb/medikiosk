const http = require('http');
const fs = require('fs');
const path = require('path');
const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const MAX_BODY_BYTES = 1024 * 1024; // 1 MB
const DEFAULT_DOCTOR = process.env.DOCTOR_NAME || 'Dr. A. K. Shastri (AIIA OPD)';
const HOSPITAL_NAME = process.env.HOSPITAL_NAME || 'MediKiosk OPD';

// Seed data (used only the first time, before data/db.json exists)
const seedDb = {
  patients: {
    "987654321098": {
      aadhaarId: "987654321098",
      abhaId: "91-8765-4321-0987",
      name: "Ramesh Sharma",
      age: 52,
      gender: "Male",
      phone: "+91 98765 43210",
      bloodGroup: "B+",
      records: [
        {
          date: "2025-11-14",
          hospital: "All India Institute of Ayurveda (AIIA), New Delhi",
          doctor: "Dr. A. K. Shastri",
          department: "Kaya Chikitsa (General Medicine)",
          chiefComplaint: "Chronic acidity, bloating, and joint pain in knees for 3 months",
          prakriti: "Vata-Pitta",
          agni: "Manda (Sluggish digestion)",
          diagnoses: ["Amavata (Rheumatoid Arthritis)", "Amlapitta (Hyperacidity)"],
          prescriptions: [
            { medication: "Sanjivani Vati", dosage: "250mg", frequency: "BD after meal", duration: "30 days" },
            { medication: "Yograj Guggulu", dosage: "500mg", frequency: "BD with lukewarm water", duration: "30 days" }
          ],
          labs: [
            { testName: "RA Factor", result: "Positive (45 IU/mL)", status: "HIGH", date: "2025-11-14" },
            { testName: "Serum Uric Acid", result: "7.2 mg/dL", status: "HIGH", date: "2025-11-14" }
          ]
        },
        {
          date: "2025-08-20",
          hospital: "AIIMS New Delhi",
          doctor: "Dr. Priya Narang",
          department: "Cardiology",
          chiefComplaint: "Mild exertional breathlessness, hypertension check-up",
          diagnoses: ["Essential Hypertension", "Dyslipidemia"],
          prescriptions: [
            { medication: "Tab. Amlodipine", dosage: "5mg", frequency: "OD morning", duration: "90 days" },
            { medication: "Tab. Atorvastatin", dosage: "10mg", frequency: "HS night", duration: "90 days" }
          ],
          labs: [
            { testName: "Total Cholesterol", result: "235 mg/dL", status: "HIGH", date: "2025-08-20" },
            { testName: "HbA1c", result: "6.8%", status: "PRE-DIABETIC", date: "2025-08-20" }
          ]
        }
      ]
    },
    "123456789012": {
      aadhaarId: "123456789012",
      abhaId: "12-3456-7890-1234",
      name: "Sunita Devi",
      age: 44,
      gender: "Female",
      phone: "+91 91234 56789",
      bloodGroup: "O+",
      records: [
        {
          date: "2026-01-10",
          hospital: "Safdarjung Hospital",
          doctor: "Dr. R. S. Verma",
          department: "Endocrinology",
          chiefComplaint: "Type 2 Diabetes Mellitus follow-up, burning sensation in feet",
          diagnoses: ["Type 2 Diabetes Mellitus", "Diabetic Peripheral Neuropathy"],
          prescriptions: [
            { medication: "Tab. Metformin", dosage: "500mg", frequency: "BD after meal", duration: "60 days" },
            { medication: "Cap. Pregabalin", dosage: "75mg", frequency: "HS night", duration: "30 days" }
          ],
          labs: [
            { testName: "Fasting Blood Sugar", result: "185 mg/dL", status: "HIGH", date: "2026-01-10" },
            { testName: "HbA1c", result: "8.7%", status: "HIGH", date: "2026-01-10" }
          ]
        }
      ]
    }
  },
  opdQueue: [
    {
      id: "PAT-1001",
      tokenNumber: "OPD-042",
      aadhaarId: "987654321098",
      abhaId: "91-8765-4321-0987",
      name: "Ramesh Sharma",
      age: 52,
      gender: "Male",
      phone: "+91 98765 43210",
      mode: "AYUSH",
      priority: "URGENT",
      redFlags: ["Substernal tightness on exertion (Mild)"],
      status: "WAITING",
      timestamp: "10:15 AM",
      intakeData: {
        chiefComplaint: "Chest discomfort on climbing stairs and worsening joint pain in both knees for 2 weeks.",
        hpi: "Onset 14 days ago. Characterized as heavy pressure over chest on exertion, subsides with rest.",
        ayushData: {
          prakriti: "Vata-Pitta",
          vikriti: "Vata-Kapa Imbalance with Agni-Mandya",
          agni: "Manda (Sluggish digestion)",
          koshtha: "Krura (Constipated)",
          aharaVihara: "High spicy & oily food, irregular sleep timings"
        },
        pastHistory: "Hypertension (2 yrs), Hyperacidity (5 yrs)",
        medications: ["Tab. Amlodipine 5mg OD", "Sanjivani Vati 250mg BD"],
        allergies: "Penicillin (Rash)",
        scannedDocs: [
          { fileName: "Prescription_AIIA_Nov2025.jpg", extractedMeds: ["Sanjivani Vati", "Yograj Guggulu"] },
          { fileName: "LabReport_AIIMS_Aug2025.pdf", outOfBounds: ["Cholesterol 235 mg/dL", "HbA1c 6.8%"] }
        ]
      },
      summary: "Patient Ramesh Sharma (52M) presents with exertional chest heaviness and bilateral knee arthralgia for 2 weeks. AYUSH evaluation shows Vata-Pitta Prakriti with Vata-Kapa Vikriti and Agni Mandya. Past history of Hypertension and Hyperacidity. Scanned docs confirm prior dyslipidemia (Cholesterol 235 mg/dL). Mild red flag detected for exertional chest tightness."
    },
    {
      id: "PAT-1002",
      tokenNumber: "OPD-043",
      aadhaarId: "123456789012",
      abhaId: "12-3456-7890-1234",
      name: "Sunita Devi",
      age: 44,
      gender: "Female",
      phone: "+91 91234 56789",
      mode: "ALLOPATHIC",
      priority: "ROUTINE",
      redFlags: [],
      status: "WAITING",
      timestamp: "10:22 AM",
      intakeData: {
        chiefComplaint: "Routine Diabetes follow-up and burning sensation in soles of feet.",
        hpi: "Patient reports tingling and burning pain in feet at night for 1 month.",
        pastHistory: "Type 2 Diabetes Mellitus (4 yrs)",
        medications: ["Tab. Metformin 500mg BD"],
        allergies: "None reported",
        scannedDocs: [
          { fileName: "Lab_Safdarjung_Jan2026.pdf", outOfBounds: ["Fasting Blood Sugar 185 mg/dL", "HbA1c 8.7% HIGH"] }
        ]
      },
      summary: "Sunita Devi (44F) presents for T2DM follow-up with diabetic peripheral neuropathy symptoms (burning feet). Prior lab report shows uncontrolled hyperglycemia (HbA1c 8.7%)."
    }
  ],
  labOrders: [
    {
      orderId: "LAB-8801",
      tokenNumber: "OPD-042",
      patientName: "Ramesh Sharma",
      aadhaarId: "987654321098",
      doctorName: "Dr. A. K. Shastri (AIIA OPD)",
      testsRequested: ["ECG 12-Lead", "Lipid Profile", "HbA1c", "Serum Uric Acid"],
      status: "PENDING",
      requestedAt: "10:30 AM",
      results: []
    }
  ],
  prescriptions: [
    {
      rxId: "RX-9901",
      tokenNumber: "OPD-042",
      patientName: "Ramesh Sharma",
      aadhaarId: "987654321098",
      doctorName: "Dr. A. K. Shastri (AIIA OPD)",
      medicines: [
        { name: "Punamava Mandoor", dosage: "500mg", instructions: "BD after meal" },
        { name: "Yograj Guggulu", dosage: "500mg", instructions: "BD with warm water" },
        { name: "Tab. Sorbitrate", dosage: "5mg", instructions: "Sublingual SOS" }
      ],
      pharmacyTarget: "AIIA Central Hospital Pharmacy & Jan Aushadhi Kendra",
      status: "READY_FOR_DISPENSE",
      timestamp: "10:35 AM"
    }
  ],
  counters: { token: 43, patient: 1002, lab: 8801, rx: 9901 }
};

// ---------- Persistence ----------
function loadDb() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const data = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
      data.counters = Object.assign({}, seedDb.counters, data.counters || {});
      return data;
    }
  } catch (err) {
    console.error('Could not read data/db.json, starting from seed data:', err.message);
  }
  return JSON.parse(JSON.stringify(seedDb));
}

const db = loadDb();

function saveDb() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, DB_FILE);
  } catch (err) {
    console.error('Failed to save data:', err.message);
  }
}

// ---------- Helpers ----------
const EMERGENCY_TERMS = [
  'chest pain', 'crushing chest', 'chest tightness', 'stroke', 'facial asymmetry', 'face drooping',
  'arm weakness', 'slurred speech', 'cannot breathe', "can't breathe", 'difficulty breathing',
  'breathlessness at rest', 'severe bleeding', 'unconscious', 'fainted', 'seizure', 'fits',
  'suicidal', 'poison', 'snake bite', 'severe burn',
  // Hindi / Tamil common phrases
  'सीने में दर्द', 'सीने में तेज़ दर्द', 'सांस नहीं', 'बेहोश',
  'நெஞ்சு வலி', 'நெஞ்சுவலி', 'மூச்சு திணறல்', 'மயக்கம்',
  'ఛాతీ నొప్పి', 'ఊపిరి ఆడటం లేదు', 'స్పృహ తప్పి'
];
const URGENT_TERMS = [
  'chest discomfort', 'chest heaviness', 'palpitation', 'high fever', 'blood in', 'vomiting blood',
  'severe pain', 'severe headache', 'breathless', 'pregnan', 'dizziness'
];

function cleanText(value, maxLen = 2000) {
  if (value === undefined || value === null) return '';
  return String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLen);
}

function cleanList(value, maxItems = 30) {
  if (!Array.isArray(value)) return [];
  return value.map(v => cleanText(v, 300)).filter(Boolean).slice(0, maxItems);
}

function triage(texts, redFlags) {
  const haystack = texts.concat(redFlags).join(' ').toLowerCase();
  if (EMERGENCY_TERMS.some(t => haystack.includes(t.toLowerCase()))) return 'EMERGENCY';
  if (redFlags.length > 0 || URGENT_TERMS.some(t => haystack.includes(t))) return 'URGENT';
  return 'ROUTINE';
}

const PRIORITY_ORDER = { EMERGENCY: 0, URGENT: 1, ROUTINE: 2 };
function sortedQueue(includeCompleted) {
  return db.opdQueue
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => includeCompleted || p.status !== 'COMPLETED')
    .sort((a, b) => (PRIORITY_ORDER[a.p.priority] - PRIORITY_ORDER[b.p.priority]) || (a.i - b.i))
    .map(({ p }) => p);
}

function nowTime() {
  return new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
}
function today() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); // YYYY-MM-DD
}

// Find (or create) the UHR encounter for this OPD visit, so lab results,
// prescriptions and the doctor's summary all land in the patient's record.
function getVisitRecord(aadhaarId, tokenNumber, fallback) {
  let patient = db.patients[aadhaarId];
  if (!patient) {
    patient = {
      aadhaarId,
      abhaId: fallback.abhaId || '',
      name: fallback.name || 'Unknown',
      age: fallback.age || null,
      gender: fallback.gender || '',
      phone: fallback.phone || '',
      bloodGroup: '',
      records: []
    };
    db.patients[aadhaarId] = patient;
  }
  let record = patient.records.find(r => r.visitToken === tokenNumber);
  if (!record) {
    record = {
      visitToken: tokenNumber,
      date: today(),
      hospital: HOSPITAL_NAME,
      doctor: DEFAULT_DOCTOR,
      mode: fallback.mode === 'ALLOPATHIC' ? 'ALLOPATHIC' : 'AYUSH',
      department: fallback.mode === 'ALLOPATHIC' ? 'General OPD' : 'AYUSH OPD',
      chiefComplaint: fallback.chiefComplaint || '',
      diagnoses: [],
      prescriptions: [],
      labs: []
    };
    patient.records.unshift(record);
  }
  return record;
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
  let parsedUrl;
  try {
    parsedUrl = new URL(req.url, 'http://localhost');
  } catch (err) {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    res.end('Bad Request');
    return;
  }
  const pathname = parsedUrl.pathname;
  const method = req.method;

  // Basic security headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');

  if (method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const sendJson = (statusCode, payload) => {
    res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(payload));
  };

  // Parse JSON body with a size limit; replies 400/413 itself on bad input
  const getJsonBody = (cb) => {
    let body = '';
    let tooLarge = false;
    req.on('data', chunk => {
      if (tooLarge) return;
      body += chunk.toString();
      if (body.length > MAX_BODY_BYTES) {
        tooLarge = true;
        sendJson(413, { success: false, error: 'Request is too large.' });
        req.destroy();
      }
    });
    req.on('end', () => {
      if (tooLarge) return;
      let data;
      try {
        data = body ? JSON.parse(body) : {};
      } catch (err) {
        sendJson(400, { success: false, error: 'Invalid JSON in request body.' });
        return;
      }
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        sendJson(400, { success: false, error: 'Request body must be a JSON object.' });
        return;
      }
      try {
        cb(data);
      } catch (err) {
        console.error(err);
        sendJson(500, { success: false, error: 'Internal server error.' });
      }
    });
  };

  // --- API ROUTING ---

  // API 1: Kiosk Submit
  if (pathname === '/api/kiosk/submit' && method === 'POST') {
    getJsonBody(data => {
      const aadhaarId = String(data.aadhaarId || '').replace(/\D/g, '');
      const name = cleanText(data.name, 100);
      const chiefComplaint = cleanText(data.chiefComplaint, 1000);
      const age = Number(data.age);
      const gender = cleanText(data.gender, 20);
      const mode = data.mode === 'ALLOPATHIC' ? 'ALLOPATHIC' : 'AYUSH';

      if (!/^\d{12}$/.test(aadhaarId)) {
        return sendJson(400, { success: false, error: 'A valid 12-digit Aadhaar ID is required.' });
      }
      if (!name || !chiefComplaint) {
        return sendJson(400, { success: false, error: 'Patient name and chief complaint are required.' });
      }
      if (!Number.isInteger(age) || age < 0 || age > 120) {
        return sendJson(400, { success: false, error: 'A valid age (0–120) is required.' });
      }
      if (!['Male', 'Female', 'Other'].includes(gender)) {
        return sendJson(400, { success: false, error: 'Please select a gender.' });
      }
      if (data.consent !== true) {
        return sendJson(400, { success: false, error: 'Patient consent is required.' });
      }

      const phone = cleanText(data.phone, 20);
      const hpi = cleanText(data.hpi, 2000);
      const pastHistory = cleanText(data.pastHistory, 1000);
      const allergies = cleanText(data.allergies, 300);
      const medications = cleanList(data.medications);
      const redFlags = cleanList(data.redFlags, 10);
      const scannedDocs = Array.isArray(data.scannedDocs) ? data.scannedDocs.slice(0, 10).map(d => ({
        fileName: cleanText(d && d.fileName, 200),
        extractedMeds: cleanList(d && d.extractedMeds),
        outOfBounds: cleanList(d && d.outOfBounds),
        simulated: Boolean(d && d.simulated)
      })).filter(d => d.fileName) : [];

      let ayushData = null;
      if (mode === 'AYUSH' && data.ayushData && typeof data.ayushData === 'object') {
        ayushData = {};
        ['prakriti', 'vikriti', 'agni', 'koshtha', 'aharaVihara'].forEach(k => {
          ayushData[k] = cleanText(data.ayushData[k], 200);
        });
      }

      const priority = triage([chiefComplaint, hpi], redFlags);
      db.counters.patient += 1;
      db.counters.token += 1;
      const id = `PAT-${db.counters.patient}`;
      const tokenNumber = `OPD-${String(db.counters.token).padStart(3, '0')}`;
      const abhaId = cleanText(data.abhaId, 20) ||
        (db.patients[aadhaarId] && db.patients[aadhaarId].abhaId) ||
        `91-${aadhaarId.slice(0, 4)}-${aadhaarId.slice(4, 8)}-${aadhaarId.slice(8)}`;

      let summaryText = `Patient ${name} (${age}${gender[0]}) presents with ${chiefComplaint}`;
      if (!/[.!?]$/.test(summaryText)) summaryText += '.';
      if (hpi) summaryText += ` History: ${hpi}.`;
      if (ayushData) {
        summaryText += ` AYUSH Assessment: Prakriti - ${ayushData.prakriti || 'N/A'}, Agni - ${ayushData.agni || 'N/A'}, Koshtha - ${ayushData.koshtha || 'N/A'}.`;
      }
      summaryText += ` Past History: ${pastHistory || 'None reported'}.`;
      summaryText += ` Allergies: ${allergies || 'Not recorded'}.`;
      if (redFlags.length) summaryText += ` [RED FLAGS: ${redFlags.join('; ')}]`;
      if (priority === 'EMERGENCY' && !redFlags.length) summaryText += ' [AUTO-TRIAGE: emergency keywords found in complaint]';

      const newPatientEntry = {
        id,
        tokenNumber,
        aadhaarId,
        abhaId,
        name,
        age,
        gender,
        phone,
        mode,
        priority,
        redFlags,
        status: 'WAITING',
        timestamp: nowTime(),
        intakeData: { chiefComplaint, hpi, ayushData, pastHistory, medications, allergies, scannedDocs },
        summary: summaryText
      };
      db.opdQueue.push(newPatientEntry);

      // Create / update the patient's Unified Health Record
      const existing = db.patients[aadhaarId];
      if (existing) {
        Object.assign(existing, { name, age, gender, abhaId, phone: phone || existing.phone });
      }
      const record = getVisitRecord(aadhaarId, tokenNumber, { abhaId, name, age, gender, phone, mode, chiefComplaint });
      if (ayushData) {
        record.prakriti = ayushData.prakriti;
        record.agni = ayushData.agni;
      }

      saveDb();
      sendJson(200, { success: true, message: 'Intake submitted successfully.', patient: newPatientEntry });
    });
    return;
  }

  // API 2: Doctor Queue (completed patients hidden unless ?all=1)
  if (pathname === '/api/doctor/queue' && method === 'GET') {
    sendJson(200, { success: true, queue: sortedQueue(parsedUrl.searchParams.get('all') === '1') });
    return;
  }

  // API 3: Update Summary
  if (pathname === '/api/doctor/update-summary' && method === 'POST') {
    getJsonBody(data => {
      const p = db.opdQueue.find(item => item.id === data.patientId);
      if (!p) return sendJson(404, { success: false, error: 'Patient not found.' });
      const summary = cleanText(data.summary, 5000);
      if (!summary) return sendJson(400, { success: false, error: 'Summary cannot be empty.' });

      p.summary = summary;
      if (['WAITING', 'IN_CONSULTATION', 'COMPLETED'].includes(data.status)) p.status = data.status;

      const record = getVisitRecord(p.aadhaarId, p.tokenNumber, p);
      record.summary = summary;
      record.doctor = cleanText(data.doctorName, 100) || DEFAULT_DOCTOR;
      const diagnoses = cleanList(data.diagnoses);
      if (diagnoses.length) record.diagnoses = diagnoses;

      saveDb();
      sendJson(200, { success: true, message: 'Summary updated.', patient: p });
    });
    return;
  }

  // API 4: Lab Order
  if (pathname === '/api/doctor/lab-order' && method === 'POST') {
    getJsonBody(data => {
      const p = db.opdQueue.find(item => item.id === data.patientId);
      if (!p) return sendJson(404, { success: false, error: 'Patient not found.' });
      const testsRequested = cleanList(data.testsRequested, 20);
      if (!testsRequested.length) return sendJson(400, { success: false, error: 'Select at least one test.' });

      db.counters.lab += 1;
      const newOrder = {
        orderId: `LAB-${db.counters.lab}`,
        patientId: p.id,
        tokenNumber: p.tokenNumber,
        patientName: p.name,
        aadhaarId: p.aadhaarId,
        doctorName: cleanText(data.doctorName, 100) || DEFAULT_DOCTOR,
        testsRequested,
        status: 'PENDING',
        requestedAt: nowTime(),
        results: []
      };
      db.labOrders.unshift(newOrder);
      saveDb();
      sendJson(200, { success: true, message: 'Lab order dispatched.', order: newOrder });
    });
    return;
  }

  // API 5: E-Prescription
  if (pathname === '/api/doctor/prescription' && method === 'POST') {
    getJsonBody(data => {
      const p = db.opdQueue.find(item => item.id === data.patientId);
      if (!p) return sendJson(404, { success: false, error: 'Patient not found.' });
      const medicines = (Array.isArray(data.medicines) ? data.medicines : []).slice(0, 30).map(m => ({
        name: cleanText(m && m.name, 200),
        dosage: cleanText(m && m.dosage, 50),
        instructions: cleanText(m && m.instructions, 200)
      })).filter(m => m.name);
      if (!medicines.length) return sendJson(400, { success: false, error: 'Add at least one medicine.' });

      db.counters.rx += 1;
      const newRx = {
        rxId: `RX-${db.counters.rx}`,
        patientId: p.id,
        tokenNumber: p.tokenNumber,
        patientName: p.name,
        aadhaarId: p.aadhaarId,
        doctorName: cleanText(data.doctorName, 100) || DEFAULT_DOCTOR,
        medicines,
        pharmacyTarget: cleanText(data.pharmacyTarget, 200) || 'AIIA Central Pharmacy',
        status: 'READY_FOR_DISPENSE',
        timestamp: nowTime()
      };
      db.prescriptions.unshift(newRx);

      const record = getVisitRecord(p.aadhaarId, p.tokenNumber, p);
      medicines.forEach(m => record.prescriptions.push({
        medication: m.name, dosage: m.dosage || '', frequency: m.instructions || '', duration: ''
      }));

      saveDb();
      sendJson(200, { success: true, message: 'Prescription dispatched.', prescription: newRx });
    });
    return;
  }

  // API 6: Aadhaar UHR Lookup
  if (pathname.startsWith('/api/uhr/') && method === 'GET') {
    const aadhaarId = pathname.replace('/api/uhr/', '').replace(/[^0-9]/g, '');
    if (!/^\d{12}$/.test(aadhaarId)) {
      return sendJson(400, { success: false, error: 'A valid 12-digit Aadhaar ID is required.' });
    }
    const patientRecord = db.patients[aadhaarId];
    if (!patientRecord) {
      return sendJson(404, { success: false, error: 'No UHR record found for this Aadhaar ID.' });
    }
    sendJson(200, { success: true, patient: patientRecord });
    return;
  }

  // API 7: Fetch Lab Orders & Submit Results
  if (pathname === '/api/lab/orders' && method === 'GET') {
    sendJson(200, { success: true, labOrders: db.labOrders });
    return;
  }

  if (pathname === '/api/lab/submit-result' && method === 'POST') {
    getJsonBody(data => {
      const order = db.labOrders.find(o => o.orderId === data.orderId);
      if (!order) return sendJson(404, { success: false, error: 'Order not found.' });
      if (order.status === 'COMPLETED') return sendJson(409, { success: false, error: 'Results were already uploaded.' });

      const results = (Array.isArray(data.results) ? data.results : []).slice(0, 50).map(r => ({
        testName: cleanText(r && r.testName, 100),
        result: cleanText(r && (r.result || r.value), 100),
        status: cleanText(r && r.status, 30).toUpperCase() || 'NORMAL',
        date: today()
      })).filter(r => r.testName && r.result);
      if (!results.length) return sendJson(400, { success: false, error: 'Enter at least one result, e.g. "HbA1c = 8.5% (HIGH)".' });

      order.status = 'COMPLETED';
      order.results = results;

      // Sync results into the patient's Unified Health Record
      const p = db.opdQueue.find(item => item.tokenNumber === order.tokenNumber && item.aadhaarId === order.aadhaarId);
      const record = getVisitRecord(order.aadhaarId, order.tokenNumber, p || { name: order.patientName });
      record.labs = (record.labs || []).concat(results);

      saveDb();
      sendJson(200, { success: true, message: 'Lab results uploaded.', order });
    });
    return;
  }

  // API 8: Fetch Pharmacy Prescriptions & Dispense
  if (pathname === '/api/pharmacy/prescriptions' && method === 'GET') {
    sendJson(200, { success: true, prescriptions: db.prescriptions });
    return;
  }

  if (pathname === '/api/pharmacy/dispense' && method === 'POST') {
    getJsonBody(data => {
      const rx = db.prescriptions.find(p => p.rxId === data.rxId);
      if (!rx) return sendJson(404, { success: false, error: 'Prescription not found.' });
      rx.status = 'DISPENSED';
      rx.dispensedAt = nowTime();
      saveDb();
      sendJson(200, { success: true, message: 'Prescription dispensed.', rx });
    });
    return;
  }

  if (pathname.startsWith('/api/')) {
    sendJson(404, { success: false, error: 'API route not found.' });
    return;
  }

  // --- STATIC FILE SERVING ---
  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain' });
    res.end('Method Not Allowed');
    return;
  }

  let requestedPath;
  try {
    requestedPath = decodeURIComponent(pathname).replace(/^[/\\]+/, '');
  } catch (err) {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    res.end('Bad Request');
    return;
  }

  const relativePath = requestedPath || 'index.html';
  const filePath = path.resolve(PUBLIC_DIR, relativePath);
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Forbidden');
    return;
  }

  const extname = path.extname(filePath).toLowerCase();
  const contentType = mimeTypes[extname] || 'application/octet-stream';

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT' || err.code === 'EISDIR') {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<h1>404 Not Found</h1><p><a href="/">Back to MediKiosk</a></p>');
      } else {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('Server Error');
      }
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(method === 'HEAD' ? undefined : content);
    }
  });
});

server.on('error', err => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\nPort ${PORT} is already in use. Stop the other server (Ctrl + C in its terminal) or run on another port:`);
    console.error(`  PowerShell:  $env:PORT=3001; node server.js\n`);
    process.exit(1);
  }
  throw err;
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`MediKiosk AI Platform running at http://localhost:${PORT}`);
  console.log(`Data is saved to ${DB_FILE}`);
});
