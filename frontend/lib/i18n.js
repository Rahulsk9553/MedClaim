export const LANGUAGES = [
  { code: "en-IN", label: "English", native: "English" },
  { code: "hi-IN", label: "Hindi", native: "हिन्दी" },
  { code: "kn-IN", label: "Kannada", native: "ಕನ್ನಡ" },
];

const TRANSLATIONS = {
  "en-IN": {
    appName: "MedClaim Audit",
    tagline: "Luxury AI-Assisted Hospital Bill & Insurance Claim Verification",
    disclaimerBanner:
      "Not legal or medical advice. Your files are sent to Gemini for analysis. Uploaded files are never stored on the server.",
    nav: {
      upload: "Upload",
      verify: "Verify",
      review: "Review",
      report: "Report",
      medicines: "Medicines",
      letter: "Letter",
      rejected: "Rejected",
      history: "History",
    },
    home: {
      heroBadge: "v2 Fake Detection • Medicine Pricing • Tri-Lingual Voice",
      heroTitle: "Audit Hospital Bills, Spot Fakes & Maximize Your Insurance Claim",
      heroSub:
        "Upload one clear photo or PDF of a hospital document for instant QR/barcode & math authenticity checks, or add your policy to compute exact claimable amounts.",
      billLabel: "1. Hospital Bill / Receipt / Document (Required, JPG/PNG/PDF, max 10 MB)",
      policyLabel: "2. Insurance Policy Schedule (Optional, JPG/PNG/PDF, max 10 MB)",
      rejectionLabel: "3. TPA Rejection / Deduction Letter (Optional, JPG/PNG/PDF, max 10 MB)",
      verifyBtn: "Run Authenticity Check",
      extractBtn: "Extract & Audit Claim",
      samplesTitle: "Fictional DEMO Sample Files for Testing",
      samplesNote: "Download a sample file or load it directly into the upload slots above.",
    },
    verify: {
      title: "Document Authenticity Check & Fake Report",
      sub: "Evidence-based verification using OpenCV QR/barcode decoding, SHA-256 duplicate detection, arithmetic checks, and Gemini visual observations.",
      continueAudit: "Continue to Review & Audit",
      draftComplaint: "Draft Complaint Letter",
      viewRejected: "View Rejected Documents",
      howToVerify: "How to verify",
    },
    review: {
      title: "Review & Correct Extracted Bill & Policy Data",
      sub: "Inspect every item extracted by Gemini, verify bounding boxes, update quantities or already-claimed amounts, and run the Python audit.",
      runAudit: "Run Python Audit & Compute Claimable",
    },
    report: {
      title: "Claim Audit Report",
      sub: "Color-coded flags, policy clause citations, and claimable breakdown.",
    },
    medicines: {
      title: "Medicines, Taxes & Claimable Breakdown",
      sub: "Compare billed rates and GST against DEMO reference prices or printed MRP and policy sub-limits.",
      demoRefTitle: "Editable DEMO Reference Prices & Tax Rates",
    },
    letter: {
      title: "Appeal, Ombudsman & Complaint Letter",
      sub: "Generate a fact-based letter from your audit or Fake Report, edit it, and download as a formatted PDF.",
    },
    rejected: {
      title: "Rejected & Suspicious Documents",
      sub: "All documents flagged as Suspicious / likely fake (hashes & metadata only; no images stored).",
      fakeCount: "Suspicious / Fake Uploads",
      amountAttempted: "Total Amount Attempted",
    },
    history: {
      title: "Past Audit History",
      sub: "View, reopen, or delete saved hospital bill audits.",
    },
    assistant: {
      title: "Voice assistant",
      placeholder: "Ask a question about this bill or audit...",
      send: "Ask",
      speak: "Speak",
      listening: "Listening...",
      readResults: "Read Results",
      guideMe: "Guide Me",
      unsupported:
        "Speech recognition is not supported in this browser (Chrome or Edge recommended). Typing always works.",
      noKannadaVoice:
        "No Kannada (kn-IN) text-to-speech voice was detected on this device; text reply is shown below.",
      guides: {
        home: "Upload one clear photo or PDF of the hospital bill. You can also attach your policy and rejection letter, or test with the DEMO sample files.",
        verify: "Check the authenticity verdict and each reason below. If verified, continue to extract and audit. If suspicious, draft a complaint letter or check Rejected.",
        review: "Check the extracted hospital bill items and policy limits carefully. Correct any numbers or already-claimed amounts, then run the Python audit.",
        report: "Review the color-coded highlights: red shows errors, orange shows overcharges or non-payable items, yellow needs review, and green is OK.",
        medicines: "Check each medicine, injection, consumable, and test against the DEMO reference price and policy limit. Overpriced items are highlighted in orange.",
        letter: "Choose whether to address the insurer, Ombudsman, or hospital, generate the fact-based letter, edit if needed, and download it as a PDF.",
        rejected: "Here are all documents flagged as suspicious or likely fake, with total attempted amount. You can inspect a Fake Report, mark reviewed-genuine, or delete.",
        history: "Browse your saved audits, reopen any report or medicine table, or delete old entries.",
      },
    },
  },
  "hi-IN": {
    appName: "मेडक्लेम ऑडिट",
    tagline: "अस्पताल बिल और बीमा दावा जांच सहायक",
    disclaimerBanner:
      "यह कानूनी या चिकित्सा सलाह नहीं है। विश्लेषण के लिए आपकी फ़ाइलें Gemini को भेजी जाती हैं। अपलोड की गई फ़ाइलें सर्वर पर संग्रहीत नहीं होतीं।",
    nav: {
      upload: "अपलोड",
      verify: "सत्यापन",
      review: "समीक्षा",
      report: "रिपोर्ट",
      medicines: "दवाइयाँ",
      letter: "पत्र",
      rejected: "अस्वीकृत",
      history: "इतिहास",
    },
    home: {
      heroBadge: "v2 नकली बिल जांच • दवा मूल्य • त्रि-भाषी वॉइस सहायक",
      heroTitle: "अस्पताल बिल जांचें, नकली बिल पहचानें और सही बीमा दावा पाएं",
      heroSub:
        "QR/बारकोड और गणित जांच के लिए अस्पताल बिल की एक साफ फोटो या PDF अपलोड करें, या सटीक क्लेम राशि जानने के लिए पॉलिसी भी जोड़ें।",
      billLabel: "1. अस्पताल बिल / रसीद (अनिवार्य, JPG/PNG/PDF, अधिकतम 10 MB)",
      policyLabel: "2. बीमा पॉलिसी (वैकल्पिक, JPG/PNG/PDF, अधिकतम 10 MB)",
      rejectionLabel: "3. अस्वीकृति / कटौती पत्र (वैकल्पिक, JPG/PNG/PDF, अधिकतम 10 MB)",
      verifyBtn: "दस्तावेज़ की प्रामाणिकता जांचें",
      extractBtn: "डेटा निकालें और ऑडिट करें",
      samplesTitle: "परीक्षण के लिए काल्पनिक DEMO नमूना फ़ाइलें",
      samplesNote: "नमूना फ़ाइल डाउनलोड करें या सीधे अपलोड स्लॉट में लोड करें।",
    },
    verify: {
      title: "दस्तावेज़ प्रामाणिकता जांच और फ़ेक रिपोर्ट",
      sub: "OpenCV QR/बारकोड डिकोडिंग, SHA-256 डुप्लीकेट जांच, गणित मिलान और Gemini दृश्य अवलोकन पर आधारित।",
      continueAudit: "समीक्षा और ऑडिट पर जाएं",
      draftComplaint: "शिकायत पत्र तैयार करें",
      viewRejected: "अस्वीकृत दस्तावेज़ देखें",
      howToVerify: "सत्यापन कैसे करें",
    },
    review: {
      title: "निकाले गए बिल और पॉलिसी डेटा की समीक्षा करें",
      sub: "दवाओं, मात्रा, पहले से क्लेम की गई राशि और पॉलिसी शर्तों की जांच करें और ऑडिट चलाएं।",
      runAudit: "ऑडिट चलाएं और क्लेम राशि निकालें",
    },
    report: {
      title: "दावा ऑडिट रिपोर्ट",
      sub: "रंग-कोडित संकेत, पॉलिसी क्लॉज़ संदर्भ और कुल राशि विवरण।",
    },
    medicines: {
      title: "दवाइयाँ, कर और क्लेम योग्य राशि तालिका",
      sub: "बिल किए गए शुल्क और GST की तुलना DEMO संदर्भ मूल्य और पॉलिसी सीमा से करें।",
      demoRefTitle: "संपादन योग्य DEMO संदर्भ मूल्य और कर दर तालिका",
    },
    letter: {
      title: "अपील / लोकपाल / शिकायत पत्र",
      sub: "ऑडिट या फ़ेक रिपोर्ट के तथ्यों से पत्र बनाएं, संपादित करें और PDF डाउनलोड करें।",
    },
    rejected: {
      title: "अस्वीकृत और संदिग्ध दस्तावेज़",
      sub: "संदिग्ध / संभावित नकली के रूप में चिह्नित सभी दस्तावेज़ (केवल हैश और मेटाडेटा)।",
      fakeCount: "संदिग्ध / नकली अपलोड",
      amountAttempted: "कुल प्रयास की गई राशि",
    },
    history: {
      title: "पिछले ऑडिट का इतिहास",
      sub: "सहेजे गए ऑडिट देखें या हटाएं।",
    },
    assistant: {
      title: "वॉइस सहायक",
      placeholder: "इस बिल या ऑडिट के बारे में सवाल पूछें...",
      send: "पूछें",
      speak: "बोलें",
      listening: "सुन रहा है...",
      readResults: "परिणाम सुनें",
      guideMe: "मार्गदर्शन करें",
      unsupported:
        "इस ब्राउज़र में स्पीच रिकग्निशन उपलब्ध नहीं है (Chrome या Edge उपयोग करें)। टाइप करके पूछना हमेशा काम करता है।",
      noKannadaVoice:
        "इस डिवाइस पर चयनित भाषा की वॉइस उपलब्ध नहीं है; उत्तर नीचे टेक्स्ट में दिखाया गया है।",
      guides: {
        home: "अस्पताल के बिल की एक साफ फोटो या PDF अपलोड करें। आप पॉलिसी और अस्वीकृति पत्र भी जोड़ सकते हैं या DEMO नमूने आज़मा सकते हैं।",
        verify: "नीचे जांच परिणाम और कारण देखें। यदि सही है तो ऑडिट पर आगे बढ़ें। यदि संदिग्ध है तो शिकायत पत्र बनाएं।",
        review: "निकाली गई दवाओं, मात्रा और पॉलिसी सीमाओं की जांच करें, जरूरत हो तो सुधारें, फिर ऑडिट चलाएं।",
        report: "रंग संकेत देखें: लाल त्रुटि, नारंगी अधिक शुल्क या गैर-देय, पीला समीक्षा हेतु और हरा सही है।",
        medicines: "हर दवा और जांच की तुलना DEMO संदर्भ मूल्य से करें। अधिक कीमत वाली दवाएं नारंगी रंग में दिखाई गई हैं।",
        letter: "बीमा कंपनी, लोकपाल या अस्पताल चुनें, पत्र बनाएं, संपादित करें और PDF डाउनलोड करें।",
        rejected: "यहाँ सभी संदिग्ध दस्तावेज़ और कुल प्रयास राशि दिखाई गई है।",
        history: "यहाँ अपने पिछले ऑडिट देखें या हटाएं।",
      },
    },
  },
  "kn-IN": {
    appName: "ಮೆಡ್‌ಕ್ಲೈಮ್ ಆಡಿಟ್",
    tagline: "ಆಸ್ಪತ್ರೆ ಬಿಲ್ ಮತ್ತು ವಿಮಾ ಕ್ಲೈಮ್ ಪರಿಶೀಲನೆ",
    disclaimerBanner:
      "ಇದು ಕಾನೂನು ಅಥವಾ ವೈದ್ಯಕೀಯ ಸಲಹೆಯಲ್ಲ. ವಿಶ್ಲೇಷಣೆಗಾಗಿ ನಿಮ್ಮ ಫೈಲ್‌ಗಳನ್ನು Gemini ಗೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ. ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ಫೈಲ್‌ಗಳನ್ನು ಸರ್ವರ್‌ನಲ್ಲಿ ಉಳಿಸಲಾಗುವುದಿಲ್ಲ.",
    nav: {
      upload: "ಅಪ್‌ಲೋಡ್",
      verify: "ಪರಿಶೀಲನೆ",
      review: "ವಿಮರ್ಶೆ",
      report: "ವರದಿ",
      medicines: "ಔಷಧಗಳು",
      letter: "ಪತ್ರ",
      rejected: "ತಿರಸ್ಕೃತ",
      history: "ಇತಿಹಾಸ",
    },
    home: {
      heroBadge: "v2 ನಕಲಿ ಪತ್ತೆ • ಔಷಧ ದರ • ತ್ರಿಭಾಷಾ ಧ್ವನಿ ಸಹಾಯಕ",
      heroTitle: "ಆಸ್ಪತ್ರೆ ಬಿಲ್ ಪರಿಶೀಲಿಸಿ, ನಕಲಿ ಪತ್ತೆಹಚ್ಚಿ ಮತ್ತು ಸರಿಯಾದ ವಿಮಾ ಕ್ಲೈಮ್ ಪಡೆಯಿರಿ",
      heroSub:
        "QR/ಬಾರ್‌ಕೋಡ್ ಮತ್ತು ಲೆಕ್ಕಾಚಾರ ಪರಿಶೀಲನೆಗೆ ಆಸ್ಪತ್ರೆ ಬಿಲ್‌ನ ಒಂದು ಸ್ಪಷ್ಟ ಫೋಟೋ ಅಥವಾ PDF ಅಪ್‌ಲೋಡ್ ಮಾಡಿ, ಅಥವಾ ನಿಖರ ಕ್ಲೈಮ್ ಮೊತ್ತಕ್ಕಾಗಿ ಪಾಲಿಸಿ ಸೇರಿಸಿ.",
      billLabel: "1. ಆಸ್ಪತ್ರೆ ಬಿಲ್ / ರಸೀದಿ (ಕಡ್ಡಾಯ, JPG/PNG/PDF, ಗರಿಷ್ಠ 10 MB)",
      policyLabel: "2. ವಿಮಾ ಪಾಲಿಸಿ (ಐಚ್ಛಿಕ, JPG/PNG/PDF, ಗರಿಷ್ಠ 10 MB)",
      rejectionLabel: "3. ತಿರಸ್ಕೃತ / ಕಡಿತ ಪತ್ರ (ಐಚ್ಛಿಕ, JPG/PNG/PDF, ಗರಿಷ್ಠ 10 MB)",
      verifyBtn: "ದಾಖಲೆ ಸತ್ಯಾಸತ್ಯತೆ ಪರಿಶೀಲಿಸಿ",
      extractBtn: "ವಿವರ ತೆಗೆದು ಆಡಿಟ್ ಮಾಡಿ",
      samplesTitle: "ಪರೀಕ್ಷೆಗಾಗಿ ಕಾಲ್ಪನಿಕ DEMO ಮಾದರಿ ಫೈಲ್‌ಗಳು",
      samplesNote: "ಮಾದರಿ ಫೈಲ್ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ನೇರವಾಗಿ ಅಪ್‌ಲೋಡ್ ಸ್ಲಾಟ್‌ಗೆ ಲೋಡ್ ಮಾಡಿ.",
    },
    verify: {
      title: "ದಾಖಲೆ ಪರಿಶೀಲನೆ ಮತ್ತು ನಕಲಿ ವರದಿ",
      sub: "OpenCV QR/ಬಾರ್‌ಕೋಡ್ ಓದುವಿಕೆ, SHA-256 ನಕಲು ಪತ್ತೆ, ಲೆಕ್ಕಾಚಾರ ಪರಿಶೀಲನೆ ಮತ್ತು Gemini ದೃಶ್ಯ ವೀಕ್ಷಣೆ ಆಧಾರಿತ.",
      continueAudit: "ಪರಿಶೀಲನೆ ಮತ್ತು ಆಡಿಟ್‌ಗೆ ಮುಂದುವರಿಯಿರಿ",
      draftComplaint: "ದೂರು ಪತ್ರ ರಚಿಸಿ",
      viewRejected: "ತಿರಸ್ಕೃತ ದಾಖಲೆಗಳನ್ನು ನೋಡಿ",
      howToVerify: "ಪರಿಶೀಲಿಸುವುದು ಹೇಗೆ",
    },
    review: {
      title: "ತೆಗೆದ ಬಿಲ್ ಮತ್ತು ಪಾಲಿಸಿ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ",
      sub: "ಪ್ರತಿ ಔಷಧ, ಪ್ರಮಾಣ, ಈಗಾಗಲೇ ಕ್ಲೈಮ್ ಮಾಡಿದ ಮೊತ್ತ ಮತ್ತು ಪಾಲಿಸಿ ಮಿತಿಗಳನ್ನು ಸರಿಪಡಿಸಿ ಆಡಿಟ್ ನಡೆಸಿ.",
      runAudit: "ಪೈಥಾನ್ ಆಡಿಟ್ ನಡೆಸಿ",
    },
    report: {
      title: "ಕ್ಲೈಮ್ ಆಡಿಟ್ ವರದಿ",
      sub: "ಬಣ್ಣ-ಸಂಕೇತ ಗುರುತುಗಳು, ಪಾಲಿಸಿ ನಿಯಮಗಳು ಮತ್ತು ಒಟ್ಟು ಮೊತ್ತ.",
    },
    medicines: {
      title: "ಔಷಧಗಳು, ತೆರಿಗೆ ಮತ್ತು ಕ್ಲೈಮ್ ಮೊತ್ತ ಪಟ್ಟಿ",
      sub: "DEMO ಉಲ್ಲೇಖ ದರಗಳು ಅಥವಾ ಮುದ್ರಿತ MRP ಮತ್ತು ಪಾಲಿಸಿ ಮಿತಿಗಳೊಂದಿಗೆ ಹೋಲಿಸಿ.",
      demoRefTitle: "ತಿದ್ದುಪಡಿ ಮಾಡಬಹುದಾದ DEMO ಉಲ್ಲೇಖ ದರ ಪಟ್ಟಿ",
    },
    letter: {
      title: "ಮನವಿ / ಒಂಬುಡ್ಸ್‌ಮನ್ / ದೂರು ಪತ್ರ",
      sub: "ಪತ್ತೆಯಾದ ಸತ್ಯಾಂಶಗಳಿಂದ ಪತ್ರ ರಚಿಸಿ, ತಿದ್ದುಪಡಿ ಮಾಡಿ ಮತ್ತು PDF ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.",
    },
    rejected: {
      title: "ತಿರಸ್ಕೃತ ಮತ್ತು ಅನುಮಾನಾಸ್ಪದ ದಾಖಲೆಗಳು",
      sub: "ಅನುಮಾನಾಸ್ಪದ / ನಕಲಿ ಎಂದು ಗುರುತಿಸಲಾದ ಎಲ್ಲಾ ದಾಖಲೆಗಳು.",
      fakeCount: "ಅನುಮಾನಾಸ್ಪದ / ನಕಲಿ ಅಪ್‌ಲೋಡ್‌ಗಳು",
      amountAttempted: "ಪ್ರಯತ್ನಿಸಿದ ಒಟ್ಟು ಮೊತ್ತ",
    },
    history: {
      title: "ಹಿಂದಿನ ಆಡಿಟ್ ಇತಿಹಾಸ",
      sub: "ಉಳಿಸಿದ ಆಡಿಟ್‌ಗಳನ್ನು ನೋಡಿ ಅಥವಾ ಅಳಿಸಿ.",
    },
    assistant: {
      title: "ಧ್ವನಿ ಸಹಾಯಕ",
      placeholder: "ಈ ಬಿಲ್ ಅಥವಾ ಆಡಿಟ್ ಬಗ್ಗೆ ಪ್ರಶ್ನೆ ಕೇಳಿ...",
      send: "ಕೇಳಿ",
      speak: "ಮಾತನಾಡಿ",
      listening: "ಆಲಿಸುತ್ತಿದೆ...",
      readResults: "ಫಲಿತಾಂಶ ಓದಿ",
      guideMe: "ಮಾರ್ಗದರ್ಶನ ನೀಡಿ",
      unsupported:
        "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ಲಭ್ಯವಿಲ್ಲ (Chrome ಅಥವಾ Edge ಬಳಸಿ). ಟೈಪ್ ಮಾಡಿ ಕೇಳುವುದು ಯಾವಾಗಲೂ ಕೆಲಸ ಮಾಡುತ್ತದೆ.",
      noKannadaVoice:
        "ಈ ಸಾಧನದಲ್ಲಿ ಕನ್ನಡ (kn-IN) ಧ್ವನಿ ಲಭ್ಯವಿಲ್ಲ; ಉತ್ತರವನ್ನು ಕೆಳಗೆ ಪಠ್ಯದಲ್ಲಿ ತೋರಿಸಲಾಗಿದೆ.",
      guides: {
        home: "ಆಸ್ಪತ್ರೆ ಬಿಲ್‌ನ ಒಂದು ಸ್ಪಷ್ಟ ಫೋಟೋ ಅಥವಾ PDF ಅಪ್‌ಲೋಡ್ ಮಾಡಿ. ಪಾಲಿಸಿ ಸೇರಿಸಬಹುದು ಅಥವಾ DEMO ಮಾದರಿ ಬಳಸಿ ಪರೀಕ್ಷಿಸಬಹುದು.",
        verify: "ಪರಿಶೀಲನೆ ಫಲಿತಾಂಶ ಮತ್ತು ಕಾರಣಗಳನ್ನು ಕೆಳಗೆ ನೋಡಿ. ಸರಿಯಾಗಿದ್ದರೆ ಆಡಿಟ್‌ಗೆ ಮುಂದುವರಿಯಿರಿ, ಅನುಮಾನಾಸ್ಪದವಾಗಿದ್ದರೆ ದೂರು ಪತ್ರ ಬರೆಯಿರಿ.",
        review: "ತೆಗೆದ ಔಷಧಿಗಳು ಮತ್ತು ಪಾಲಿಸಿ ಮಿತಿಗಳನ್ನು ಪರಿಶೀಲಿಸಿ, ಅಗತ್ಯವಿದ್ದರೆ ತಿದ್ದುಪಡಿ ಮಾಡಿ ನಂತರ ಆಡಿಟ್ ನಡೆಸಿ.",
        report: "ಬಣ್ಣದ ಗುರುತುಗಳನ್ನು ನೋಡಿ: ಕೆಂಪು ದೋಷ, ಕಿತ್ತಳೆ ಹೆಚ್ಚುವರಿ ದರ ಅಥವಾ ಪಾವತಿಸಲಾಗದ ಐಟಂ, ಹಳದಿ ಪರಿಶೀಲನೆಗೆ, ಹಸಿರು ಸರಿ.",
        medicines: "ಪ್ರತಿ ಔಷಧದ ದರವನ್ನು DEMO ಉಲ್ಲೇಖ ದರದೊಂದಿಗೆ ಹೋಲಿಸಿ. ಹೆಚ್ಚಿನ ಬೆಲೆಯ ಔಷಧಗಳನ್ನು ಕಿತ್ತಳೆ ಬಣ್ಣದಲ್ಲಿ ಗುರುತಿಸಲಾಗಿದೆ.",
        letter: "ವಿಮಾ ಕಂಪನಿ, ಒಂಬುಡ್ಸ್‌ಮನ್ ಅಥವಾ ಆಸ್ಪತ್ರೆಯನ್ನು ಆಯ್ಕೆ ಮಾಡಿ ಪತ್ರ ರಚಿಸಿ ಮತ್ತು PDF ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.",
        rejected: "ಇಲ್ಲಿ ಎಲ್ಲಾ ಅನುಮಾನಾಸ್ಪದ ದಾಖಲೆಗಳು ಮತ್ತು ಒಟ್ಟು ಮೊತ್ತವನ್ನು ತೋರಿಸಲಾಗಿದೆ.",
        history: "ನಿಮ್ಮ ಹಿಂದಿನ ಆಡಿಟ್‌ಗಳನ್ನು ಇಲ್ಲಿ ನೋಡಿ ಅಥವಾ ಅಳಿಸಿ.",
      },
    },
  },
};

export function getTranslations(lang) {
  return TRANSLATIONS[lang] || TRANSLATIONS["en-IN"];
}
