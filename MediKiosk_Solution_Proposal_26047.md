# MediKiosk: AI-Powered Clinical History & Interconnected Health Platform
**Problem Statement ID:** 26047  
**Title:** Patient Case-Taking Software  
**Organization:** Ministry of Ayush / All India Institute of Ayurveda (AIIA)  
**Category:** Software | **Theme:** MedTech / BioTech / HealthTech  

---

## Executive Summary

**MediKiosk** is a next-generation, multilingual AI clinical intake platform engineered specifically for high-density outpatient departments (OPDs) in Indian government and AYUSH healthcare institutions. In Indian public OPDs handling 4,000–10,000 daily patients, doctor consultation times average 2 to 5 minutes. Within this narrow window, doctors must elicit history, examine patients, review fragmented physical records, formulate diagnoses, and prescribe.

MediKiosk solves this bottleneck by offloading history acquisition and document digitization to an automated, self-service AI kiosk before the consultation begins. Furthermore, MediKiosk connects the patient’s **Aadhaar / ABHA ID** to an **Inter-Hospital & Pharmacy Network**, allowing physicians to view prior cross-hospital medical history (e.g., from AIIMS, AIIA, Safdarjung), dispatch e-prescriptions directly to connected pharmacies, and route diagnostic test orders directly to integrated labs.

---

## System Architecture

```mermaid
graph TD
    subgraph Patient Self-Service Kiosk Terminal
        A[Patient Kiosk] --> B[Aadhaar / ABHA Verification & Audio Consent]
        B --> C{Select Intake Mode}
        C -->|Allopathic Intake| D[Adaptive SOCRATES Voice/Touch AI Engine]
        C -->|AYUSH Intake| E[Dashavidha Pariksha Voice/Touch AI Engine]
        D --> F[Red-Flag Emergency Detector]
        E --> F
        A --> G[Document OCR & Intelligence Engine]
        G --> H[Entity Extraction: Medications, Diagnoses, Out-of-Bound Labs]
    end

    subgraph AI Processing & FHIR Integration Engine
        F --> I[Structured History Summarizer]
        H --> I
        I --> J[FHIR R4 Bundle Mapper & ABDM Integrator]
    end

    subgraph Central Inter-Hospital Ecosystem (Aadhaar Linked)
        J --> K[(Aadhaar Unified Health Record Ledger)]
        K <--> L[Inter-Hospital Sync API]
        L <--> H1[All India Institute of Ayurveda - Delhi]
        L <--> H2[AIIMS - New Delhi]
        L <--> H3[Safdarjung Hospital]
    end

    subgraph Physician & Action Fulfillment Network
        J --> M[Doctor's Interactive Clinical Dashboard]
        M --> N[Order Diagnostic / Lab Tests] --> O[Connected Diagnostic Lab Network Portal]
        M --> P[Write E-Prescriptions] --> Q[Connected Pharmacy Network Portal]
        O -->|Lab Results & Out-of-Bounds Auto-Sync| K
        Q -->|Dispensing Status Update| K
    end
```

---

## Detailed Module Specifications

### Module A: Multilingual Conversational Multimodal History Engine
- **Dual Voice & Touch Interface**: Patients can either speak naturally in their preferred language (Hindi, English, regional languages) or select large touch-friendly visual icons designed for low-literacy users.
- **Adaptive SOCRATES Framework**: Dynamically probes chief complaints using standard medical diagnostic reasoning (Onset, Location, Duration, Character, Aggravating/Relieving factors, Radiation, Timing, Severity).
- **AYUSH Dashavidha Pariksha Mode**: Evaluates Ayurvedic clinical parameters:
  - *Prakriti* (Physical and mental constitution: Vata, Pitta, Kapha)
  - *Vikriti* (Current pathological imbalance)
  - *Agni* (Digestive capacity & metabolic status)
  - *Koshtha* (Bowel nature and GI motility)
  - *Ahara-Vihara* (Dietary habits and daily routine)
  - *Sara, Samhanana, Satmya, Sattva, Vaya* (Tissue excellence, compactness, adaptability, psychological strength, age evaluation).
- **Red-Flag Emergency Triage**: Scans responses in real-time for high-risk symptoms (e.g., acute crushing chest pain, facial drooping, dyspnea, high fever with altered sensorium). Instantly triggers a priority emergency alert to the Doctor's Dashboard and triage staff.

### Module B: Medical Document Digitization & Intelligence (OCR Pipeline)
- **Multilingual OCR Engine**: Scans physical prescriptions, handwritten doctor notes, discharge summaries, and lab test reports.
- **Intelligent Entity Extraction**:
  - Automatically dates and chronologically organizes prior medical documents.
  - Extracts active medications, dosages, frequency, and historical diagnoses.
  - Highlights out-of-range lab parameters (e.g., Blood Glucose > 200 mg/dL, HbA1c = 8.5% HIGH, Creatinine elevated) with red indicators for physician review.

### Module C: Doctor’s Interactive Clinical Workstation & Dashboard
- **Priority Patient Queue**: Automatically categorizes OPD patients into *EMERGENCY (Red)*, *URGENT (Yellow)*, and *ROUTINE (Green)* based on AI triage.
- **Physician-Ready Summary**: Displays a clean, structured clinical draft (Chief Complaint $\rightarrow$ HPI $\rightarrow$ Past History $\rightarrow$ Medications $\rightarrow$ Dashavidha Pariksha $\rightarrow$ ROS) within seconds of patient room entry.
- **Editable & Verifiable**: Doctors retain total clinical control to amend, add notes, or confirm draft summaries with a single click.
- **Integrated Diagnostic Order Suite**: Allows physicians to select lab tests (e.g., Lipid Profile, LFT, CBC, X-Ray) and route them electronically to connected diagnostic labs.
- **Integrated E-Prescription Writer**: Formulates e-prescriptions and dispatches them directly to the hospital or Jan Aushadhi pharmacy network.

### Module D: Inter-Hospital Network & Aadhaar Unified Health Record (UHR)
- **Aadhaar-Linked Longitudinal History**: Integrates patient health data across multiple participating government and private hospitals using the 12-digit Aadhaar / ABHA ID.
- **Cross-Hospital Synchronized History**: Physicians at any connected institution can view previous discharge summaries, prior prescriptions, and lab trends from AIIMS, AIIA, Safdarjung, or regional civil hospitals.
- **Diagnostic Lab Portal**: Connected labs receive test requests directly from doctor dashboards, process samples, upload lab results, and auto-sync out-of-range indicators back to the patient’s Aadhaar UHR and physician dashboard.
- **Pharmacy Dispatch Portal**: Pharmacies receive digital prescriptions directly, verify stock availability (e.g., Jan Aushadhi stock), and mark prescriptions as fulfilled/dispensed in real-time.

### Module E: Privacy, Consent & ABDM Compliance Framework
- **Digital Personal Data Protection (DPDP) Act 2023 Compliance**: Incorporates audio-guided granular consent explaining data collection in the patient’s native language.
- **Automated Session Purge**: Clears all transient memory cache from the kiosk terminal immediately upon intake completion.
- **FHIR R4 JSON Standards**: Exports standardized FHIR R4 bundles (`Patient`, `Condition`, `MedicationRequest`, `DiagnosticReport`, `Observation`) compatible with the Ayushman Bharat Digital Mission (ABDM) Health Information Exchange.

---

## Technical Stack

| Component | Architecture & Technology |
| :--- | :--- |
| **Kiosk & Web UI Frontend** | Responsive HTML5, CSS3 Modern Flex/Grid Layouts, JavaScript (ES6+), Audio Web APIs, Speech Synthesis & Recognition Simulation |
| **Backend & API Engine** | Node.js, Express.js RESTful Microservices, Async Event Pipelines |
| **AI & NLP Summarization** | Rule-constrained Clinical Dialogue Manager, SOCRATES & Dashavidha Pariksha Ontology Parsers |
| **Document OCR Engine** | Multi-lingual Image/PDF OCR Pipeline with Regex & Entity Recognition |
| **Database & UHR Vault** | In-memory / MongoDB JSON Store for FHIR R4 Bundles & Aadhaar Ledger |
| **Interoperability** | ABDM FHIR R4 REST APIs, DPDP 2023 Encrypted Consent Protocols |

---

## Verification & Deployment Strategy

1. **Kiosk End-to-End Simulation**:
   - Verify Aadhaar authentication (`9876-5432-1098`), audio consent, Allopathic & AYUSH intake modes, prescription scan OCR parsing, and Red-Flag emergency triggers.
2. **Doctor Workstation Testing**:
   - Verify priority queue sorting, interactive draft editing, diagnostic test ordering, and e-prescription generation.
3. **Inter-Hospital & Pharmacy Network Validation**:
   - Search patient by Aadhaar ID across multiple hospital nodes (AIIA, AIIMS, Safdarjung).
   - Verify lab order receipt, lab result submission, and automatic pharmacy dispensing tracking.

---
*Document saved to system directory at `C:\Users\Admin\.gemini\antigravity\scratch\medikiosk\MediKiosk_Solution_Proposal_26047.md` and `C:\Users\Admin\.gemini\antigravity\scratch\MediKiosk_Solution_Proposal_26047.md`.*
