const http = require('http');
const fs = require('fs');
const path = require('path');
const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

// In-Memory Database for Prototype
const db = {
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
  ]
};

const mimeTypes = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;
  const method = req.method;

  // CORS Headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // --- API ROUTING ---

  // Helper to parse JSON body
  const getJsonBody = (cb) => {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
      try {
        const data = body ? JSON.parse(body) : {};
        cb(data);
      } catch (err) {
        cb({});
      }
    });
  };

  const sendJson = (statusCode, payload) => {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(payload));
  };

  // API 1: Kiosk Submit
  if (pathname === '/api/kiosk/submit' && method === 'POST') {
    getJsonBody(data => {
      const { aadhaarId, abhaId, name, age, gender, phone, mode, chiefComplaint, hpi, pastHistory, medications, allergies, ayushData, redFlags, scannedDocs } = data;

      if (!aadhaarId || !/^\d{12}$/.test(String(aadhaarId).replace(/\D/g, ''))) {
        sendJson(400, { success: false, error: "A valid 12-digit Aadhaar ID is required." });
        return;
      }
      if (!name || !chiefComplaint) {
        sendJson(400, { success: false, error: "Patient name and chief complaint are required." });
        return;
      }

      const normalizedAadhaar = String(aadhaarId).replace(/\D/g, '');
      const normalizedRedFlags = Array.isArray(redFlags) ? redFlags : [];
      const emergencyTerms = ['chest pain', 'crushing chest', 'stroke', 'facial asymmetry', 'arm weakness', 'cannot breathe', 'severe bleeding'];
      const isEmergency = normalizedRedFlags.some(rf =>
        emergencyTerms.some(term => String(rf).toLowerCase().includes(term))
      );

      const priority = isEmergency ? 'EMERGENCY' : (normalizedRedFlags.length > 0 ? 'URGENT' : 'ROUTINE');
      const id = `PAT-${Math.floor(1000 + Math.random() * 9000)}`;
      const tokenNumber = `OPD-0${Math.floor(44 + Math.random() * 50)}`;

      let summaryText = `Patient ${name} (${age}${gender ? gender[0] : ''}) presents with ${chiefComplaint}.`;
      if (mode === 'AYUSH' && ayushData) {
        summaryText += ` AYUSH Assessment: Prakriti - ${ayushData.prakriti || 'N/A'}, Agni - ${ayushData.agni || 'N/A'}.`;
      }
      summaryText += ` Past History: ${pastHistory || 'None'}.`;
      if (redFlags && redFlags.length) {
        summaryText += ` [RED FLAGS: ${redFlags.join('; ')}]`;
      }

      const newPatientEntry = {
        id,
        tokenNumber,
        aadhaarId: normalizedAadhaar,
        abhaId: abhaId || `91-${normalizedAadhaar.slice(0, 4)}-${normalizedAadhaar.slice(4, 8)}-${normalizedAadhaar.slice(8)}`,
        name,
        age: age || 52,
        gender: gender || "Male",
        phone: phone || "+91 98765 43210",
        mode: mode || "AYUSH",
        priority,
        redFlags: normalizedRedFlags,
        status: "WAITING",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        intakeData: { chiefComplaint, hpi, ayushData, pastHistory, medications, allergies, scannedDocs: scannedDocs || [] },
        summary: summaryText
      };

      if (priority === 'EMERGENCY') {
        db.opdQueue.unshift(newPatientEntry);
      } else {
        db.opdQueue.push(newPatientEntry);
      }

      sendJson(200, { success: true, message: "Intake submitted successfully.", patient: newPatientEntry });
    });
    return;
  }

  // API 2: Doctor Queue
  if (pathname === '/api/doctor/queue' && method === 'GET') {
    sendJson(200, { success: true, queue: db.opdQueue });
    return;
  }

  // API 3: Update Summary
  if (pathname === '/api/doctor/update-summary' && method === 'POST') {
    getJsonBody(data => {
      const { patientId, summary, status } = data;
      const p = db.opdQueue.find(item => item.id === patientId);
      if (p) {
        p.summary = summary;
        if (status) p.status = status;
        sendJson(200, { success: true, message: "Summary updated.", patient: p });
      } else {
        sendJson(404, { success: false, error: "Patient not found." });
      }
    });
    return;
  }

  // API 4: Lab Order
  if (pathname === '/api/doctor/lab-order' && method === 'POST') {
    getJsonBody(data => {
      const orderId = `LAB-${Math.floor(8800 + Math.random() * 1000)}`;
      const newOrder = {
        orderId,
        tokenNumber: data.tokenNumber || "OPD-042",
        patientName: data.patientName || "Ramesh Sharma",
        aadhaarId: data.aadhaarId || "987654321098",
        doctorName: data.doctorName || "Dr. A. K. Shastri",
        testsRequested: data.testsRequested || ["CBC", "Lipid Profile"],
        status: "PENDING",
        requestedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        results: []
      };
      db.labOrders.unshift(newOrder);
      sendJson(200, { success: true, message: "Lab order dispatched.", order: newOrder });
    });
    return;
  }

  // API 5: E-Prescription
  if (pathname === '/api/doctor/prescription' && method === 'POST') {
    getJsonBody(data => {
      const rxId = `RX-${Math.floor(9900 + Math.random() * 1000)}`;
      const newRx = {
        rxId,
        tokenNumber: data.tokenNumber || "OPD-042",
        patientName: data.patientName || "Ramesh Sharma",
        aadhaarId: data.aadhaarId || "987654321098",
        doctorName: data.doctorName || "Dr. A. K. Shastri",
        medicines: data.medicines || [],
        pharmacyTarget: data.pharmacyTarget || "AIIA Central Pharmacy",
        status: "READY_FOR_DISPENSE",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      db.prescriptions.unshift(newRx);
      sendJson(200, { success: true, message: "Prescription dispatched.", prescription: newRx });
    });
    return;
  }

  // API 6: Aadhaar UHR Lookup
  if (pathname.startsWith('/api/uhr/') && method === 'GET') {
    const aadhaarId = pathname.replace('/api/uhr/', '').replace(/[^0-9]/g, '');
    const patientRecord = db.patients[aadhaarId];
    if (!patientRecord) {
      sendJson(404, { success: false, error: "No UHR record found for this Aadhaar ID." });
      return;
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
      if (order) {
        order.status = "COMPLETED";
        order.results = data.results || [];
        sendJson(200, { success: true, message: "Lab results uploaded.", order });
      } else {
        sendJson(404, { success: false, error: "Order not found." });
      }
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
      if (rx) {
        rx.status = "DISPENSED";
        sendJson(200, { success: true, message: "Prescription dispensed.", rx });
      } else {
        sendJson(404, { success: false, error: "Rx not found." });
      }
    });
    return;
  }

  // --- STATIC FILE SERVING ---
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

  const extname = path.extname(filePath);
  const contentType = mimeTypes[extname] || 'text/plain';

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/html' });
        res.end('<h1>404 Not Found</h1>');
      } else {
        res.writeHead(500);
        res.end(`Server Error: ${err.code}`);
      }
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content, 'utf-8');
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`MediKiosk AI Platform running at http://localhost:${PORT}`);
});
