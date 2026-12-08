// Design and developed by https://www.mydesignnexus.in/
import type { LanguageCode } from "../../../shared/swagata";

export interface ReceptionistStrings {
  quickRepliesDefault: string[];
  askService: string;
  askDate: (serviceName: string) => string;
  slotsAvailable: (serviceName: string, list: string) => string;
  slotsFallback: (serviceName: string, list: string) => string;
  noSlots: string;
  askName: string;
  invalidName: string;
  askPhone: (name: string) => string;
  invalidPhone: string;
  confirmBooking: (service: string, staff: string, when: string, price: string) => string;
  confirmButtons: [string, string];
  bookedSuccess: (service: string, staff: string, when: string) => string;
  rescheduledSuccess: (service: string, when: string) => string;
  cancelledSuccess: (service: string) => string;
  askPhoneToFind: string;
  noUpcomingFound: string;
  confirmCancel: (service: string, when: string) => string;
  handoffReply: (orgName: string, phone: string) => string;
  complaintReply: (orgName: string) => string;
  emergencyClinicReply: string;
  thanksReply: (orgName: string) => string;
  unknownFirst: string;
  unknownHandoff: (orgName: string, phone: string) => string;
  locationReply: (orgName: string, address: string, mapsUrl: string) => string;
}

const en: ReceptionistStrings = {
  quickRepliesDefault: ["Book appointment", "Prices", "Timings", "Talk to staff"],
  askService: "Sure! Which service would you like to book?",
  askDate: (s) => `Great, ${s}. Which day and time works best for you? (For example, tomorrow evening or Friday morning)`,
  slotsAvailable: (s, list) => `Here are the best available slots for ${s}:\n${list}\nWhich time would you like?`,
  slotsFallback: (s, list) => `Your preferred time is full for ${s}. The nearest available slots are:\n${list}\nWould any of these work?`,
  noSlots: "I couldn't find an open slot in that window. Would you like to try another day or speak with our front desk?",
  askName: "May I have your full name for the booking?",
  invalidName: "Please share your name (at least 2 letters) so I can reserve the slot.",
  askPhone: (name) => `Thanks, ${name}. What is your 10-digit mobile number for the confirmation?`,
  invalidPhone: "Please enter a valid 10-digit Indian mobile number (for example 9876543210).",
  confirmBooking: (service, staff, when, price) =>
    `Booking ${service} with ${staff} on ${when} (${price}). Shall I confirm?`,
  confirmButtons: ["Confirm", "Change time"],
  bookedSuccess: (service, staff, when) =>
    `Confirmed! Your ${service} with ${staff} is booked for ${when}. We've sent your confirmation and reminders.`,
  rescheduledSuccess: (service, when) =>
    `Done! Your ${service} has been moved to ${when}. Reminders have been updated.`,
  cancelledSuccess: (service) =>
    `Your ${service} has been cancelled. Message anytime when you'd like to rebook.`,
  askPhoneToFind: "Could you share the mobile number used for your booking so I can look it up?",
  noUpcomingFound: "I couldn't find an upcoming appointment for that number. Would you like to book a new one?",
  confirmCancel: (service, when) => `I found your ${service} on ${when}. Would you like me to cancel it?`,
  handoffReply: (org, phone) =>
    `I've notified a team member at ${org} and they will reply shortly. For anything urgent, call ${phone}.`,
  complaintReply: (org) =>
    `I'm very sorry about your experience. I've escalated this straight to the manager at ${org} with high priority.`,
  emergencyClinicReply:
    "If this is a medical emergency (severe bleeding, accident, or difficulty breathing), please call 112 or 108 for an ambulance right now. I have also alerted our clinic team urgently.",
  thanksReply: (org) => `You're welcome! We look forward to seeing you at ${org}.`,
  unknownFirst: "I didn't quite catch that. Would you like to book an appointment, check prices, or see our timings?",
  unknownHandoff: (org, phone) =>
    `Let me connect you with our team at ${org} so they can help directly. You can also call ${phone}.`,
  locationReply: (org, address, mapsUrl) =>
    `${org} is located at ${address}.${mapsUrl ? ` Directions: ${mapsUrl}` : ""}`,
};

const kn: ReceptionistStrings = {
  quickRepliesDefault: ["ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಮಾಡಿ", "ದರಗಳು", "ಸಮಯ", "ಸಿಬ್ಬಂದಿಯೊಂದಿಗೆ ಮಾತನಾಡಿ"],
  askService: "ಖಂಡಿತ! ನಿಮಗೆ ಯಾವ ಸೇವೆ ಬೇಕು?",
  askDate: (s) => `ಸರಿ, ${s}. ನಿಮಗೆ ಯಾವ ದಿನ ಮತ್ತು ಸಮಯ ಅನುಕೂಲ? (ಉದಾಹರಣೆ: ನಾಳೆ ಸಂಜೆ)`,
  slotsAvailable: (s, list) => `${s} ಗಾಗಿ ಲಭ್ಯವಿರುವ ಸಮಯಗಳು:\n${list}\nನಿಮಗೆ ಯಾವ ಸಮಯ ಬೇಕು?`,
  slotsFallback: (s, list) => `ನೀವು ಕೇಳಿದ ಸಮಯ ಭರ್ತಿಯಾಗಿದೆ. ${s} ಗಾಗಿ ಹತ್ತಿರದ ಲಭ್ಯ ಸಮಯಗಳು:\n${list}\nಇವುಗಳಲ್ಲಿ ಯಾವುದಾದರೂ ಸರಿಹೋಗುತ್ತದೆಯೇ?`,
  noSlots: "ಆ ಸಮಯದಲ್ಲಿ ಯಾವುದೇ ಸ್ಲಾಟ್ ಖಾಲಿ ಇಲ್ಲ. ಬೇರೆ ದಿನ ಪ್ರಯತ್ನಿಸೋಣವೇ?",
  askName: "ಬುಕಿಂಗ್‌ಗಾಗಿ ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರು ತಿಳಿಸಿ.",
  invalidName: "ದಯವಿಟ್ಟು ನಿಮ್ಮ ಹೆಸರನ್ನು ಸರಿಯಾಗಿ ನಮೂದಿಸಿ.",
  askPhone: (name) => `ಧನ್ಯವಾದಗಳು ${name}. ದೃಢೀಕರಣಕ್ಕಾಗಿ ನಿಮ್ಮ 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ತಿಳಿಸಿ.`,
  invalidPhone: "ದಯವಿಟ್ಟು ಸರಿಯಾದ 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ.",
  confirmBooking: (service, staff, when, price) =>
    `${staff} ಅವರೊಂದಿಗೆ ${when} ರಂದು ${service} (${price}) ಬುಕ್ ಮಾಡುತ್ತಿದ್ದೇನೆ. ದೃಢೀಕರಿಸಲೇ?`,
  confirmButtons: ["ದೃಢೀಕರಿಸಿ", "ಸಮಯ ಬದಲಾಯಿಸಿ"],
  bookedSuccess: (service, staff, when) =>
    `ದೃಢೀಕರಿಸಲಾಗಿದೆ! ${when} ರಂದು ${staff} ಅವರೊಂದಿಗೆ ನಿಮ್ಮ ${service} ಬುಕ್ ಆಗಿದೆ.`,
  rescheduledSuccess: (service, when) =>
    `ನಿಮ್ಮ ${service} ಅನ್ನು ${when} ಗೆ ಬದಲಾಯಿಸಲಾಗಿದೆ.`,
  cancelledSuccess: (service) =>
    `ನಿಮ್ಮ ${service} ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ.`,
  askPhoneToFind: "ನಿಮ್ಮ ಬುಕಿಂಗ್ ಹುಡುಕಲು ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ತಿಳಿಸಿ.",
  noUpcomingFound: "ಆ ಸಂಖ್ಯೆಯಲ್ಲಿ ಯಾವುದೇ ಮುಂದಿನ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಕಂಡುಬಂದಿಲ್ಲ. ಹೊಸದು ಬುಕ್ ಮಾಡಬೇಕೇ?",
  confirmCancel: (service, when) => `${when} ರಂದು ನಿಮ್ಮ ${service} ಇದೆ. ಇದನ್ನು ರದ್ದು ಮಾಡಲೇ?`,
  handoffReply: (org, phone) =>
    `${org} ನ ನಮ್ಮ ಸಿಬ್ಬಂದಿಗೆ ತಿಳಿಸಿದ್ದೇನೆ, ಶೀಘ್ರದಲ್ಲೇ ಉತ್ತರಿಸುತ್ತಾರೆ. ತುರ್ತು ಇದ್ದರೆ ${phone} ಗೆ ಕರೆ ಮಾಡಿ.`,
  complaintReply: (org) =>
    `ನಿಮ್ಮ ಅನಾನುಕೂಲತೆಗಾಗಿ ಕ್ಷಮೆಯಾಚಿಸುತ್ತೇವೆ. ${org} ನ ವ್ಯವಸ್ಥಾಪಕರಿಗೆ ತಕ್ಷಣವೇ ತಿಳಿಸಿದ್ದೇನೆ.`,
  emergencyClinicReply:
    "ಇದು ತುರ್ತು ವೈದ್ಯಕೀಯ ಪರಿಸ್ಥಿತಿಯಾಗಿದ್ದರೆ ದಯವಿಟ್ಟು ತಕ್ಷಣ 112 ಅಥವಾ 108 (ಆಂಬ್ಯುಲೆನ್ಸ್) ಗೆ ಕರೆ ಮಾಡಿ. ನಮ್ಮ ಕ್ಲಿನಿಕ್ ತಂಡಕ್ಕೂ ತಕ್ಷಣವೇ ತಿಳಿಸಿದ್ದೇನೆ.",
  thanksReply: (org) => `ಧನ್ಯವಾದಗಳು! ${org} ನಲ್ಲಿ ನಿಮ್ಮನ್ನು ಸ್ವಾಗತಿಸಲು ಸಂತೋಷವಾಗುತ್ತದೆ.`,
  unknownFirst: "ಕ್ಷಮಿಸಿ, ಅರ್ಥವಾಗಲಿಲ್ಲ. ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಮಾಡಬೇಕೇ, ದರಗಳು ಅಥವಾ ಸಮಯ ತಿಳಿಯಬೇಕೇ?",
  unknownHandoff: (org, phone) =>
    `ನಿಮಗೆ ಸಹಾಯ ಮಾಡಲು ${org} ನ ಸಿಬ್ಬಂದಿಗೆ ಸಂಪರ್ಕಿಸುತ್ತಿದ್ದೇನೆ. ಕರೆ: ${phone}.`,
  locationReply: (org, address, mapsUrl) =>
    `${org} ವಿಳಾಸ: ${address}.${mapsUrl ? ` ನಕ್ಷೆ: ${mapsUrl}` : ""}`,
};

const hi: ReceptionistStrings = {
  quickRepliesDefault: ["अपॉइंटमेंट बुक करें", "दाम पूछें", "टाइमिंग", "स्टाफ से बात करें"],
  askService: "ज़रूर! आप कौन सी सर्विस बुक करना चाहेंगे?",
  askDate: (s) => `बढ़िया, ${s}। कौन सा दिन और समय ठीक रहेगा? (जैसे कल शाम)`,
  slotsAvailable: (s, list) => `${s} के लिए उपलब्ध स्लॉट:\n${list}\nकौन सा समय चुनना चाहेंगे?`,
  slotsFallback: (s, list) => `आपका चुना समय फुल है। ${s} के लिए सबसे नज़दीकी स्लॉट:\n${list}\nक्या इनमें से कोई ठीक रहेगा?`,
  noSlots: "उस समय कोई स्लॉट खाली नहीं है। क्या किसी और दिन का समय देखें?",
  askName: "बुकिंग के लिए कृपया अपना पूरा नाम बताएं।",
  invalidName: "कृपया कम से कम 2 अक्षरों का सही नाम लिखें।",
  askPhone: (name) => `धन्यवाद ${name}। कन्फर्मेशन के लिए आपका 10 अंकों का मोबाइल नंबर क्या है?`,
  invalidPhone: "कृपया 10 अंकों का सही भारतीय मोबाइल नंबर लिखें।",
  confirmBooking: (service, staff, when, price) =>
    `${when} को ${staff} के साथ ${service} (${price}) बुक कर रही हूं। क्या कन्फर्म करूं?`,
  confirmButtons: ["कन्फर्म करें", "समय बदलें"],
  bookedSuccess: (service, staff, when) =>
    `कन्फर्म हो गया! ${when} को ${staff} के साथ आपकी ${service} बुक हो गई है।`,
  rescheduledSuccess: (service, when) =>
    `आपकी ${service} का समय बदलकर ${when} कर दिया गया है।`,
  cancelledSuccess: (service) =>
    `आपकी ${service} कैंसिल कर दी गई है। दोबारा बुक करने के लिए कभी भी संदेश भेजें।`,
  askPhoneToFind: "अपनी बुकिंग देखने के लिए कृपया अपना मोबाइल नंबर बताएं।",
  noUpcomingFound: "इस नंबर पर कोई आने वाली बुकिंग नहीं मिली। क्या नई बुकिंग करना चाहेंगे?",
  confirmCancel: (service, when) => `${when} को आपकी ${service} है। क्या इसे कैंसिल कर दूं?`,
  handoffReply: (org, phone) =>
    `मैंने ${org} की टीम को सूचित कर दिया है, वे जल्द जवाब देंगे। तुरंत बात करने के लिए ${phone} पर कॉल करें।`,
  complaintReply: (org) =>
    `असुविधा के लिए हमें खेद है। मैंने इसे तुरंत ${org} के मैनेजर को भेज दिया है।`,
  emergencyClinicReply:
    "यदि यह मेडिकल इमरजेंसी है तो कृपया तुरंत 112 या एम्बुलेंस के लिए 108 पर कॉल करें। मैंने क्लिनिक टीम को भी अलर्ट कर दिया है।",
  thanksReply: (org) => `धन्यवाद! ${org} में आपसे मिलने का इंतज़ार रहेगा।`,
  unknownFirst: "माफ़ कीजिए, समझ नहीं आया। क्या आप अपॉइंटमेंट बुक करना, दाम पूछना या टाइमिंग जानना चाहते हैं?",
  unknownHandoff: (org, phone) =>
    `मैं आपको ${org} की टीम से जोड़ रही हूं। आप ${phone} पर कॉल भी कर सकते हैं।`,
  locationReply: (org, address, mapsUrl) =>
    `${org} का पता: ${address}।${mapsUrl ? ` मैप: ${mapsUrl}` : ""}`,
};

export const RECEPTIONIST_I18N: Record<LanguageCode, ReceptionistStrings> = {
  en,
  kn,
  hi,
};
