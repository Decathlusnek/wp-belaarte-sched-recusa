const { google } = require('googleapis');
const { addDays, setHours, setMinutes, isBefore, isAfter, format, getDay, addMinutes } = require('date-fns');

// Step 2: JWT Authentication setup
const auth = new google.auth.JWT(
  process.env.GOOGLE_CLIENT_EMAIL,
  null,
  process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  ['https://www.googleapis.com/auth/calendar']
);

const calendar = google.calendar({ version: 'v3', auth });
const calendarId = process.env.CALENDAR_ID;

// Core Logic: Generate slots (Tuesday-Sunday) with 30m buffer
async function getAvailableSlots() {
  const now = new Date();
  const timeMin = now.toISOString();
  const timeMax = addDays(now, 7).toISOString();

  const response = await calendar.events.list({
    calendarId,
    timeMin,
    timeMax,
    singleEvents: true,
    orderBy: 'startTime',
  });
  
  const events = response.data.items || [];
  const availableSlots = [];

  for (let i = 0; i <= 7; i++) {
    const targetDate = addDays(now, i);
    if (getDay(targetDate) === 1) continue; // Skip Mondays

    let currentSlotStart = setMinutes(setHours(targetDate, 9), 0);
    const endOfDay = setMinutes(setHours(targetDate, 18), 0);

    while (isBefore(currentSlotStart, endOfDay)) {
      const currentSlotEnd = addMinutes(currentSlotStart, 60);
      const slotWithBufferStart = addMinutes(currentSlotStart, -30);
      const slotWithBufferEnd = addMinutes(currentSlotEnd, 30);

      let isFree = true;
      for (const event of events) {
        const eventStart = new Date(event.start.dateTime || event.start.date);
        const eventEnd = new Date(event.end.dateTime || event.end.date);

        if (isBefore(eventStart, slotWithBufferEnd) && isAfter(eventEnd, slotWithBufferStart)) {
          isFree = false;
          break;
        }
      }

      if (isFree && isAfter(currentSlotStart, now)) {
        availableSlots.push({
          id: currentSlotStart.toISOString(),
          title: format(currentSlotStart, "eeee, dd/MM - HH:mm")
        });
      }
      currentSlotStart = currentSlotEnd;
    }
  }
  return availableSlots;
}

// Step 3: Insert finalized booking
async function insertCalendarEvent(time, nota, motivo, obs) {
  const event = {
    summary: `Agendamento WhatsApp - Nota: ${nota}`,
    description: `Motivo: ${motivo}\nFeedback: ${obs}`,
    start: { dateTime: time, timeZone: 'America/Sao_Paulo' },
    end: { 
      dateTime: new Date(new Date(time).getTime() + 60 * 60 * 1000).toISOString(), 
      timeZone: 'America/Sao_Paulo' 
    },
  };

  return calendar.events.insert({ calendarId, resource: event });
}

module.exports = { getAvailableSlots, insertCalendarEvent };