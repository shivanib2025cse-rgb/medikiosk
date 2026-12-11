let lastLabSnapshot = '';
let lastRxSnapshot = '';

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
}

function label(value) {
  const text = String(value ?? '');
  return text.charAt(0) + text.slice(1).toLowerCase();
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
    document.getElementById('uhrName').innerText = 'Find a patient';
    document.getElementById('uhrMeta').innerText = 'Enter a 12-digit Aadhaar number to see their visits across connected hospitals';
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
  const verified = document.getElementById('uhrVerified');
  if (verified) verified.hidden = true;
  const inputVal = document.getElementById('aadhaarSearchInput').value;
  const cleanedVal = inputVal.replace(/[^0-9]/g, '');
  if (!/^\d{12}$/.test(cleanedVal)) {
    document.getElementById('uhrName').innerText = 'Check the Aadhaar number';
    document.getElementById('uhrMeta').innerText = 'An Aadhaar number has 12 digits';
    document.getElementById('uhrTimelineContainer').innerHTML = '';
    return;
  }

  try {
    const res = await fetch(`/api/uhr/${cleanedVal}`);
    const data = await res.json();
    if (data.success && data.patient) {
      renderUHR(data.patient);
    } else {
      document.getElementById('uhrName').innerText = 'No patient found';
      document.getElementById('uhrMeta').innerText = `No connected hospital has a record for Aadhaar ${maskAadhaar(cleanedVal)}`;
      document.getElementById('uhrTimelineContainer').innerHTML = '<div class="empty">No visits recorded at connected hospitals</div>';
    }
  } catch (err) {
    console.error("Failed to fetch UHR:", err);
    document.getElementById('uhrTimelineContainer').innerHTML = '<div class="error-text">Could not reach the records service. Check the connection and try again</div>';
  }
}

function renderUHR(patient) {
  const verified = document.getElementById('uhrVerified');
  if (verified) verified.hidden = false;
  document.getElementById('uhrName').innerText = patient.name;
  document.getElementById('uhrMeta').innerText = `Age ${patient.age ?? 'not recorded'}${patient.gender ? patient.gender[0] : ''}, Aadhaar ${maskAadhaar(patient.aadhaarId)}, ABHA ${patient.abhaId || 'not linked'}, blood group ${patient.bloodGroup || 'not recorded'}`;

  const container = document.getElementById('uhrTimelineContainer');
  if (!patient.records || patient.records.length === 0) {
    container.innerHTML = `<div class="empty">No visits recorded at connected hospitals</div>`;
    return;
  }

  const records = patient.records.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  container.innerHTML = records.map(rec => {
    const ayush = rec.mode ? rec.mode === 'AYUSH' : Boolean(rec.prakriti);
    return `
    <article class="record">
      <div class="record-head">
        <div>
          <h4>${escapeHtml(rec.hospital)}${rec.visitToken ? ` <small>${escapeHtml(rec.visitToken)}</small>` : ''}</h4>
          <div class="record-meta">${escapeHtml(rec.date)}, ${escapeHtml(rec.department)}, ${escapeHtml(rec.doctor)}</div>
        </div>
        <span class="badge">${ayush ? 'AYUSH visit' : 'Allopathic visit'}</span>
      </div>
      <div class="record-body">
        <div><span class="label">Complaint</span> ${escapeHtml(rec.chiefComplaint || 'Not recorded')}</div>
        ${rec.prakriti ? `<div><span class="label">Prakriti</span> ${escapeHtml(rec.prakriti)}, <span class="label">Agni</span> ${escapeHtml(rec.agni || 'not recorded')}</div>` : ''}
        ${rec.diagnoses && rec.diagnoses.length ? `<div><span class="label">Diagnoses</span> ${escapeHtml(rec.diagnoses.join(', '))}</div>` : ''}
        ${rec.summary ? `<div><span class="label">Doctor's summary</span> ${escapeHtml(rec.summary)}</div>` : ''}
      </div>
      <div class="grid-2">
        <div class="panel">
          <p class="panel-title">Medicines</p>
          <ul>
            ${rec.prescriptions && rec.prescriptions.length ? rec.prescriptions.map(p => `<li>${escapeHtml(p.medication)}${p.dosage ? ` (${escapeHtml(p.dosage)})` : ''}${p.frequency ? `, ${escapeHtml(p.frequency)}` : ''}</li>`).join('') : '<li class="muted">None on record</li>'}
          </ul>
        </div>
        <div class="panel">
          <p class="panel-title">Lab results</p>
          <ul>
            ${rec.labs && rec.labs.length ? rec.labs.map(l => `<li class="${['HIGH', 'LOW', 'CRITICAL'].includes(l.status) ? 'abnormal' : ''}">${escapeHtml(l.testName)}: ${escapeHtml(l.result ?? l.value)} ${l.status ? `(${escapeHtml(label(l.status))})` : ''}</li>`).join('') : '<li class="muted">No lab reports linked</li>'}
          </ul>
        </div>
      </div>
    </article>
  `;
  }).join('');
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
    container.innerHTML = `<div class="empty">No lab orders yet. Orders sent from the doctor workstation appear here.</div>`;
    return;
  }

  container.innerHTML = orders.map(ord => `
    <article class="order-card">
      <div class="order-head">
        <div>
          <h4>Order ${escapeHtml(ord.orderId)}, token ${escapeHtml(ord.tokenNumber)}</h4>
          <p>${escapeHtml(ord.patientName)}, Aadhaar ${maskAadhaar(ord.aadhaarId)}, ordered by ${escapeHtml(ord.doctorName)}</p>
        </div>
        <span class="badge ${ord.status === 'COMPLETED' ? 'badge-green' : 'badge-yellow'}">${escapeHtml(label(ord.status))}</span>
      </div>
      <div class="order-body">
        <span class="label">Tests</span> ${escapeHtml(ord.testsRequested ? ord.testsRequested.join(', ') : 'None')}
        ${ord.status !== 'PENDING' && (ord.results || []).length ? `<ul>${(ord.results || []).map(r => `<li>${escapeHtml(r.testName)}: ${escapeHtml(r.result ?? r.value)} (${escapeHtml(label(r.status))})</li>`).join('')}</ul>` : ''}
      </div>
      ${ord.status === 'PENDING' ? `
        <div class="order-action">
          <input type="text" id="labResultInput_${escapeHtml(ord.orderId)}" class="form-control" placeholder="e.g. HbA1c = 8.5% (HIGH); Lipid Profile = 240 mg/dL (HIGH)" aria-label="Results for order ${escapeHtml(ord.orderId)}">
          <button class="btn btn-primary" data-id="${escapeHtml(ord.orderId)}" onclick="submitLabResult(this.dataset.id)">${icon('upload')}Upload results</button>
        </div>
      ` : `
        <div class="order-done">${icon('checkCircle')}Results added to the patient's record</div>
      `}
    </article>
  `).join('');
}

async function submitLabResult(orderId) {
  const resultText = document.getElementById(`labResultInput_${orderId}`).value;
  if (!resultText.trim()) {
    notify('Enter the results before uploading', 'error');
    return;
  }

  const results = resultText.split(/[,;]/).map(part => part.trim()).filter(Boolean).map(part => {
    const match = part.match(/^(.+?)\s*[=:]\s*(.+?)(?:\s*\(([^)]+)\))?$/);
    if (!match) return null;
    return { testName: match[1].trim(), result: match[2].trim(), status: (match[3] || 'NORMAL').toUpperCase() };
  }).filter(Boolean);

  if (!results.length) {
    notify('Could not read the results. Use the format Test = value (STATUS), separated by commas or semicolons', 'error');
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
      notify("Results uploaded and added to the patient's record", 'success');
      document.getElementById('aadhaarSearchInput').value = data.order.aadhaarId;
      loadLabOrders();
      searchUHR();
    } else {
      notify('Upload failed: ' + (data.error || 'unknown error'), 'error');
    }
  } catch (err) {
    notify('Could not upload the results. Try again', 'error');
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
    container.innerHTML = `<div class="empty">No e-prescriptions yet. Prescriptions sent from the doctor workstation appear here.</div>`;
    return;
  }

  container.innerHTML = rxs.map(rx => `
    <article class="order-card">
      <div class="order-head">
        <div>
          <h4>Rx ${escapeHtml(rx.rxId)}, token ${escapeHtml(rx.tokenNumber)}</h4>
          <p>${escapeHtml(rx.patientName)}, prescribed by ${escapeHtml(rx.doctorName)}</p>
        </div>
        <span class="badge ${rx.status === 'DISPENSED' ? 'badge-green' : 'badge-yellow'}">${escapeHtml(label(rx.status))}</span>
      </div>
      <div class="order-body">
        <span class="label">Medicines</span>
        <ul>
          ${rx.medicines ? rx.medicines.map(m => `<li>${escapeHtml(m.name)}${m.dosage ? ` (${escapeHtml(m.dosage)})` : ''}${m.instructions ? `, ${escapeHtml(m.instructions)}` : ''}</li>`).join('') : '<li>None</li>'}
        </ul>
      </div>
      ${rx.status !== 'DISPENSED' ? `
        <button class="btn btn-primary" data-id="${escapeHtml(rx.rxId)}" onclick="markDispensed(this.dataset.id)">${icon('check')}Mark as dispensed</button>
      ` : `
        <div class="order-done">${icon('checkCircle')}Dispensed at the Jan Aushadhi Kendra</div>
      `}
    </article>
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
      notify('Prescription marked as dispensed', 'success');
      loadPharmacyPrescriptions();
    } else {
      notify('Could not update: ' + (data.error || 'unknown error'), 'error');
    }
  } catch (err) {
    notify('Could not mark the prescription as dispensed. Try again', 'error');
  }
}
