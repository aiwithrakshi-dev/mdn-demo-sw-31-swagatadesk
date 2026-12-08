// Design and developed by https://www.mydesignnexus.in/
import { describe, expect, it } from "vitest";
import { findSlots } from "../receptionist/slotFinder";
import { detectLanguage, RuleBrain } from "../receptionist/brain";
import { formatInr, hasPermission, normalizeIndianPhone } from "../../../shared/swagata";

describe("Swagata Desk — Unit Tests", () => {
  describe("SlotFinder availability engine", () => {
    it("generates 15-minute slots within open hours and avoids overlapping bookings", () => {
      const from = new Date("2027-01-15T00:00:00.000Z"); // Friday
      const to = new Date("2027-01-15T23:59:59.000Z");
      const existingStart = new Date("2027-01-15T04:30:00.000Z"); // 10:00 IST
      const existingEnd = new Date("2027-01-15T05:00:00.000Z"); // 10:30 IST

      const slots = findSlots({
        timezone: "Asia/Kolkata",
        now: new Date("2027-01-14T00:00:00.000Z"),
        serviceId: "svc-1",
        durationMinutes: 30,
        bufferMinutes: 0,
        from,
        to,
        minLeadMinutes: 0,
        maxDaysAhead: 30,
        businessHours: [{ weekday: 5, isClosed: false, opensAt: "09:00", closesAt: "12:00" }],
        holidays: [],
        staffList: [
          {
            id: "st-1",
            fullName: "Dr. Meera Nair",
            isActive: true,
            serviceIds: ["svc-1"],
            hours: [{ weekday: 5, startsAt: "09:00", endsAt: "12:00" }],
            timeOff: [],
          },
        ],
        existingAppointments: [
          {
            id: "a-1",
            staffId: "st-1",
            startsAt: existingStart,
            endsAt: existingEnd,
            status: "confirmed",
          },
        ],
      });

      expect(slots.length).toBeGreaterThan(0);
      const hasOverlapping = slots.some((s) => s.startsAt.getTime() === existingStart.getTime());
      expect(hasOverlapping).toBe(false);
    });

    it("returns empty slots on configured org holidays", () => {
      const slots = findSlots({
        timezone: "Asia/Kolkata",
        now: new Date("2027-01-25T00:00:00.000Z"),
        serviceId: "svc-1",
        durationMinutes: 30,
        bufferMinutes: 0,
        from: new Date("2027-01-26T00:00:00.000Z"),
        to: new Date("2027-01-26T23:59:59.000Z"),
        minLeadMinutes: 0,
        maxDaysAhead: 30,
        businessHours: [{ weekday: 2, isClosed: false, opensAt: "09:00", closesAt: "18:00" }],
        holidays: [{ date: "2027-01-26", label: "Republic Day", isClosed: true }],
        staffList: [
          {
            id: "st-1",
            fullName: "Dr. Meera Nair",
            isActive: true,
            serviceIds: ["svc-1"],
            hours: [{ weekday: 2, startsAt: "09:00", endsAt: "18:00" }],
            timeOff: [],
          },
        ],
        existingAppointments: [],
      });
      expect(slots).toEqual([]);
    });
  });

  describe("Multilingual AI Receptionist Brain", () => {
    it("detects English, Kannada, and Hindi accurately", () => {
      expect(detectLanguage("Hi, I want to book a dental checkup tomorrow")).toBe("en");
      expect(detectLanguage("ನಮಸ್ಕಾರ, ನಾಳೆ ಬೆಳಗ್ಗೆ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬೇಕು")).toBe("kn");
      expect(detectLanguage("नमस्ते, मुझे कल सुबह अपॉइंटमेंट चाहिए")).toBe("hi");
    });

    it("handles urgent handoff, hours, and multilingual booking intents", async () => {
      const brain = new RuleBrain();
      const baseContext = {
        org: {
          id: "org-1",
          name: "Kaveri Dental Studio",
          type: "clinic" as const,
          timezone: "Asia/Kolkata",
          phone: "+91 80 4123 4567",
          address: "Indiranagar, Bengaluru",
          mapsUrl: "https://maps.google.com",
        },
        settings: {
          displayName: "Swagata AI",
          greetingEn: "Welcome to Kaveri Dental Studio!",
          greetingKn: "ಕಾವೇರಿ ಡೆಂಟಲ್ ಸ್ಟುಡಿಯೋಗೆ ಸ್ವಾಗತ!",
          greetingHi: "कावेरी डेंटल स्टूडियो में आपका स्वागत है!",
          canBook: true,
          canReschedule: true,
          canCancel: true,
          handoffKeywords: ["emergency", "bleeding", "pain"],
          minLeadMinutes: 30,
          maxDaysAhead: 30,
          afterHoursMessage: "We are currently closed, but I can still book your slot.",
          emergencyMessage: "Please call our emergency line immediately.",
        },
        services: [
          {
            id: "svc-1",
            name: "Teeth Cleaning",
            aliases: ["cleaning", "scaling"],
            durationMinutes: 30,
            bufferMinutes: 0,
            priceInr: 1200,
            isBookableOnline: true,
          },
        ],
        faqs: [],
        businessHours: [{ weekday: 1, isClosed: false, opensAt: "09:00", closesAt: "20:00" }],
        holidays: [],
        staffList: [
          {
            id: "st-1",
            fullName: "Dr. Meera Nair",
            isActive: true,
            serviceIds: ["svc-1"],
            hours: [{ weekday: 1, startsAt: "09:00", endsAt: "20:00" }],
            timeOff: [],
          },
        ],
        existingAppointments: [],
        now: new Date(),
        knownCustomer: null,
        upcomingCustomerAppointment: null,
        aiState: { step: "idle" as const },
        currentLanguage: "en" as const,
      };

      const urgent = await brain.respond({
        ...baseContext,
        messageBody: "I have severe bleeding and emergency tooth pain!",
      });
      expect(urgent.intent).toBe("emergency");
      expect(urgent.handoff?.priority).toBe("high");

      const hours = await brain.respond({
        ...baseContext,
        messageBody: "What are your opening hours?",
      });
      expect(hours.intent).toBe("hours");
      expect(hours.reply).toContain("09:00");

      const knBook = await brain.respond({
        ...baseContext,
        messageBody: "ನಾಳೆ ಬೆಳಗ್ಗೆ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬೇಕು",
      });
      expect(knBook.language).toBe("kn");
    });
  });

  describe("RBAC & Formatters", () => {
    it("enforces owner, manager, front_desk, practitioner, and platform admin permissions", () => {
      expect(hasPermission("owner", false, "demo_reset")).toBe(true);
      expect(hasPermission("front_desk", false, "demo_reset")).toBe(false);
      expect(hasPermission("front_desk", false, "appointments_write")).toBe(true);
      expect(hasPermission("practitioner", false, "appointments_write")).toBe(false);
      expect(hasPermission("owner", false, "admin_console")).toBe(false);
      expect(hasPermission("owner", true, "admin_console")).toBe(true);
    });

    it("formats INR and normalizes Indian phone numbers cleanly", () => {
      expect(formatInr(1200)).toContain("1,200");
      expect(normalizeIndianPhone("98450 11223")).toBe("+919845011223");
    });
  });
});

describe("Swagata Desk — Live API Integration Tests", () => {
  const BASE = "http://127.0.0.1:3000";

  async function loginAs(email: string) {
    const res = await fetch(`${BASE}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Requested-With": "SwagataDesk" },
      body: JSON.stringify({ email, password: "Demo@12345", rememberMe: true }),
    });
    expect(res.status).toBe(200);
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("sd_session=");
    return cookie.split(";")[0];
  }

  it("GET /api/health/ready reports database connectivity ok", async () => {
    const res = await fetch(`${BASE}/api/health/ready`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe("ready");
    expect(data.database).toBe("ok");
  });

  it(
    "enforces authentication, CSRF header, and platform admin guard",
    async () => {
      const unauth = await fetch(`${BASE}/api/v1/appointments`);
      expect(unauth.status).toBe(401);

      const cookie = await loginAs("owner@kaveri.demo");

      const csrfBlocked = await fetch(`${BASE}/api/v1/customers`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ fullName: "Test", phone: "+919845000001" }),
      });
      expect(csrfBlocked.status).toBe(403);

      const adminBlocked = await fetch(`${BASE}/api/v1/admin/overview`, {
        headers: { Cookie: cookie },
      });
      expect(adminBlocked.status).toBe(403);
    },
    15_000
  );

  it(
    "prevents double-booking the same staff slot (409 Conflict)",
    async () => {
      const cookie = await loginAs("owner@kaveri.demo");
      const svcRes = await fetch(`${BASE}/api/v1/services`, { headers: { Cookie: cookie } });
      const { data: services } = await svcRes.json();
      const serviceId = services[0].id;

      const future = new Date(Date.now() + 10 * 86400_000);
      if (future.getDay() === 0) future.setDate(future.getDate() + 1);
      const dateStr = future.toISOString().slice(0, 10);

      const availRes = await fetch(
        `${BASE}/api/v1/availability?serviceId=${serviceId}&date=${dateStr}`,
        { headers: { Cookie: cookie } }
      );
      expect(availRes.status).toBe(200);
      const { data: slots } = await availRes.json();
      expect(slots.length).toBeGreaterThan(0);

      const custRes = await fetch(`${BASE}/api/v1/customers`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "SwagataDesk",
          Cookie: cookie,
        },
        body: JSON.stringify({
          fullName: "Integration Test Patient",
          phone: `+9198450${Math.floor(10000 + Math.random() * 89999)}`,
          preferredLanguage: "en",
        }),
      });
      expect([200, 201]).toContain(custRes.status);
      const cust = await custRes.json();

      const slot = slots[0];
      const payload = {
        customerId: cust.id,
        serviceId,
        staffId: slot.staffId,
        startsAt: slot.startsAt,
        source: "staff",
      };

      const first = await fetch(`${BASE}/api/v1/appointments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "SwagataDesk",
          Cookie: cookie,
        },
        body: JSON.stringify(payload),
      });
      expect(first.status).toBe(201);

      const second = await fetch(`${BASE}/api/v1/appointments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "SwagataDesk",
          Cookie: cookie,
        },
        body: JSON.stringify(payload),
      });
      expect(second.status).toBe(409);
    },
    30_000
  );

  it(
    "handles public multilingual booking chat and platform admin endpoints",
    async () => {
      const orgRes = await fetch(`${BASE}/api/v1/public/orgs/kaveri-dental`);
      expect(orgRes.status).toBe(200);

      const startRes = await fetch(`${BASE}/api/v1/public/orgs/kaveri-dental/conversations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: "web_chat", language: "kn" }),
      });
      expect(startRes.status).toBe(201);
      const { conversationId, visitorToken } = await startRes.json();

      const msgRes = await fetch(`${BASE}/api/v1/public/conversations/${conversationId}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Visitor-Token": visitorToken,
        },
        body: JSON.stringify({ body: "ನಮಸ್ಕಾರ, ಸಮಯ ಎಷ್ಟು?", language: "kn" }),
      });
      expect(msgRes.status).toBe(201);
      const msgJson = await msgRes.json();
      expect(msgJson.language).toBe("kn");
      expect(msgJson.reply.length).toBeGreaterThan(5);

      const adminCookie = await loginAs("admin@swagata.demo");
      const adminRes = await fetch(`${BASE}/api/v1/admin/overview`, {
        headers: { Cookie: adminCookie },
      });
      expect(adminRes.status).toBe(200);
      const adminJson = await adminRes.json();
      expect(adminJson.organizations).toBeGreaterThanOrEqual(3);
    },
    30_000
  );
});
