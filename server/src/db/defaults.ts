// Design and developed by https://www.mydesignnexus.in/
import crypto from "node:crypto";
import type { BusinessType } from "../../../shared/swagata";

export interface DefaultServiceSeed {
  name: string;
  description: string;
  aliases: string[];
  durationMinutes: number;
  bufferMinutes: number;
  priceInr: number;
}

export interface DefaultFaqSeed {
  question: string;
  answerEn: string;
  answerKn: string;
  answerHi: string;
  keywords: string[];
}

export interface DefaultHourSeed {
  weekday: number;
  isClosed: boolean;
  opensAt: string | null;
  closesAt: string | null;
  breakStartsAt: string | null;
  breakEndsAt: string | null;
}

export function getDefaultHours(type: BusinessType): DefaultHourSeed[] {
  if (type === "clinic") {
    return [0, 1, 2, 3, 4, 5, 6].map((w) => ({
      weekday: w,
      isClosed: w === 0,
      opensAt: w === 0 ? null : "09:30",
      closesAt: w === 0 ? null : "19:30",
      breakStartsAt: w === 0 ? null : "13:30",
      breakEndsAt: w === 0 ? null : "14:30",
    }));
  }
  if (type === "salon") {
    return [0, 1, 2, 3, 4, 5, 6].map((w) => ({
      weekday: w,
      isClosed: false,
      opensAt: w === 2 ? "12:00" : "10:00",
      closesAt: "21:00",
      breakStartsAt: null,
      breakEndsAt: null,
    }));
  }
  // gym
  return [0, 1, 2, 3, 4, 5, 6].map((w) => ({
    weekday: w,
    isClosed: false,
    opensAt: w === 0 ? "06:00" : "05:30",
    closesAt: w === 0 ? "12:00" : "22:00",
    breakStartsAt: null,
    breakEndsAt: null,
  }));
}

export function getDefaultServices(type: BusinessType): DefaultServiceSeed[] {
  if (type === "clinic") {
    return [
      {
        name: "Consultation",
        description: "Comprehensive oral check-up and treatment plan.",
        aliases: ["checkup", "check-up", "consult", "dental check", "ತಪಾಸಣೆ", "जांच", "कंसल्टेशन"],
        durationMinutes: 20,
        bufferMinutes: 5,
        priceInr: 300,
      },
      {
        name: "Scaling and polishing",
        description: "Ultrasonic plaque removal and enamel polishing.",
        aliases: ["cleaning", "teeth cleaning", "scaling", "polishing", "ಕ್ಲೀನಿಂಗ್", "ಹಲ್ಲು ಸ್ವಚ್ಛ", "सफाई", "क्लीनिंग"],
        durationMinutes: 40,
        bufferMinutes: 5,
        priceInr: 1200,
      },
      {
        name: "Tooth filling",
        description: "Tooth-coloured composite cavity restoration.",
        aliases: ["filling", "cavity", "ಫಿಲ್ಲಿಂಗ್", "फिलिंग"],
        durationMinutes: 45,
        bufferMinutes: 5,
        priceInr: 1500,
      },
      {
        name: "Root canal sitting",
        description: "Painless rotary endodontic sitting with digital X-ray.",
        aliases: ["root canal", "rct", "ರೂಟ್ ಕೆನಾಲ್", "रूट कैनाल"],
        durationMinutes: 60,
        bufferMinutes: 10,
        priceInr: 4500,
      },
      {
        name: "Braces review",
        description: "Monthly orthodontic wire tightening and aligner review.",
        aliases: ["braces", "orthodontic", "aligner", "ಬ್ರೇಸಸ್", "ब्रेसेस"],
        durationMinutes: 30,
        bufferMinutes: 5,
        priceInr: 800,
      },
      {
        name: "Teeth whitening",
        description: "In-clinic brightening session for stain removal.",
        aliases: ["whitening", "bleaching", "ವೈಟನಿಂಗ್", "व्हाइटनिंग"],
        durationMinutes: 60,
        bufferMinutes: 10,
        priceInr: 6000,
      },
      {
        name: "Kids check-up",
        description: "Gentle paediatric dental examination and fluoride advice.",
        aliases: ["kids", "child", "pediatric", "ಮಕ್ಕಳ ತಪಾಸಣೆ", "बच्चों की जांच"],
        durationMinutes: 20,
        bufferMinutes: 5,
        priceInr: 400,
      },
    ];
  }
  if (type === "salon") {
    return [
      {
        name: "Women's haircut",
        description: "Wash, tailored cut, and blow-dry finish.",
        aliases: ["haircut", "ladies haircut", "cut", "ಹೇರ್ ಕಟ್", "हेयरकट"],
        durationMinutes: 45,
        bufferMinutes: 5,
        priceInr: 700,
      },
      {
        name: "Men's haircut",
        description: "Precision cut, rinse, and styling.",
        aliases: ["mens cut", "gents haircut", "barber", "ಪುರುಷರ ಹೇರ್ ಕಟ್", "मेन्स हेयरकट"],
        durationMinutes: 30,
        bufferMinutes: 5,
        priceInr: 350,
      },
      {
        name: "Beard styling",
        description: "Beard trim, line-up, and hot-towel finish.",
        aliases: ["beard", "shave", "trim", "ಗಡ್ಡ", "दाढ़ी"],
        durationMinutes: 20,
        bufferMinutes: 5,
        priceInr: 250,
      },
      {
        name: "Hair spa",
        description: "Deep conditioning scalp massage and steam therapy.",
        aliases: ["spa", "hair treatment", "ಹೇರ್ ಸ್ಪಾ", "हेयर स्पा"],
        durationMinutes: 60,
        bufferMinutes: 10,
        priceInr: 1500,
      },
      {
        name: "Global colour",
        description: "Ammonia-free root-to-tip colour application.",
        aliases: ["hair color", "colour", "dye", "ಕಲರ್", "हेयर कलर"],
        durationMinutes: 120,
        bufferMinutes: 10,
        priceInr: 4500,
      },
      {
        name: "Classic facial",
        description: "Deep-cleanse glow facial with botanical mask.",
        aliases: ["facial", "cleanup", "ಫೇಶಿಯಲ್", "फेशियल"],
        durationMinutes: 60,
        bufferMinutes: 10,
        priceInr: 1800,
      },
      {
        name: "Bridal trial",
        description: "Pre-wedding hair and makeup look consultation.",
        aliases: ["bridal", "makeup", "wedding", "ವಧು ಮೇಕಪ್", "ब्राइडल"],
        durationMinutes: 90,
        bufferMinutes: 15,
        priceInr: 3500,
      },
    ];
  }
  return [
    {
      name: "Free trial session",
      description: "Guided 60-minute gym floor orientation and workout.",
      aliases: ["trial", "free trial", "demo", "ಟ್ರಯಲ್", "ट्रायल"],
      durationMinutes: 60,
      bufferMinutes: 5,
      priceInr: 0,
    },
    {
      name: "Personal training",
      description: "1-on-1 strength and conditioning coaching session.",
      aliases: ["pt", "trainer", "personal trainer", "ಪರ್ಸನಲ್ ಟ್ರೈನಿಂಗ್", "पर्सनल ट्रेनिंग"],
      durationMinutes: 60,
      bufferMinutes: 5,
      priceInr: 800,
    },
    {
      name: "Body composition check",
      description: "InBody scan with muscle, fat, and metabolic breakdown.",
      aliases: ["inbody", "bca", "body check", "ಬಾಡಿ ಚೆಕ್", "बॉडी चेक"],
      durationMinutes: 20,
      bufferMinutes: 5,
      priceInr: 300,
    },
    {
      name: "Yoga class",
      description: "Small-group mobility, breathwork, and core stability.",
      aliases: ["yoga", "stretching", "mobility", "ಯೋಗ", "योगा"],
      durationMinutes: 60,
      bufferMinutes: 5,
      priceInr: 400,
    },
    {
      name: "Nutrition consult",
      description: "Personalised Indian meal plan and macro guidance.",
      aliases: ["diet", "nutrition", "meal plan", "ಡಯಟ್", "डाइट"],
      durationMinutes: 30,
      bufferMinutes: 5,
      priceInr: 700,
    },
  ];
}

export function getDefaultFaqs(type: BusinessType, orgName: string): DefaultFaqSeed[] {
  const base: DefaultFaqSeed[] = [
    {
      question: "Is parking available?",
      answerEn: `Yes, dedicated two-wheeler and car parking is available right outside ${orgName}.`,
      answerKn: `ಹೌದು, ${orgName} ಮುಂಭಾಗದಲ್ಲಿ ದ್ವಿಚಕ್ರ ಮತ್ತು ಕಾರ್ ಪಾರ್ಕಿಂಗ್ ಸೌಲಭ್ಯವಿದೆ.`,
      answerHi: `हां, ${orgName} के ठीक बाहर टू-व्हीलर और कार पार्किंग उपलब्ध है।`,
      keywords: ["parking", "car", "bike", "park", "ಪಾರ್ಕಿಂಗ್", "पार्किंग"],
    },
    {
      question: "How do I pay?",
      answerEn: "You can pay at the front desk after your visit via UPI, card, or cash.",
      answerKn: "ಭೇಟಿಯ ನಂತರ ಕೌಂಟರ್‌ನಲ್ಲಿ UPI, ಕಾರ್ಡ್ ಅಥವಾ ನಗದು ಮೂಲಕ ಪಾವತಿಸಬಹುದು.",
      answerHi: "आप विज़िट के बाद काउंटर पर UPI, कार्ड या कैश से भुगतान कर सकते हैं।",
      keywords: ["pay", "payment", "upi", "card", "cash", "ಪಾವತಿ", "पेमेंट"],
    },
    {
      question: "What is your cancellation policy?",
      answerEn: "Please let us know at least 2 hours before your slot so we can reschedule without any fee.",
      answerKn: "ದಯವಿಟ್ಟು ನಿಮ್ಮ ಸಮಯಕ್ಕೆ ಕನಿಷ್ಠ 2 ಗಂಟೆ ಮುಂಚೆ ತಿಳಿಸಿ, ಯಾವುದೇ ಶುಲ್ಕವಿಲ್ಲದೆ ಸಮಯ ಬದಲಾಯಿಸಬಹುದು.",
      answerHi: "कृपया अपने समय से कम से कम 2 घंटे पहले बताएं, हम बिना किसी शुल्क के समय बदल देंगे।",
      keywords: ["cancellation", "policy", "refund", "reschedule policy", "ರದ್ದು", "पॉलिसी"],
    },
    {
      question: "Is wheelchair access available?",
      answerEn: "Yes, we have ground-floor ramp access and wide doorways.",
      answerKn: "ಹೌದು, ಗಾಲಿಕುರ್ಚಿ ಪ್ರವೇಶಕ್ಕಾಗಿ ರ‍್ಯಾಂಪ್ ಸೌಲಭ್ಯವಿದೆ.",
      answerHi: "हां, हमारे यहां व्हीलचेयर के लिए रैंप और चौड़े दरवाजे उपलब्ध हैं।",
      keywords: ["wheelchair", "accessible", "ramp", "lift", "ವೀಲ್‌ಚೇರ್", "व्हीलचेयर"],
    },
    {
      question: "Are walk-ins accepted?",
      answerEn: "Walk-ins are welcome based on availability, though booking ahead guarantees zero wait time.",
      answerKn: "ಲಭ್ಯತೆ ಆಧರಿಸಿ ವಾಕ್-ಇನ್ ಸ್ವಾಗತ, ಆದರೆ ಮುಂಚಿತವಾಗಿ ಬುಕ್ ಮಾಡಿದರೆ ಕಾಯುವ ಅಗತ್ಯವಿರುವುದಿಲ್ಲ.",
      answerHi: "उपलब्धता के अनुसार वॉक-इन का स्वागत है, लेकिन पहले बुक करने से इंतजार नहीं करना पड़ता।",
      keywords: ["walk-in", "walkin", "without appointment", "ವಾಕ್-ಇನ್", "वॉक-इन"],
    },
    {
      question: "How do I reach the landmark?",
      answerEn: "Look for our signboard right next to the main junction — I can share the Google Maps link anytime.",
      answerKn: "ಮುಖ್ಯ ಜಂಕ್ಷನ್ ಪಕ್ಕದಲ್ಲೇ ನಮ್ಮ ಬೋರ್ಡ್ ಕಾಣಿಸುತ್ತದೆ — ಬೇಕಾದರೆ Google Maps ಲಿಂಕ್ ಕಳುಹಿಸುತ್ತೇನೆ.",
      answerHi: "मुख्य जंक्शन के ठीक बगल में हमारा बोर्ड है — चाहें तो मैं Google Maps लिंक भेज सकता हूं।",
      keywords: ["landmark", "directions", "find", "route", "ದಾರಿ", "रास्ता"],
    },
    {
      question: "Are you open on Sundays?",
      answerEn: type === "clinic"
        ? "We are closed on Sundays, and open Monday to Saturday from 9:30 am to 7:30 pm."
        : "Yes, we are open on Sundays! Ask for timings to see exact hours.",
      answerKn: type === "clinic"
        ? "ಭಾನುವಾರ ರಜೆ ಇರುತ್ತದೆ. ಸೋಮವಾರದಿಂದ ಶನಿವಾರದವರೆಗೆ ಬೆಳಿಗ್ಗೆ 9:30 ರಿಂದ ಸಂಜೆ 7:30 ರವರೆಗೆ ತೆರೆದಿರುತ್ತದೆ."
        : "ಹೌದು, ಭಾನುವಾರವೂ ತೆರೆದಿರುತ್ತದೆ.",
      answerHi: type === "clinic"
        ? "रविवार को बंद रहता है। सोमवार से शनिवार सुबह 9:30 से शाम 7:30 बजे तक खुला रहता है।"
        : "हां, रविवार को भी खुला रहता है।",
      keywords: ["sunday", "weekend", "holiday", "ಭಾನುವಾರ", "रविवार"],
    },
    {
      question: "What should I bring for my first visit?",
      answerEn: type === "clinic"
        ? "Please bring any previous X-rays, prescriptions, or a list of current medications."
        : type === "gym"
        ? "Bring clean indoor sports shoes, a water bottle, and a small towel."
        : "Just come as you are! For bridal trials, feel free to bring reference photos.",
      answerKn: type === "clinic"
        ? "ಹಿಂದಿನ ಎಕ್ಸ್-ರೇ ಅಥವಾ ಔಷಧಿ ಪಟ್ಟಿ ಇದ್ದರೆ ತೆಗೆದುಕೊಂಡು ಬನ್ನಿ."
        : type === "gym"
        ? "ಸ್ಪೋರ್ಟ್ಸ್ ಶೂ, ನೀರಿನ ಬಾಟಲ್ ಮತ್ತು ಸಣ್ಣ ಟವೆಲ್ ತೆಗೆದುಕೊಂಡು ಬನ್ನಿ."
        : "ಏನೂ ತರುವ ಅಗತ್ಯವಿಲ್ಲ. ಬ್ರೈಡಲ್ ಟ್ರಯಲ್‌ಗೆ ರೆಫರೆನ್ಸ್ ಫೋಟೋ ತರಬಹುದು.",
      answerHi: type === "clinic"
        ? "कृपया पुराने एक्स-रे, प्रिस्क्रिप्शन या वर्तमान दवाओं की सूची साथ लाएं।"
        : type === "gym"
        ? "कृपया साफ स्पोर्ट्स शूज, पानी की बोतल और छोटा तौलिया साथ लाएं।"
        : "कुछ खास लाने की जरूरत नहीं है। ब्राइडल ट्रायल के लिए रेफरेंस फोटो ला सकते हैं।",
      keywords: ["bring", "first visit", "prepare", "documents", "ಏನು ತರಬೇಕು", "क्या लाना"],
    },
    {
      question: type === "clinic" ? "Do you accept dental insurance?" : type === "salon" ? "Which products do you use?" : "Do you have shower and locker facilities?",
      answerEn: type === "clinic"
        ? "We provide itemised GST invoices and clinical summaries for easy reimbursement with all major insurers."
        : type === "salon"
        ? "We use sulphate-free salon-grade hair care and dermatologist-tested botanical skincare."
        : "Yes, clean lockers, filtered drinking water, and changing rooms are included.",
      answerKn: type === "clinic"
        ? "ಎಲ್ಲಾ ಪ್ರಮುಖ ವಿಮಾ ಕಂಪನಿಗಳ ರೀಇಂಬರ್ಸ್‌ಮೆಂಟ್‌ಗಾಗಿ ವಿವರವಾದ ಬಿಲ್ ನೀಡುತ್ತೇವೆ."
        : type === "salon"
        ? "ನಾವು ಸಲ್ಫೇಟ್-ರಹಿತ ಉತ್ತಮ ಗುಣಮಟ್ಟದ ಉತ್ಪನ್ನಗಳನ್ನು ಬಳಸುತ್ತೇವೆ."
        : "ಹೌದು, ಲಾಕರ್, ಕುಡಿಯುವ ನೀರು ಮತ್ತು ಚೇಂಜಿಂಗ್ ರೂಮ್ ಸೌಲಭ್ಯವಿದೆ.",
      answerHi: type === "clinic"
        ? "हम सभी प्रमुख बीमा कंपनियों के रिइम्बर्समेंट के लिए विस्तृत बिल देते हैं।"
        : type === "salon"
        ? "हम सल्फेट-फ्री और डर्मेटोलॉजिस्ट-टेस्टेड उत्पादों का उपयोग करते हैं।"
        : "हां, लॉकर, फिल्टर्ड पानी और चेंजिंग रूम उपलब्ध हैं।",
      keywords: type === "clinic"
        ? ["insurance", "mediclaim", "cashless", "ವಿಮೆ", "इंश्योरेंस"]
        : type === "salon"
        ? ["products", "brand", "organic", "ammonia", "ಉತ್ಪನ್ನ", "प्रोडक्ट"]
        : ["locker", "shower", "changing", "water", "ಲಾಕರ್", "लॉकर"],
    },
    {
      question: "Can I book for a family member or friend?",
      answerEn: "Yes, simply share their name and mobile number when confirming the slot.",
      answerKn: "ಹೌದು, ಬುಕಿಂಗ್ ದೃಢೀಕರಿಸುವಾಗ ಅವರ ಹೆಸರು ಮತ್ತು ಫೋನ್ ಸಂಖ್ಯೆ ತಿಳಿಸಿ.",
      answerHi: "हां, बुकिंग कन्फर्म करते समय बस उनका नाम और मोबाइल नंबर बताएं।",
      keywords: ["family", "friend", "someone else", "child", "ಕುಟುಂಬ", "परिवार"],
    },
  ];
  return base;
}

export function getDefaultReminderRules(orgId: string) {
  return [
    {
      id: crypto.randomUUID(),
      orgId,
      name: "Booking confirmation",
      trigger: "before_appointment" as const,
      offsetMinutes: 0,
      channel: "whatsapp" as const,
      templateEn:
        "Hi {customer_first_name}, your {service} with {staff} at {business_name} is booked for {date} at {time}. Need changes? {chat_link}",
      templateKn:
        "ನಮಸ್ಕಾರ {customer_first_name}, {business_name} ನಲ್ಲಿ {staff} ಅವರೊಂದಿಗೆ ನಿಮ್ಮ {service} {date} ರಂದು {time} ಕ್ಕೆ ಬುಕ್ ಆಗಿದೆ. ಬದಲಾವಣೆಗೆ: {chat_link}",
      templateHi:
        "नमस्ते {customer_first_name}, {business_name} में {staff} के साथ आपकी {service} {date} को {time} पर बुक हो गई है। बदलाव के लिए: {chat_link}",
      isActive: true,
    },
    {
      id: crypto.randomUUID(),
      orgId,
      name: "24-hour reminder",
      trigger: "before_appointment" as const,
      offsetMinutes: 1440,
      channel: "whatsapp" as const,
      templateEn:
        "Hi {customer_first_name}, a reminder of your {service} with {staff} at {business_name} tomorrow at {time}. Reply 1 to confirm or 2 to reschedule.",
      templateKn:
        "ನಮಸ್ಕಾರ {customer_first_name}, ನಾಳೆ {time} ಕ್ಕೆ {business_name} ನಲ್ಲಿ {staff} ಅವರೊಂದಿಗೆ ನಿಮ್ಮ {service} ಇದೆ. ದೃಢೀಕರಿಸಲು 1 ಅಥವಾ ಬದಲಾಯಿಸಲು 2 ಕಳುಹಿಸಿ.",
      templateHi:
        "नमस्ते {customer_first_name}, कल {time} पर {business_name} में {staff} के साथ आपकी {service} का रिमाइंडर है। कन्फर्म के लिए 1 या बदलने के लिए 2 भेजें।",
      isActive: true,
    },
    {
      id: crypto.randomUUID(),
      orgId,
      name: "2-hour reminder",
      trigger: "before_appointment" as const,
      offsetMinutes: 120,
      channel: "sms" as const,
      templateEn:
        "Reminder: {service} with {staff} at {business_name} today at {time}. See you soon!",
      templateKn:
        "ಜ್ಞಾಪನೆ: ಇಂದು {time} ಕ್ಕೆ {business_name} ನಲ್ಲಿ {staff} ಅವರೊಂದಿಗೆ {service}. ಶೀಘ್ರದಲ್ಲೇ ಭೇಟಿಯಾಗೋಣ!",
      templateHi:
        "रिमाइंडर: आज {time} पर {business_name} में {staff} के साथ {service} है। जल्द मिलते हैं!",
      isActive: true,
    },
    {
      id: crypto.randomUUID(),
      orgId,
      name: "Post-visit thank you",
      trigger: "after_completed" as const,
      offsetMinutes: 180,
      channel: "whatsapp" as const,
      templateEn:
        "Thank you for visiting {business_name}, {customer_first_name}! Hope your {service} went smoothly. Message us anytime at {chat_link}.",
      templateKn:
        "{business_name} ಗೆ ಭೇಟಿ ನೀಡಿದ್ದಕ್ಕಾಗಿ ಧನ್ಯವಾದಗಳು {customer_first_name}! ನಿಮ್ಮ {service} ಚೆನ್ನಾಗಿ ಆಯಿತು ಎಂದು ಭಾವಿಸುತ್ತೇವೆ.",
      templateHi:
        "{business_name} आने के लिए धन्यवाद {customer_first_name}! उम्मीद है आपकी {service} अच्छी रही। कभी भी संदेश भेजें: {chat_link}",
      isActive: true,
    },
    {
      id: crypto.randomUUID(),
      orgId,
      name: "No-show follow-up",
      trigger: "after_no_show" as const,
      offsetMinutes: 60,
      channel: "whatsapp" as const,
      templateEn:
        "Hi {customer_first_name}, we missed you at {business_name} for your {service}. Would you like to pick a fresh slot? {chat_link}",
      templateKn:
        "ನಮಸ್ಕಾರ {customer_first_name}, ಇಂದು {business_name} ನಲ್ಲಿ ನಿಮ್ಮ {service} ಗೆ ಭೇಟಿಯಾಗಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಹೊಸ ಸಮಯ ಬುಕ್ ಮಾಡಬೇಕೇ? {chat_link}",
      templateHi:
        "नमस्ते {customer_first_name}, आज {business_name} में आपकी {service} छूट गई। क्या नया समय बुक करना चाहेंगे? {chat_link}",
      isActive: true,
    },
  ];
}

export function getDefaultReceptionistSettings(
  orgId: string,
  orgName: string,
  type: BusinessType
) {
  const assistantName =
    type === "clinic"
      ? `Asha from ${orgName}`
      : type === "salon"
      ? `Meera from ${orgName}`
      : `Kavya from ${orgName}`;
  return {
    id: crypto.randomUUID(),
    orgId,
    displayName: assistantName,
    greetingEn: `Namaste! I'm ${assistantName}. I can book, reschedule, or answer questions about timings and prices.`,
    greetingKn: `ನಮಸ್ಕಾರ! ನಾನು ${assistantName}. ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಮಾಡಲು, ಸಮಯ ಬದಲಾಯಿಸಲು ಅಥವಾ ದರಗಳ ಮಾಹಿತಿಗೆ ಸಹಾಯ ಮಾಡುತ್ತೇನೆ.`,
    greetingHi: `नमस्ते! मैं ${assistantName} हूं। मैं अपॉइंटमेंट बुक करने, समय बदलने या दाम और टाइमिंग बताने में मदद कर सकती हूं।`,
    tone: "warm" as const,
    languagesEnabled: ["en", "kn", "hi"],
    canBook: true,
    canReschedule: true,
    canCancel: true,
    minLeadMinutes: 60,
    maxDaysAhead: 30,
    handoffKeywords: ["complaint", "refund", "manager", "human", "person", "agent", "speak to someone"],
    afterHoursMessage: `We're currently closed, but I can still book your next slot right now and our front desk will see it first thing when we open.`,
    emergencyMessage:
      type === "clinic"
        ? "If this is a medical emergency (severe bleeding, swelling, accident, or trouble breathing), please call 112 or 108 for an ambulance immediately. I have also alerted our clinical team."
        : "I've flagged your message as urgent for our team. Please call us directly if you need immediate assistance.",
  };
}
