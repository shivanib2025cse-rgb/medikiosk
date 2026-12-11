let doctorState = {
  queue: [],
  activePatient: null,
  seenIds: null
};

const REFRESH_MS = 5000;
const ORIGINAL_TITLE = document.title;

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
}

function maskAadhaar(id) {
  const digits = String(id || '').replace(/\D/g, '');
  return digits.length === 12 ? `XXXX-XXXX-${digits.slice(8)}` : 'N/A';
}

function priorityBadge(priority) {
  return priority === 'EMERGENCY' ? 'triage-emergency' : (priority === 'URGENT' ? 'triage-urgent' : 'triage-routine');
}

// "EMERGENCY" -> "Emergency", "AYUSH" stays as it is
function label(value) {
  const text = String(value ?? '');
  if (text === 'AYUSH') return text;
  return text.charAt(0) + text.slice(1).toLowerCase();
}

document.addEventListener('DOMContentLoaded', () => {
  loadDoctorQueue();
  setInterval(() => loadDoctorQueue(true), REFRESH_MS);
});

async function loadDoctorQueue(isAutoRefresh) {
  try {
    const res = await fetch('/api/doctor/queue');
    const data = await res.json();
    if (!data.success || !Array.isArray(data.queue)) return;

    // Alert the doctor when a new emergency patient arrives
    const newIds = new Set(data.queue.map(p => p.id));
    if (doctorState.seenIds) {
      const newEmergency = data.queue.find(p => p.priority === 'EMERGENCY' && !doctorState.seenIds.has(p.id));
      if (newEmergency) showEmergencyBanner(newEmergency);
    }
    doctorState.seenIds = newIds;
    doctorState.queue = data.queue;

    if (doctorState.queue.length === 0) {
      doctorState.activePatient = null;
      renderQueue();
      clearPatientPanel();
      return;
    }

    const stillThere = doctorState.activePatient &&
      doctorState.queue.find(p => p.id === doctorState.activePatient.id);

    if (stillThere) {
      // Keep the doctor's unsaved edits: only refresh the list, and only if it changed
      doctorState.activePatient = stillThere;
      const snapshot = JSON.stringify(doctorState.queue);
      if (snapshot !== doctorState.lastSnapshot) renderQueue();
      doctorState.lastSnapshot = snapshot;
    } else {
      selectPatient(doctorState.queue[0].id);
    }
  } catch (err) {
    if (!isAutoRefresh) console.error('Failed to load queue:', err);
  }
}

function showEmergencyBanner(patient) {
  let banner = document.getElementById('emergencyBanner');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'emergencyBanner';
    banner.className = 'emergency-banner';
    banner.setAttribute('role', 'alert');
    banner.onclick = () => banner.remove();
    document.body.appendChild(banner);
  }
  banner.innerHTML = `${icon('alert')}<span></span>`;
  banner.querySelector('span').textContent = `New emergency patient: ${patient.tokenNumber}, ${patient.name}. Click to dismiss`;
  document.title = 'Emergency patient waiting — MediKiosk';
  setTimeout(() => { document.title = ORIGINAL_TITLE; }, 15000);
}

function renderQueue() {
  const container = document.getElementById('queueList');
  if (!container) return;

  if (!doctorState.queue.length) {
    container.innerHTML = '<div class="empty">No patients waiting. New kiosk check-ins appear here.</div>';
    return;
  }

  container.innerHTML = doctorState.queue.map(p => {
    const isEmergency = p.priority === 'EMERGENCY';
    const activeClass = (doctorState.activePatient && doctorState.activePatient.id === p.id) ? 'active' : '';

    return `
      <div class="queue-item ${isEmergency ? 'emergency' : ''} ${activeClass}" data-id="${escapeHtml(p.id)}" onclick="selectPatient(this.dataset.id)">
        <div class="q-row">
          <span class="q-name">${escapeHtml(p.name)}</span>
          <span class="triage ${priorityBadge(p.priority)}">${escapeHtml(label(p.priority))}</span>
        </div>
        <div class="q-meta">
          <span class="q-token">${escapeHtml(p.tokenNumber)}</span>, ${escapeHtml(p.age)}${p.gender ? escapeHtml(p.gender[0]) : ''}, ${escapeHtml(label(p.mode))}, ${escapeHtml(p.timestamp)}
        </div>
        ${p.redFlags && p.redFlags.length ? `
          <div class="q-flag">${icon('alert')}<span>${escapeHtml(p.redFlags[0])}</span></div>
        ` : ''}
      </div>
    `;
  }).join('');
}

function clearPatientPanel() {
  document.getElementById('patientNameHeader').textContent = 'No patient selected';
  document.getElementById('patientTokenBadge').textContent = 'Queue empty';
  document.getElementById('patientTokenBadge').className = 'badge';
  document.getElementById('patientModeBadge').textContent = '';
  document.getElementById('patientMetaHeader').textContent = 'New kiosk intakes will appear here automatically.';
  document.getElementById('summaryTextarea').value = '';
  document.getElementById('ayushDetailsBox').innerHTML = '';
  document.getElementById('allopathicDetailsBox').innerHTML = '';
  document.getElementById('scannedDocsContainer').innerHTML = '<div class="empty">No documents</div>';
  document.getElementById('rxTextarea').value = '';
}

function selectPatient(patientId) {
  const patient = doctorState.queue.find(p => p.id === patientId);
  if (!patient) return;

  doctorState.activePatient = patient;
  renderQueue();
  const intake = patient.intakeData || {};

  // Header
  document.getElementById('patientNameHeader').textContent = patient.name;
  const tokenBadge = document.getElementById('patientTokenBadge');
  tokenBadge.textContent = `${patient.tokenNumber}, ${label(patient.priority).toLowerCase()}`;
  tokenBadge.className = `triage ${priorityBadge(patient.priority)}`;
  document.getElementById('patientModeBadge').textContent = `${label(patient.mode)} intake`;
  document.getElementById('patientMetaHeader').textContent =
    `Age ${patient.age}${patient.gender ? patient.gender[0] : ''}, ABHA ${patient.abhaId}, ` +
    `Aadhaar ${maskAadhaar(patient.aadhaarId)}, phone ${patient.phone || 'not given'}`;

  // Summary
  document.getElementById('summaryTextarea').value = patient.summary || '';

  // AYUSH details
  const ayushBox = document.getElementById('ayushDetailsBox');
  if (patient.mode === 'AYUSH' && intake.ayushData) {
    const a = intake.ayushData;
    ayushBox.innerHTML = `
      <div><strong>Prakriti</strong><span>${escapeHtml(a.prakriti || 'Not recorded')}</span></div>
      <div><strong>Vikriti</strong><span>${escapeHtml(a.vikriti || 'Not recorded')}</span></div>
      <div><strong>Agni</strong><span>${escapeHtml(a.agni || 'Not recorded')}</span></div>
      <div><strong>Koshtha</strong><span>${escapeHtml(a.koshtha || 'Not recorded')}</span></div>
      <div><strong>Ahara-Vihara</strong><span>${escapeHtml(a.aharaVihara || 'Not recorded')}</span></div>
    `;
  } else {
    ayushBox.innerHTML = `<div><em>Allopathic intake, no Ayurvedic assessment taken</em></div>`;
  }

  // Clinical details
  const meds = Array.isArray(intake.medications) && intake.medications.length ? intake.medications.join(', ') : 'None reported';
  document.getElementById('allopathicDetailsBox').innerHTML = `
    <div><strong>Complaint</strong><span>${escapeHtml(intake.chiefComplaint || 'Not recorded')}</span></div>
    ${intake.hpi ? `<div><strong>HPI</strong><span>${escapeHtml(intake.hpi)}</span></div>` : ''}
    <div><strong>Past history</strong><span>${escapeHtml(intake.pastHistory || 'None reported')}</span></div>
    <div><strong>Current meds</strong><span>${escapeHtml(meds)}</span></div>
    <div><strong>Allergies</strong>${intake.allergies ? `<span>${escapeHtml(intake.allergies)}</span>` : '<span class="ask">Not recorded, ask the patient</span>'}</div>
    ${patient.redFlags && patient.redFlags.length ? `<div><strong>Red flags</strong><span class="flag">${escapeHtml(patient.redFlags.join('; '))}</span></div>` : ''}
  `;

  // Scanned documents
  const docsContainer = document.getElementById('scannedDocsContainer');
  if (intake.scannedDocs && intake.scannedDocs.length) {
    docsContainer.innerHTML = intake.scannedDocs.map(doc => `
      <div class="doc-item ${doc.outOfBounds && doc.outOfBounds.length ? 'flagged' : ''}">
        <div class="doc-name">${icon('file')}<span>${escapeHtml(doc.fileName)}</span></div>
        ${doc.simulated ? '<div class="doc-line">Demo OCR, verify against the original</div>' : ''}
        ${doc.extractedMeds && doc.extractedMeds.length ? `<div class="doc-line">Meds: ${escapeHtml(doc.extractedMeds.join(', '))}</div>` : ''}
        ${doc.outOfBounds && doc.outOfBounds.length ? `<div class="doc-line flag">${escapeHtml(doc.outOfBounds.join(', '))}</div>` : ''}
      </div>
    `).join('');
  } else {
    docsContainer.innerHTML = `<div class="empty">No documents uploaded for this visit</div>`;
  }

  // Fresh order forms for each patient
  document.getElementById('rxTextarea').value = '';
  document.querySelectorAll('.labCheck').forEach(cb => { cb.checked = false; });
}

async function postJson(url, payload) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!data.success) throw new Error(data.error || 'Request failed');
  return data;
}

async function saveSummary() {
  if (!doctorState.activePatient) return;
  const newSummary = document.getElementById('summaryTextarea').value.trim();
  if (!newSummary) {
    notify('The summary is empty. Write or keep a summary before saving', 'error');
    return;
  }
  if (!confirm(`Save the summary and mark ${doctorState.activePatient.tokenNumber} as consultation completed?`)) return;

  try {
    await postJson('/api/doctor/update-summary', {
      patientId: doctorState.activePatient.id,
      summary: newSummary,
      status: 'COMPLETED'
    });
    notify("Summary saved to the patient's health record. Showing the next patient", 'success');
    doctorState.activePatient = null;
    loadDoctorQueue();
  } catch (err) {
    notify('Unable to save summary: ' + err.message, 'error');
  }
}

async function dispatchLabOrder() {
  if (!doctorState.activePatient) return;
  const selectedTests = Array.from(document.querySelectorAll('.labCheck:checked')).map(cb => cb.value);

  if (selectedTests.length === 0) {
    notify('Select at least one test to order', 'error');
    return;
  }

  try {
    const data = await postJson('/api/doctor/lab-order', {
      patientId: doctorState.activePatient.id,
      testsRequested: selectedTests
    });
    document.querySelectorAll('.labCheck').forEach(cb => { cb.checked = false; });
    notify(`Lab order ${data.order.orderId} sent for ${data.order.patientName}`, 'success');
  } catch (err) {
    notify('Unable to dispatch the lab order: ' + err.message, 'error');
  }
}

// "1. Yograj Guggulu 500mg BD with warm water" -> { name, dosage, instructions }
function parsePrescriptionLine(line) {
  const text = line.replace(/^\s*(\d+[.)]|[-•*])\s*/, '').trim();
  const match = text.match(/^(.*?)\s+(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu|units?|%))\b\s*(.*)$/i);
  if (match) return { name: match[1].trim(), dosage: match[2].replace(/\s+/g, ''), instructions: match[3].trim() };
  return { name: text, dosage: '', instructions: '' };
}

async function dispatchPrescription() {
  if (!doctorState.activePatient) return;
  const medicines = document.getElementById('rxTextarea').value
    .split('\n').map(l => l.trim()).filter(Boolean).map(parsePrescriptionLine).filter(m => m.name);

  if (!medicines.length) {
    notify('Write at least one medicine, one per line', 'error');
    return;
  }

  try {
    const data = await postJson('/api/doctor/prescription', {
      patientId: doctorState.activePatient.id,
      medicines,
      pharmacyTarget: 'AIIA Central Hospital Pharmacy & Jan Aushadhi Kendra'
    });
    document.getElementById('rxTextarea').value = '';
    notify(`E-prescription ${data.prescription.rxId} sent to the pharmacy`, 'success');
  } catch (err) {
    notify('Unable to dispatch the e-prescription: ' + err.message, 'error');
  }
}

function viewFullUHR() {
  if (!doctorState.activePatient) return;
  window.open(`network.html?aadhaar=${encodeURIComponent(doctorState.activePatient.aadhaarId)}`, '_blank');
}
