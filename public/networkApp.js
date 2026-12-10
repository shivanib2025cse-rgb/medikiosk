let lastLabSnapshot = '';
let lastRxSnapshot = '';

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
}

function maskAadhaar(id) {
  const digits = String(id || '').replace(/\D/g, '');
  return digits.length === 12 ? `XXXX-XXXX-${digits.slice(8)}` : 'N/A';
}

// Don't redraw while someone is typing lab results
function isTypingInList(listId) {
  const active = document.activeElement;
  const list = document.getElementById(listId);
  return active && list && list.contains(active) && active.tagName === 'INPUT';
}

document.addEventListener('DOMContentLoaded', () => {
  const urlParams = new URLSearchParams(window.location.search);
  const aadhaarParam = urlParams.get('aadhaar');
  const input = document.getElementById('aadhaarSearchInput');
  if (aadhaarParam) input.value = aadhaarParam;
  input.addEventListener('keydown', e => { if (e.key === 'Enter') searchUHR(); });

  if (input.value.trim()) {
    searchUHR();
  } else {
    document.getElementById('uhrName').innerText = 'Search a patient';
    document.getElementById('uhrMeta').innerText = 'Enter a 12-digit Aadhaar number above to view their records.';
  }
  loadLabOrders();
  loadPharmacyPrescriptions();
  setInterval(() => {
    if (!isTypingInList('labOrdersList')) loadLabOrders();
    loadPharmacyPrescriptions();
  }, 5000);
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
    const res = await fetch(`/api/uhr/${cleanedVal}`);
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
  document.getElementById('uhrMeta').innerText = `Age: ${patient.age ?? 'N/A'}${patient.gender ? patient.gender[0] : ''} | Aadhaar: ${maskAadhaar(patient.aadhaarId)} | ABHA: ${patient.abhaId || 'N/A'} | Blood Group: ${patient.bloodGroup || 'Not recorded'}`;

  const container = document.getElementById('uhrTimelineContainer');
  if (!patient.records || patient.records.length === 0) {
    container.innerHTML = `<div style="color: var(--text-muted);">No prior cross-hospital records found.</div>`;
    return;
  }

  const records = patient.records.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  container.innerHTML = records.map(rec => `
    <div style="background: white; border: 1px solid var(--border); padding: 1.2rem; border-radius: 10px; margin-bottom: 1.2rem; position: relative;">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.6rem;">
        <div>
          <h4 style="color: var(--primary-dark); font-size: 1.1rem;">🏥 ${escapeHtml(rec.hospital)}${rec.visitToken ? ` <span style="font-size: 0.8rem; color: var(--text-muted);">(${escapeHtml(rec.visitToken)})</span>` : ''}</h4>
          <div style="font-size: 0.85rem; color: var(--text-muted); margin-top: 0.2rem;">
            Doctor: ${escapeHtml(rec.doctor)} | Dept: ${escapeHtml(rec.department)} | Date: ${escapeHtml(rec.date)}
          </div>
        </div>
        <span class="badge badge-blue">${(rec.mode ? rec.mode === 'AYUSH' : Boolean(rec.prakriti)) ? 'AYUSH Encounter' : 'Allopathic Encounter'}</span>
      </div>

      <div style="background: #f8fafc; padding: 0.8rem; border-radius: 8px; font-size: 0.9rem; margin-bottom: 0.8rem;">
        <strong>Chief Complaint:</strong> ${escapeHtml(rec.chiefComplaint || 'N/A')}
        ${rec.prakriti ? `<div style="color: var(--ayush-green); margin-top: 0.3rem;">• Prakriti: <strong>${escapeHtml(rec.prakriti)}</strong> | Agni: <strong>${escapeHtml(rec.agni || 'N/A')}</strong></div>` : ''}
        ${rec.diagnoses && rec.diagnoses.length ? `<div style="margin-top: 0.3rem;">• Diagnoses: <strong>${escapeHtml(rec.diagnoses.join(', '))}</strong></div>` : ''}
        ${rec.summary ? `<div style="margin-top: 0.5rem; color: var(--text-muted);"><strong>Doctor's summary:</strong> ${escapeHtml(rec.summary)}</div>` : ''}
      </div>

      <div class="grid-2" style="font-size: 0.85rem;">
        <div style="background: white; border: 1px solid var(--border); padding: 0.8rem; border-radius: 8px;">
          <strong style="color: var(--text-main);">Prescribed Medications:</strong>
          <ul style="margin-left: 1.2rem; margin-top: 0.3rem;">
            ${rec.prescriptions && rec.prescriptions.length ? rec.prescriptions.map(p => `<li>${escapeHtml(p.medication)}${p.dosage ? ` (${escapeHtml(p.dosage)})` : ''}${p.frequency ? ` — ${escapeHtml(p.frequency)}` : ''}</li>`).join('') : '<li>None on record</li>'}
          </ul>
        </div>

        <div style="background: white; border: 1px solid var(--border); padding: 0.8rem; border-radius: 8px;">
          <strong style="color: var(--text-main);">Laboratory Results:</strong>
          <ul style="margin-left: 1.2rem; margin-top: 0.3rem;">
            ${rec.labs && rec.labs.length ? rec.labs.map(l => `<li style="${['HIGH', 'LOW', 'CRITICAL'].includes(l.status) ? 'color: var(--danger); font-weight: 700;' : ''}">${escapeHtml(l.testName)}: ${escapeHtml(l.result ?? l.value)} ${l.status ? `(${escapeHtml(l.status)})` : ''}</li>`).join('') : '<li>No lab reports linked</li>'}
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
      const snapshot = JSON.stringify(data.labOrders);
      if (snapshot === lastLabSnapshot) return; // nothing changed: don't redraw
      lastLabSnapshot = snapshot;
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
            Order #${escapeHtml(ord.orderId)} — Token ${escapeHtml(ord.tokenNumber)}
          </h4>
          <p style="font-size: 0.85rem; color: var(--text-muted); margin-top: 0.2rem;">
            Patient: <strong>${escapeHtml(ord.patientName)}</strong> (Aadhaar: ${maskAadhaar(ord.aadhaarId)}) | Doctor: ${escapeHtml(ord.doctorName)}
          </p>
        </div>
        <span class="badge ${ord.status === 'COMPLETED' ? 'badge-green' : 'badge-yellow'}">${escapeHtml(ord.status)}</span>
      </div>

      <div style="background: #f8fafc; padding: 0.8rem; border-radius: 8px; font-size: 0.9rem; margin-bottom: 1rem;">
        <strong>Requested Tests:</strong> ${escapeHtml(ord.testsRequested ? ord.testsRequested.join(', ') : 'None')}
      </div>

      ${ord.status === 'PENDING' ? `
        <div style="display: flex; gap: 10px; align-items: center;">
          <input type="text" id="labResultInput_${escapeHtml(ord.orderId)}" class="form-control" placeholder="e.g. HbA1c = 8.5% (HIGH); Lipid Profile = 240 mg/dL (HIGH)" style="font-size: 0.85rem;">
          <button class="btn btn-primary" style="white-space: nowrap; font-size: 0.85rem;" data-id="${escapeHtml(ord.orderId)}" onclick="submitLabResult(this.dataset.id)">
            📤 Upload Lab Results & Sync UHR
          </button>
        </div>
      ` : `
        <ul style="margin: 0 0 0.6rem 1.2rem; font-size: 0.9rem;">
          ${(ord.results || []).map(r => `<li>${escapeHtml(r.testName)}: ${escapeHtml(r.result ?? r.value)} (${escapeHtml(r.status)})</li>`).join('')}
        </ul>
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
    return { testName: match[1].trim(), result: match[2].trim(), status: (match[3] || 'NORMAL').toUpperCase() };
  }).filter(Boolean);

  if (!results.length) {
    alert('Could not read the results. Use the format: Test = value (STATUS), separated by commas or semicolons.');
    return;
  }

  try {
    const res = await fetch('/api/lab/submit-result', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, results })
    });
    const data = await res.json();
    if (data.success) {
      alert("✅ Lab results uploaded and added to the patient's health record!");
      document.getElementById('aadhaarSearchInput').value = data.order.aadhaarId;
      loadLabOrders();
      searchUHR();
    } else {
      alert('Upload failed: ' + (data.error || 'Unknown error'));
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
      const snapshot = JSON.stringify(data.prescriptions);
      if (snapshot === lastRxSnapshot) return; // nothing changed: don't redraw
      lastRxSnapshot = snapshot;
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
            Rx #${escapeHtml(rx.rxId)} — Token ${escapeHtml(rx.tokenNumber)}
          </h4>
          <p style="font-size: 0.85rem; color: var(--text-muted); margin-top: 0.2rem;">
            Patient: <strong>${escapeHtml(rx.patientName)}</strong> | Doctor: ${escapeHtml(rx.doctorName)}
          </p>
        </div>
        <span class="badge ${rx.status === 'DISPENSED' ? 'badge-green' : 'badge-yellow'}">${escapeHtml(rx.status)}</span>
      </div>

      <div style="background: #f0fdf4; padding: 0.8rem; border-radius: 8px; font-size: 0.9rem; border: 1px solid #bbf7d0; margin-bottom: 1rem;">
        <strong style="color: var(--ayush-green);">Prescribed Medicines:</strong>
        <ul style="margin-left: 1.2rem; margin-top: 0.4rem;">
          ${rx.medicines ? rx.medicines.map(m => `<li>${escapeHtml(m.name)} ${m.dosage ? `(${escapeHtml(m.dosage)})` : ''} ${m.instructions ? `— ${escapeHtml(m.instructions)}` : ''}</li>`).join('') : '<li>None</li>'}
        </ul>
      </div>

      ${rx.status !== 'DISPENSED' ? `
        <button class="btn btn-ayush" style="width: 100%; font-size: 0.85rem;" data-id="${escapeHtml(rx.rxId)}" onclick="markDispensed(this.dataset.id)">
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
    } else {
      alert('Could not update: ' + (data.error || 'Unknown error'));
    }
  } catch (err) {
    alert("Unable to mark the prescription as dispensed. Please try again.");
  }
}
