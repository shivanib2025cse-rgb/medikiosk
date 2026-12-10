let doctorState = {
  queue: [],
  activePatient: null
};

document.addEventListener('DOMContentLoaded', () => {
  loadDoctorQueue();
});

async function loadDoctorQueue() {
  try {
    const res = await fetch('/api/doctor/queue');
    const data = await res.json();
    if (data.success && data.queue) {
      doctorState.queue = data.queue;
      renderQueue();
      if (doctorState.queue.length > 0) {
        const activeStillPresent = doctorState.activePatient &&
          doctorState.queue.some(patient => patient.id === doctorState.activePatient.id);
        if (!activeStillPresent) {
          selectPatient(doctorState.queue[0].id);
        } else {
          selectPatient(doctorState.activePatient.id);
        }
      } else {
        doctorState.activePatient = null;
        document.getElementById('queueList').innerHTML = '<div style="color: var(--text-muted);">No patients waiting.</div>';
      }
    }
  } catch (err) {
    console.error("Failed to load queue:", err);
  }
}

function renderQueue() {
  const container = document.getElementById('queueList');
  if (!container) return;

  container.innerHTML = doctorState.queue.map(p => {
    const isEmergency = p.priority === 'EMERGENCY';
    const isUrgent = p.priority === 'URGENT';
    const badgeClass = isEmergency ? 'badge-red' : (isUrgent ? 'badge-yellow' : 'badge-green');
    const activeClass = (doctorState.activePatient && doctorState.activePatient.id === p.id) ? 'active' : '';

    return `
      <div class="queue-item ${isEmergency ? 'emergency' : ''} ${activeClass}" onclick="selectPatient('${p.id}')">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.3rem;">
          <strong style="font-size: 0.95rem;">${p.tokenNumber} — ${p.name}</strong>
          <span class="badge ${badgeClass}">${p.priority}</span>
        </div>
        <div style="font-size: 0.8rem; color: var(--text-muted);">
          ${p.age}${p.gender ? p.gender[0] : ''} | ${p.mode} Mode | ${p.timestamp}
        </div>
        ${p.redFlags && p.redFlags.length ? `
          <div style="font-size: 0.75rem; color: var(--danger); font-weight: 700; margin-top: 0.3rem;">
            🚨 ${p.redFlags[0]}
          </div>
        ` : ''}
      </div>
    `;
  }).join('');
}

function selectPatient(patientId) {
  const patient = doctorState.queue.find(p => p.id === patientId);
  if (!patient) return;

  doctorState.activePatient = patient;
  renderQueue();

  // Populate Header
  document.getElementById('patientNameHeader').innerText = patient.name;
  document.getElementById('patientTokenBadge').innerText = `Token: ${patient.tokenNumber} (${patient.priority})`;
  document.getElementById('patientTokenBadge').className = `badge ${patient.priority === 'EMERGENCY' ? 'badge-red' : (patient.priority === 'URGENT' ? 'badge-yellow' : 'badge-green')}`;
  document.getElementById('patientModeBadge').innerText = `${patient.mode} Mode`;
  document.getElementById('patientMetaHeader').innerText = `Age: ${patient.age}${patient.gender ? patient.gender[0] : ''} | ABHA: ${patient.abhaId} | Aadhaar: ${patient.aadhaarId} | Phone: ${patient.phone}`;

  // Populate Summary
  document.getElementById('summaryTextarea').value = patient.summary;

  // Populate AYUSH & Allopathic Details
  const ayushBox = document.getElementById('ayushDetailsBox');
  if (patient.mode === 'AYUSH' && patient.intakeData.ayushData) {
    const a = patient.intakeData.ayushData;
    ayushBox.innerHTML = `
      <div>• <strong>Prakriti:</strong> ${a.prakriti || 'N/A'}</div>
      <div>• <strong>Vikriti:</strong> ${a.vikriti || 'N/A'}</div>
      <div>• <strong>Agni:</strong> ${a.agni || 'N/A'}</div>
      <div>• <strong>Koshtha:</strong> ${a.koshtha || 'N/A'}</div>
      <div>• <strong>Ahara-Vihara:</strong> ${a.aharaVihara || 'N/A'}</div>
    `;
  } else {
    ayushBox.innerHTML = `<div><em>Allopathic Mode Selected — Standard History Active</em></div>`;
  }

  const alloBox = document.getElementById('allopathicDetailsBox');
  alloBox.innerHTML = `
    <div>• <strong>Chief Complaint:</strong> ${patient.intakeData.chiefComplaint || 'N/A'}</div>
    <div>• <strong>Past Meds:</strong> ${patient.intakeData.medications ? patient.intakeData.medications.join(', ') : 'None'}</div>
    <div>• <strong>Allergies:</strong> ${patient.intakeData.allergies || 'None'}</div>
    ${patient.redFlags && patient.redFlags.length ? `<div>• <strong>Red Flags:</strong> <span style="color: var(--danger); font-weight: 700;">${patient.redFlags.join('; ')}</span></div>` : ''}
  `;

  // Populate OCR Docs
  const docsContainer = document.getElementById('scannedDocsContainer');
  if (patient.intakeData.scannedDocs && patient.intakeData.scannedDocs.length) {
    docsContainer.innerHTML = patient.intakeData.scannedDocs.map(doc => `
      <div style="background: #f8fafc; padding: 0.8rem; border-radius: 8px; border: 1px solid var(--border); margin-bottom: 0.6rem;">
        <strong>📄 ${doc.fileName}</strong>
        ${doc.extractedMeds ? `<div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 0.2rem;">Meds: ${doc.extractedMeds.join(', ')}</div>` : ''}
        ${doc.outOfBounds ? `<div style="font-size: 0.75rem; color: var(--danger); font-weight: 600; margin-top: 0.2rem;">⚠️ ${doc.outOfBounds.join(', ')}</div>` : ''}
      </div>
    `).join('');
  } else {
    docsContainer.innerHTML = `<div style="color: var(--text-muted);">No uploaded documents for this visit.</div>`;
  }
}

async function saveSummary() {
  if (!doctorState.activePatient) return;
  const newSummary = document.getElementById('summaryTextarea').value;

  try {
    const res = await fetch('/api/doctor/update-summary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patientId: doctorState.activePatient.id,
        summary: newSummary,
        status: "COMPLETED"
      })
    });
    const data = await res.json();
    if (data.success) {
      alert("✅ Physician Summary updated and saved to patient's ABHA record!");
    }
  } catch (err) {
    alert("Unable to save summary. Please check your connection and try again.");
  }
}

async function dispatchLabOrder() {
  if (!doctorState.activePatient) return;
  const selectedTests = Array.from(document.querySelectorAll('.labCheck:checked')).map(cb => cb.value);

  if (selectedTests.length === 0) {
    alert("Please select at least one diagnostic test to dispatch.");
    return;
  }

  const payload = {
    patientId: doctorState.activePatient.id,
    tokenNumber: doctorState.activePatient.tokenNumber,
    patientName: doctorState.activePatient.name,
    aadhaarId: doctorState.activePatient.aadhaarId,
    doctorName: "Dr. A. K. Shastri (AIIA OPD)",
    testsRequested: selectedTests
  };

  try {
    const res = await fetch('/api/doctor/lab-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.success) {
      alert(`🔬 Diagnostic Lab Order (${data.order.orderId}) successfully dispatched to Diagnostic Lab Network!`);
    }
  } catch (err) {
    alert("Unable to dispatch the lab order. Please try again.");
  }
}

async function dispatchPrescription() {
  if (!doctorState.activePatient) return;
  const rxText = document.getElementById('rxTextarea').value;

  const medicines = rxText.split('\n').map(line => ({ name: line.trim() })).filter(m => m.name);

  const payload = {
    patientId: doctorState.activePatient.id,
    tokenNumber: doctorState.activePatient.tokenNumber,
    patientName: doctorState.activePatient.name,
    aadhaarId: doctorState.activePatient.aadhaarId,
    doctorName: "Dr. A. K. Shastri (AIIA OPD)",
    medicines,
    pharmacyTarget: "AIIA Central Hospital Pharmacy & Jan Aushadhi Kendra"
  };

  try {
    const res = await fetch('/api/doctor/prescription', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.success) {
      alert(`💊 E-Prescription (${data.prescription.rxId}) successfully dispatched to Pharmacy Network!`);
    }
  } catch (err) {
    alert("Unable to dispatch the e-prescription. Please try again.");
  }
}

function viewFullUHR() {
  if (!doctorState.activePatient) return;
  window.open(`network.html?aadhaar=${doctorState.activePatient.aadhaarId}`, '_blank');
}
