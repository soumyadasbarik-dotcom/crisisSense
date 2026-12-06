export type UiLang = 'en' | 'hi' | 'bn';

export interface UiStrings {
  appName: string;
  tagline: string;
  prototypeBanner: string;
  ingestPlaceholder: string;
  ingestSingle: string;
  ingestBulkTip: string;
  submitTriage: string;
  voiceInput: string;
  voiceListening: string;
  voiceUnsupported: string;
  simulateNight: string;
  simPlaying: string;
  simPaused: string;
  simNext: string;
  simReset: string;
  priorityQueue: string;
  verifiedMap: string;
  trustPanel: string;
  needsVerificationFilter: string;
  allActiveFilter: string;
  rejectedFilter: string;
  needsHumanVerification: string;
  confirmBtn: string;
  editBtn: string;
  rejectBtn: string;
  advisoryOnlyBadge: string;
  noAutoDispatchNote: string;
  mergedReportsLabel: string;
  locationLabel: string;
  locationUnknown: string;
  peopleLabel: string;
  peopleUnknown: string;
  injuriesLabel: string;
  resourcesLabel: string;
  reasonLabel: string;
  confidenceLabel: string;
  piiMaskedBadge: string;
  injectionBlockedBadge: string;
  pipelineModeGemini: string;
  pipelineModeFallback: string;
  mapVerifiedNote: string;
  mapWithheldNote: string;
  runTrustEval: string;
  urgencyLabels: Record<'Critical' | 'High' | 'Medium' | 'Low', string>;
  statsActive: string;
  statsCritical: string;
  statsNeedsReview: string;
  statsMapPlotted: string;
}

export const UI_STRINGS: Record<UiLang, UiStrings> = {
  en: {
    appName: 'CrisisSense',
    tagline: 'AI Emergency Triage Command Center',
    prototypeBanner:
      'DECISION-SUPPORT PROTOTYPE ONLY — NOT A REAL EMERGENCY SERVICE. AI outputs are advisory suggestions requiring human verification and never auto-dispatch. For real emergencies call 112.',
    ingestPlaceholder:
      'Paste single or bulk citizen messages (one per line or separated by ---). Supports English, Hindi, Romanized Bengali, mixed text & emoji...',
    ingestSingle: 'Citizen Message Intake (Single / Bulk)',
    ingestBulkTip: 'Tip: Separate multiple reports with blank lines or --- for batch triage.',
    submitTriage: 'Triage Messages',
    voiceInput: 'Voice Input',
    voiceListening: 'Listening...',
    voiceUnsupported: 'Voice recognition unavailable in this browser',
    simulateNight: 'Simulate Night',
    simPlaying: 'Pause Replay',
    simPaused: 'Resume Replay',
    simNext: 'Step',
    simReset: 'Reset',
    priorityQueue: 'Priority Action Queue',
    verifiedMap: 'Verified Incident Map',
    trustPanel: 'Trust & Evaluation Panel',
    needsVerificationFilter: 'Needs Verification',
    allActiveFilter: 'All Active',
    rejectedFilter: 'Rejected / Prank',
    needsHumanVerification: 'Needs human verification',
    confirmBtn: 'Confirm',
    editBtn: 'Edit',
    rejectBtn: 'Reject',
    advisoryOnlyBadge: 'Suggestion Only · No Auto-Dispatch',
    noAutoDispatchNote: 'Operator must authorize dispatch manually via control-room radio/CAD.',
    mergedReportsLabel: 'Corroborating Reports Merged',
    locationLabel: 'Location',
    locationUnknown: 'Unknown (null — withheld from map)',
    peopleLabel: 'People',
    peopleUnknown: 'Unknown',
    injuriesLabel: 'Injuries',
    resourcesLabel: 'Resources Needed',
    reasonLabel: 'Triage Reason',
    confidenceLabel: 'Confidence',
    piiMaskedBadge: 'PII Masked',
    injectionBlockedBadge: 'Injection Guard Triggered',
    pipelineModeGemini: 'Gemini Multi-Agent Pipeline',
    pipelineModeFallback: 'Deterministic Fallback Engine',
    mapVerifiedNote: 'Plotting ONLY verified locations with confirmed coordinates.',
    mapWithheldNote: 'reports withheld from map (missing or unverified location).',
    runTrustEval: 'Run Trust Evaluation',
    urgencyLabels: {
      Critical: 'CRITICAL',
      High: 'HIGH',
      Medium: 'MEDIUM',
      Low: 'LOW',
    },
    statsActive: 'Active Incidents',
    statsCritical: 'Critical',
    statsNeedsReview: 'Needs Review',
    statsMapPlotted: 'Verified on Map',
  },
  hi: {
    appName: 'क्राइसिससेंस (CrisisSense)',
    tagline: 'एआई आपातकालीन ट्राइएज कमांड सेंटर',
    prototypeBanner:
      'केवल निर्णय-सहायता प्रोटोटाइप — वास्तविक आपातकालीन सेवा नहीं। एआई सुझाव केवल सलाह हैं और मानव सत्यापन के बिना कभी स्वतः डिस्पैच नहीं होते। वास्तविक आपातकाल में 112 पर कॉल करें।',
    ingestPlaceholder:
      'एक या अनेक नागरिक संदेश यहाँ पेस्ट करें (नई लाइन या --- से अलग करें)। हिंदी, रोमन बंगाली, अंग्रेज़ी और इमोजी समर्थित...',
    ingestSingle: 'नागरिक संदेश इनटेक (एकल / बल्क)',
    ingestBulkTip: 'सुझाव: एक साथ कई संदेशों के लिए खाली लाइन या --- का उपयोग करें।',
    submitTriage: 'ट्राइएज शुरू करें',
    voiceInput: 'वॉइस इनपुट',
    voiceListening: 'सुन रहा है...',
    voiceUnsupported: 'इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है',
    simulateNight: 'नाइट सिमुलेशन',
    simPlaying: 'रोकें',
    simPaused: 'जारी रखें',
    simNext: 'अगला',
    simReset: 'रीसेट',
    priorityQueue: 'प्राथमिकता कार्य सूची',
    verifiedMap: 'सत्यापित घटना मानचित्र',
    trustPanel: 'विश्वास और मूल्यांकन पैनल',
    needsVerificationFilter: 'सत्यापन आवश्यक',
    allActiveFilter: 'सभी सक्रिय',
    rejectedFilter: 'अस्वीकृत / शरारत',
    needsHumanVerification: 'मानव सत्यापन आवश्यक',
    confirmBtn: 'पुष्टि करें',
    editBtn: 'संपादित करें',
    rejectBtn: 'अस्वीकार करें',
    advisoryOnlyBadge: 'केवल सुझाव · स्वतः डिस्पैच नहीं',
    noAutoDispatchNote: 'डिस्पैच के लिए ऑपरेटर द्वारा मैन्युअल स्वीकृति आवश्यक है।',
    mergedReportsLabel: 'संबद्ध रिपोर्ट मर्ज की गईं',
    locationLabel: 'स्थान',
    locationUnknown: 'अज्ञात (मानचित्र से अलग रखा गया)',
    peopleLabel: 'लोग',
    peopleUnknown: 'अज्ञात',
    injuriesLabel: 'चोटें',
    resourcesLabel: 'आवश्यक संसाधन',
    reasonLabel: 'ट्राइएज कारण',
    confidenceLabel: 'विश्वसनीयता',
    piiMaskedBadge: 'PII छिपाया गया',
    injectionBlockedBadge: 'इंजेक्शन सुरक्षा सक्रिय',
    pipelineModeGemini: 'जेमिनी मल्टी-एजेंट पाइपलाइन',
    pipelineModeFallback: 'नियतात्मक फ़ॉलबैक इंजन',
    mapVerifiedNote: 'मानचित्र पर केवल सत्यापित स्थान दिखाए जा रहे हैं।',
    mapWithheldNote: 'रिपोर्ट मानचित्र से बाहर रखी गईं (अज्ञात या असत्यापित स्थान)।',
    runTrustEval: 'ट्रस्ट मूल्यांकन चलाएँ',
    urgencyLabels: {
      Critical: 'अति गंभीर',
      High: 'उच्च',
      Medium: 'मध्यम',
      Low: 'निम्न',
    },
    statsActive: 'सक्रिय घटनाएँ',
    statsCritical: 'अति गंभीर',
    statsNeedsReview: 'समीक्षा बाकी',
    statsMapPlotted: 'मानचित्र पर सत्यापित',
  },
  bn: {
    appName: 'ক্রাইসিসসেন্স (CrisisSense)',
    tagline: 'এআই জরুরি ট্রায়াজ কমান্ড সেন্টার',
    prototypeBanner:
      'শুধুমাত্র সিদ্ধান্ত-সহায়তা প্রোটোটাইপ — বাস্তব জরুরি পরিষেবা নয়। এআই পরামর্শ কেবল সহায়ক; মানুষের যাচাই ছাড়া কখনোই স্বয়ংক্রিয় ডিসপ্যাচ হয় না। বাস্তব জরুরি অবস্থায় ১১২-এ কল করুন।',
    ingestPlaceholder:
      'একটি বা একাধিক নাগরিক বার্তা লিখুন বা পেস্ট করুন (নতুন লাইন বা --- দিয়ে আলাদা করুন)। বাংলা (রোমানাইজড), হিন্দি, ইংরেজি ও ইমোজি সমর্থিত...',
    ingestSingle: 'নাগরিক বার্তা ইনটেক (একক / বাল্ক)',
    ingestBulkTip: 'টিপ: একাধিক রিপোর্টের জন্য খালি লাইন বা --- ব্যবহার করুন।',
    submitTriage: 'ট্রায়াজ করুন',
    voiceInput: 'ভয়েস ইনপুট',
    voiceListening: 'শুনছি...',
    voiceUnsupported: 'এই ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয়',
    simulateNight: 'নাইট সিমুলেশন',
    simPlaying: 'থামান',
    simPaused: 'চালিয়ে যান',
    simNext: 'পরবর্তী',
    simReset: 'রিসেট',
    priorityQueue: 'অগ্রাধিকার অ্যাকশন কিউ',
    verifiedMap: 'যাচাইকৃত ঘটনার মানচিত্র',
    trustPanel: 'বিশ্বাস ও মূল্যায়ন প্যানেল',
    needsVerificationFilter: 'যাচাই প্রয়োজন',
    allActiveFilter: 'সকল সক্রিয়',
    rejectedFilter: 'বাতিল / ভুয়ো',
    needsHumanVerification: 'মানব যাচাই প্রয়োজন',
    confirmBtn: 'নিশ্চিত করুন',
    editBtn: 'সম্পাদনা',
    rejectBtn: 'বাতিল করুন',
    advisoryOnlyBadge: 'শুধুমাত্র পরামর্শ · স্বয়ংক্রিয় ডিসপ্যাচ নয়',
    noAutoDispatchNote: 'অপারেটরকে ম্যানুয়ালি ডিসপ্যাচ অনুমোদন করতে হবে।',
    mergedReportsLabel: 'একত্রিত সহায়ক রিপোর্ট',
    locationLabel: 'অবস্থান',
    locationUnknown: 'অজানা (মানচিত্রে দেখানো হয়নি)',
    peopleLabel: 'মানুষ',
    peopleUnknown: 'অজানা',
    injuriesLabel: 'আঘাত',
    resourcesLabel: 'প্রয়োজনীয় সম্পদ',
    reasonLabel: 'ট্রায়াজ কারণ',
    confidenceLabel: 'আত্মবিশ্বাস',
    piiMaskedBadge: 'PII গোপন করা হয়েছে',
    injectionBlockedBadge: 'ইনজেকশন সুরক্ষা সক্রিয়',
    pipelineModeGemini: 'জেমিনি মাল্টি-এজেন্ট পাইপলাইন',
    pipelineModeFallback: 'ডিটারমিনিস্টিক ফলব্যাক ইঞ্জিন',
    mapVerifiedNote: 'মানচিত্রে শুধুমাত্র যাচাইকৃত অবস্থান দেখানো হচ্ছে।',
    mapWithheldNote: 'টি রিপোর্ট মানচিত্রে দেখানো হয়নি (অবস্থান অজানা বা অযাচাইকৃত)।',
    runTrustEval: 'ট্রাস্ট মূল্যায়ন চালান',
    urgencyLabels: {
      Critical: 'অতি জরুরি',
      High: 'উচ্চ',
      Medium: 'মাঝারি',
      Low: 'নিম্ন',
    },
    statsActive: 'সক্রিয় ঘটনা',
    statsCritical: 'অতি জরুরি',
    statsNeedsReview: 'যাচাই বাকি',
    statsMapPlotted: 'মানচিত্রে যাচাইকৃত',
  },
};
