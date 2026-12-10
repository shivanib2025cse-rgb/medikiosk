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
  return priority === 'EMERGENCY' ? 'badge-red' : (priority === 'URGENT' ? 'badge-yellow' : 'badge-green');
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
    banner.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:1000;' +
      'background:#dc2626;color:white;padding:0.9rem 1.4rem;border-radius:10px;font-weight:700;' +
      'box-shadow:0 8px 24px rgba(0,0,0,0.25);cursor:pointer;';
    banner.onclick = () => banner.remove();
    document.body.appendChild(banner);
  }
  banner.textContent = `🚨 New EMERGENCY patient: ${patient.tokenNumber} — ${patient.name}. Click to dismiss.`;
  document.title = '🚨 EMERGENCY — MediKiosk';
  setTimeout(() => { document.title = ORIGINAL_TITLE; }, 15000);
}

function renderQueue() {
  const container = document.getElementById('queueList');
  if (!container) return;

  if (!doctorState.queue.length) {
    container.innerHTML = '<div style="color: var(--text-muted);">No patients waiting.</div>';
    return;
  }

  container.innerHTML = doctorState.queue.map(p => {
    const isEmergency = p.priority === 'EMERGENCY';
    const activeClass = (doctorState.activePatient && doctorState.activePatient.id === p.id) ? 'active' : '';

    return `
      <div class="queue-item ${isEmergency ? 'emergency' : ''} ${activeClass}" data-id="${escapeHtml(p.id)}" onclick="selectPatient(this.dataset.id)">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.3rem;">
          <strong style="font-size: 0.95rem;">${escapeHtml(p.tokenNumber)} — ${escapeHtml(p.name)}</strong>
          <span class="badge ${priorityBadge(p.priority)}">${escapeHtml(p.priority)}</span>
        </div>
        <div style="font-size: 0.8rem; color: var(--text-muted);">
          ${escapeHtml(p.age)}${p.gender ? escapeHtml(p.gender[0]) : ''} | ${escapeHtml(p.mode)} Mode | ${escapeHtml(p.timestamp)}
        </div>
        ${p.redFlags && p.redFlags.length ? `
          <div style="font-size: 0.75rem; color: var(--danger); font-weight: 700; margin-top: 0.3rem;">
            🚨 ${escapeHtml(p.redFlags[0])}
          </div>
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
  document.getElementById('scannedDocsContainer').innerHTML = '<div style="color: var(--text-muted);">No documents.</div>';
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
  tokenBadge.textContent = `Token: ${patient.tokenNumber} (${patient.priority})`;
  tokenBadge.className = `badge ${priorityBadge(patient.priority)}`;
  document.getElementById('patientModeBadge').textContent = `${patient.mode} Mode`;
  document.getElementById('patientMetaHeader').textContent =
    `Age: ${patient.age}${patient.gender ? patient.gender[0] : ''} | ABHA: ${patient.abhaId} | ` +
    `Aadhaar: ${maskAadhaar(patient.aadhaarId)} | Phone: ${patient.phone || 'Not given'}`;

  // Summary
  document.getElementById('summaryTextarea').value = patient.summary || '';

  // AYUSH details
  const ayushBox = document.getElementById('ayushDetailsBox');
  if (patient.mode === 'AYUSH' && intake.ayushData) {
    const a = intake.ayushData;
    ayushBox.innerHTML = `
      <div>• <strong>Prakriti:</strong> ${escapeHtml(a.prakriti || 'N/A')}</div>
      <div>• <strong>Vikriti:</strong> ${escapeHtml(a.vikriti || 'N/A')}</div>
      <div>• <strong>Agni:</strong> ${escapeHtml(a.agni || 'N/A')}</div>
      <div>• <strong>Koshtha:</strong> ${escapeHtml(a.koshtha || 'N/A')}</div>
      <div>• <strong>Ahara-Vihara:</strong> ${escapeHtml(a.aharaVihara || 'N/A')}</div>
    `;
  } else {
    ayushBox.innerHTML = `<div><em>Allopathic Mode Selected — Standard History Active</em></div>`;
  }

  // Clinical details
  const meds = Array.isArray(intake.medications) && intake.medications.length ? intake.medications.join(', ') : 'None reported';
  document.getElementById('allopathicDetailsBox').innerHTML = `
    <div>• <strong>Chief Complaint:</strong> ${escapeHtml(intake.chiefComplaint || 'N/A')}</div>
    ${intake.hpi ? `<div>• <strong>HPI:</strong> ${escapeHtml(intake.hpi)}</div>` : ''}
    <div>• <strong>Past History:</strong> ${escapeHtml(intake.pastHistory || 'None reported')}</div>
    <div>• <strong>Current Meds:</strong> ${escapeHtml(meds)}</div>
    <div>• <strong>Allergies:</strong> ${intake.allergies ? escapeHtml(intake.allergies) : '<span style="color: var(--warning); font-weight: 700;">Not recorded — ask patient</span>'}</div>
    ${patient.redFlags && patient.redFlags.length ? `<div>• <strong>Red Flags:</strong> <span style="color: var(--danger); font-weight: 700;">${escapeHtml(patient.redFlags.join('; '))}</span></div>` : ''}
  `;

  // Scanned documents
  const docsContainer = document.getElementById('scannedDocsContainer');
  if (intake.scannedDocs && intake.scannedDocs.length) {
    docsContainer.innerHTML = intake.scannedDocs.map(doc => `
      <div style="background: #f8fafc; padding: 0.8rem; border-radius: 8px; border: 1px solid var(--border); margin-bottom: 0.6rem;">
        <strong>📄 ${escapeHtml(doc.fileName)}</strong>
        ${doc.simulated ? '<span class="badge badge-yellow" style="margin-left: 6px; font-size: 0.65rem;">Demo OCR — verify</span>' : ''}
        ${doc.extractedMeds && doc.extractedMeds.length ? `<div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 0.2rem;">Meds: ${escapeHtml(doc.extractedMeds.join(', '))}</div>` : ''}
        ${doc.outOfBounds && doc.outOfBounds.length ? `<div style="font-size: 0.75rem; color: var(--danger); font-weight: 600; margin-top: 0.2rem;">⚠️ ${escapeHtml(doc.outOfBounds.join(', '))}</div>` : ''}
      </div>
    `).join('');
  } else {
    docsContainer.innerHTML = `<div style="color: var(--text-muted);">No uploaded documents for this visit.</div>`;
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
    alert('The summary is empty.');
    return;
  }
  if (!confirm(`Save the summary and mark ${doctorState.activePatient.tokenNumber} as consultation completed?`)) return;

  try {
    await postJson('/api/doctor/update-summary', {
      patientId: doctorState.activePatient.id,
      summary: newSummary,
      status: 'COMPLETED'
    });
    alert("✅ Summary saved to the patient's health record. Moving to the next patient.");
    doctorState.activePatient = null;
    loadDoctorQueue();
  } catch (err) {
    alert('Unable to save summary: ' + err.message);
  }
}

async function dispatchLabOrder() {
  if (!doctorState.activePatient) return;
  const selectedTests = Array.from(document.querySelectorAll('.labCheck:checked')).map(cb => cb.value);

  if (selectedTests.length === 0) {
    alert('Please select at least one diagnostic test to dispatch.');
    return;
  }

  try {
    const data = await postJson('/api/doctor/lab-order', {
      patientId: doctorState.activePatient.id,
      testsRequested: selectedTests
    });
    document.querySelectorAll('.labCheck').forEach(cb => { cb.checked = false; });
    alert(`🔬 Lab Order ${data.order.orderId} dispatched for ${data.order.patientName}.`);
  } catch (err) {
    alert('Unable to dispatch the lab order: ' + err.message);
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
    alert('Write at least one medicine (one per line).');
    return;
  }

  try {
    const data = await postJson('/api/doctor/prescription', {
      patientId: doctorState.activePatient.id,
      medicines,
      pharmacyTarget: 'AIIA Central Hospital Pharmacy & Jan Aushadhi Kendra'
    });
    document.getElementById('rxTextarea').value = '';
    alert(`💊 E-Prescription ${data.prescription.rxId} sent to the pharmacy.`);
  } catch (err) {
    alert('Unable to dispatch the e-prescription: ' + err.message);
  }
}

function viewFullUHR() {
  if (!doctorState.activePatient) return;
  window.open(`network.html?aadhaar=${encodeURIComponent(doctorState.activePatient.aadhaarId)}`, '_blank');
}
