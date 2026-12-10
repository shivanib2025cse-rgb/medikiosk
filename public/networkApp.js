document.addEventListener('DOMContentLoaded', () => {
  const urlParams = new URLSearchParams(window.location.search);
  const aadhaarParam = urlParams.get('aadhaar');
  if (aadhaarParam) {
    document.getElementById('aadhaarSearchInput').value = aadhaarParam;
  }
  searchUHR();
  loadLabOrders();
  loadPharmacyPrescriptions();
});

function switchNetworkTab(tabName) {
  const tabUHR = document.getElementById('tabUHR');
  const tabLab = document.getElementById('tabLab');
  const tabPharmacy = document.getElementById('tabPharmacy');

  const btnUHR = document.getElementById('tabBtnUHR');
  const btnLab = document.getElementById('tabBtnLab');
  const btnPharmacy = document.getElementById('tabBtnPharmacy');

  tabUHR.style.display = (tabName === 'UHR') ? 'block' : 'none';
  tabLab.style.display = (tabName === 'LAB') ? 'block' : 'none';
  tabPharmacy.style.display = (tabName === 'PHARMACY') ? 'block' : 'none';

  btnUHR.className = (tabName === 'UHR') ? 'nav-btn active' : 'nav-btn';
  btnLab.className = (tabName === 'LAB') ? 'nav-btn active' : 'nav-btn';
  btnPharmacy.className = (tabName === 'PHARMACY') ? 'nav-btn active' : 'nav-btn';
}

async function searchUHR() {
  const inputVal = document.getElementById('aadhaarSearchInput').value;
  const cleanedVal = inputVal.replace(/[^0-9]/g, '');
  if (!/^\d{12}$/.test(cleanedVal)) {
    document.getElementById('uhrName').innerText = 'Invalid Aadhaar ID';
    document.getElementById('uhrMeta').innerText = 'Please enter a valid 12-digit Aadhaar number.';
    document.getElementById('uhrTimelineContainer').innerHTML = '';
    return;
  }

  try {
    const res = await fetch(`/api/uhr/${cleanedVal || '987654321098'}`);
    const data = await res.json();
    if (data.success && data.patient) {
      renderUHR(data.patient);
    } else {
      document.getElementById('uhrName').innerText = 'Patient Not Found';
      document.getElementById('uhrMeta').innerText = `No UHR record found for Aadhaar ${cleanedVal}.`;
      document.getElementById('uhrTimelineContainer').innerHTML = '<div style="color: var(--text-muted);">No prior cross-hospital records found.</div>';
    }
  } catch (err) {
    console.error("Failed to fetch UHR:", err);
    document.getElementById('uhrTimelineContainer').innerHTML = '<div style="color: var(--danger);">Unable to connect to the UHR service.</div>';
  }
}

function renderUHR(patient) {
  document.getElementById('uhrName').innerText = patient.name;
  document.getElementById('uhrMeta').innerText = `Age: ${patient.age}${patient.gender ? patient.gender[0] : ''} | Aadhaar: ${patient.aadhaarId} | ABHA: ${patient.abhaId} | Blood Group: ${patient.bloodGroup || 'B+'}`;

  const container = document.getElementById('uhrTimelineContainer');
  if (!patient.records || patient.records.length === 0) {
    container.innerHTML = `<div style="color: var(--text-muted);">No prior cross-hospital records found.</div>`;
    return;
  }

  container.innerHTML = patient.records.map(rec => `
    <div style="background: white; border: 1px solid var(--border); padding: 1.2rem; border-radius: 10px; margin-bottom: 1.2rem; position: relative;">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.6rem;">
        <div>
          <h4 style="color: var(--primary-dark); font-size: 1.1rem;">🏥 ${rec.hospital}</h4>
          <div style="font-size: 0.85rem; color: var(--text-muted); margin-top: 0.2rem;">
            Doctor: ${rec.doctor} | Dept: ${rec.department} | Date: ${rec.date}
          </div>
        </div>
        <span class="badge badge-blue">${rec.prakriti ? 'AYUSH Encounter' : 'Allopathic Encounter'}</span>
      </div>

      <div style="background: #f8fafc; padding: 0.8rem; border-radius: 8px; font-size: 0.9rem; margin-bottom: 0.8rem;">
        <strong>Chief Complaint:</strong> ${rec.chiefComplaint}
        ${rec.prakriti ? `<div style="color: var(--ayush-green); margin-top: 0.3rem;">• Prakriti: <strong>${rec.prakriti}</strong> | Agni: <strong>${rec.agni || 'Manda'}</strong></div>` : ''}
      </div>

      <div class="grid-2" style="font-size: 0.85rem;">
        <div style="background: white; border: 1px solid var(--border); padding: 0.8rem; border-radius: 8px;">
          <strong style="color: var(--text-main);">Prescribed Medications:</strong>
          <ul style="margin-left: 1.2rem; margin-top: 0.3rem;">
            ${rec.prescriptions && rec.prescriptions.length ? rec.prescriptions.map(p => `<li>${p.medication} (${p.dosage}) — ${p.frequency}</li>`).join('') : '<li>None on record</li>'}
          </ul>
        </div>

        <div style="background: white; border: 1px solid var(--border); padding: 0.8rem; border-radius: 8px;">
          <strong style="color: var(--text-main);">Laboratory Results:</strong>
          <ul style="margin-left: 1.2rem; margin-top: 0.3rem;">
            ${rec.labs && rec.labs.length ? rec.labs.map(l => `<li style="${l.status === 'HIGH' ? 'color: var(--danger); font-weight: 700;' : ''}">${l.testName}: ${l.result} ${l.status ? `(${l.status})` : ''}</li>`).join('') : '<li>No lab reports linked</li>'}
          </ul>
        </div>
      </div>
    </div>
  `).join('');
}

async function loadLabOrders() {
  try {
    const res = await fetch('/api/lab/orders');
    const data = await res.json();
    if (data.success && data.labOrders) {
      renderLabOrders(data.labOrders);
    }
  } catch (err) {
    console.error("Failed to load lab orders:", err);
  }
}

function renderLabOrders(orders) {
  const container = document.getElementById('labOrdersList');
  if (!orders || orders.length === 0) {
    container.innerHTML = `<div style="color: var(--text-muted);">No pending diagnostic lab orders.</div>`;
    return;
  }

  container.innerHTML = orders.map(ord => `
    <div style="background: white; border: 1px solid var(--border); padding: 1.2rem; border-radius: 10px; margin-bottom: 1rem;">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.8rem;">
        <div>
          <h4 style="font-size: 1.1rem; color: var(--primary-dark);">
            Order #${ord.orderId} — Token ${ord.tokenNumber}
          </h4>
          <p style="font-size: 0.85rem; color: var(--text-muted); margin-top: 0.2rem;">
            Patient: <strong>${ord.patientName}</strong> (Aadhaar: ${ord.aadhaarId}) | Doctor: ${ord.doctorName}
          </p>
        </div>
        <span class="badge ${ord.status === 'COMPLETED' ? 'badge-green' : 'badge-yellow'}">${ord.status}</span>
      </div>

      <div style="background: #f8fafc; padding: 0.8rem; border-radius: 8px; font-size: 0.9rem; margin-bottom: 1rem;">
        <strong>Requested Tests:</strong> ${ord.testsRequested ? ord.testsRequested.join(', ') : 'None'}
      </div>

      ${ord.status === 'PENDING' ? `
        <div style="display: flex; gap: 10px; align-items: center;">
          <input type="text" id="labResultInput_${ord.orderId}" class="form-control" value="HbA1c = 8.5% (HIGH), Cholesterol = 240 mg/dL (HIGH)" style="font-size: 0.85rem;">
          <button class="btn btn-primary" style="white-space: nowrap; font-size: 0.85rem;" onclick="submitLabResult('${ord.orderId}')">
            📤 Upload Lab Results & Sync UHR
          </button>
        </div>
      ` : `
        <div style="color: var(--success); font-weight: 600; font-size: 0.9rem;">
          ✅ Results Uploaded & Synced to Aadhaar UHR Ledger.
        </div>
      `}
    </div>
  `).join('');
}

async function submitLabResult(orderId) {
  const resultText = document.getElementById(`labResultInput_${orderId}`).value;
  if (!resultText.trim()) {
    alert("Please enter the laboratory results before uploading.");
    return;
  }

  const results = resultText.split(/[,;]/).map(part => part.trim()).filter(Boolean).map(part => {
    const match = part.match(/^(.+?)\s*[=:]\s*(.+?)(?:\s*\(([^)]+)\))?$/);
    if (!match) return null;
    return { testName: match[1].trim(), value: match[2].trim(), status: (match[3] || 'NORMAL').toUpperCase() };
  }).filter(Boolean);

  try {
    const res = await fetch('/api/lab/submit-result', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, results })
    });
    const data = await res.json();
    if (data.success) {
      alert("✅ Diagnostic test results uploaded and synced to patient Aadhaar UHR!");
      loadLabOrders();
      searchUHR();
    }
  } catch (err) {
    alert("Unable to upload lab results. Please try again.");
  }
}

async function loadPharmacyPrescriptions() {
  try {
    const res = await fetch('/api/pharmacy/prescriptions');
    const data = await res.json();
    if (data.success && data.prescriptions) {
      renderPharmacyPrescriptions(data.prescriptions);
    }
  } catch (err) {
    console.error("Failed to load prescriptions:", err);
  }
}

function renderPharmacyPrescriptions(rxs) {
  const container = document.getElementById('prescriptionsList');
  if (!rxs || rxs.length === 0) {
    container.innerHTML = `<div style="color: var(--text-muted);">No pending e-prescriptions.</div>`;
    return;
  }

  container.innerHTML = rxs.map(rx => `
    <div style="background: white; border: 1px solid var(--border); padding: 1.2rem; border-radius: 10px; margin-bottom: 1rem;">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.8rem;">
        <div>
          <h4 style="font-size: 1.1rem; color: var(--ayush-green);">
            Rx #${rx.rxId} — Token ${rx.tokenNumber}
          </h4>
          <p style="font-size: 0.85rem; color: var(--text-muted); margin-top: 0.2rem;">
            Patient: <strong>${rx.patientName}</strong> | Doctor: ${rx.doctorName}
          </p>
        </div>
        <span class="badge ${rx.status === 'DISPENSED' ? 'badge-green' : 'badge-yellow'}">${rx.status}</span>
      </div>

      <div style="background: #f0fdf4; padding: 0.8rem; border-radius: 8px; font-size: 0.9rem; border: 1px solid #bbf7d0; margin-bottom: 1rem;">
        <strong style="color: var(--ayush-green);">Prescribed Medicines:</strong>
        <ul style="margin-left: 1.2rem; margin-top: 0.4rem;">
          ${rx.medicines ? rx.medicines.map(m => `<li>${m.name} ${m.dosage ? `(${m.dosage})` : ''} ${m.instructions ? `— ${m.instructions}` : ''}</li>`).join('') : '<li>None</li>'}
        </ul>
      </div>

      ${rx.status !== 'DISPENSED' ? `
        <button class="btn btn-ayush" style="width: 100%; font-size: 0.85rem;" onclick="markDispensed('${rx.rxId}')">
          ✅ Confirm Stock Availability & Mark Dispensed
        </button>
      ` : `
        <div style="color: var(--success); font-weight: 600; font-size: 0.9rem;">
          ✅ Dispensed to patient at Jan Aushadhi Kendra.
        </div>
      `}
    </div>
  `).join('');
}

async function markDispensed(rxId) {
  try {
    const res = await fetch('/api/pharmacy/dispense', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rxId })
    });
    const data = await res.json();
    if (data.success) {
      alert("✅ Prescription marked as DISPENSED!");
      loadPharmacyPrescriptions();
    }
  } catch (err) {
    alert("Unable to mark the prescription as dispensed. Please try again.");
  }
}
