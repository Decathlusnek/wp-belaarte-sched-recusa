import { google } from 'googleapis';

// 1. Initialize Auth using Service Account (Stored in GCP Secrets)
const auth = new google.auth.GoogleAuth({
    credentials: JSON.parse(process.env.GOOGLE_CREDS),
    scopes: ['https://www.googleapis.com/auth/calendar.events', 'https://www.googleapis.com/auth/calendar.readonly'],
});

const calendar = google.calendar({ version: 'v3', auth });
const CALENDAR_ID = 'primary'; // Or your specific ID: GW3F9gzDUcJR3PeY9

/**
 * Fetches available time slots (simplified logic)
 */
export async function getAvailableSlots() {
    const now = new Date();
    const endRange = new Date();
    endRange.setDate(now.getDate() + 3); // Look 3 days ahead

    // Fetch busy slots from Google
    const response = await calendar.freebusy.query({
        requestBody: {
            timeMin: now.toISOString(),
            timeMax: endRange.toISOString(),
            items: [{ id: CALENDAR_ID }],
        },
    });

    const busySlots = response.data.calendars[CALENDAR_ID].busy;

    // logic: Create 1-hour slots between 09:00 and 17:00, excluding busy times
    const availableSlots = [];
    let currentPointer = new Date(now);
    currentPointer.setMinutes(0, 0, 0);
    currentPointer.setHours(currentPointer.getHours() + 1);

    while (currentPointer < endRange) {
        const hour = currentPointer.getHours();
        
        // Only suggest slots between 9 AM and 5 PM
        if (hour >= 9 && hour < 17) {
            const slotStart = currentPointer.toISOString();
            const isBusy = busySlots.some(busy => 
                (slotStart >= busy.start && slotStart < busy.end)
            );

            if (!isBusy) {
                availableSlots.push({
                    id: slotStart,
                    title: currentPointer.toLocaleString('pt-BR', { 
                        weekday: 'short', 
                        day: '2-digit', 
                        month: '2-digit', 
                        hour: '2-digit', 
                        minute: '2-digit' 
                    })
                });
            }
        }
        
        currentPointer.setHours(currentPointer.getHours() + 1);
        if (availableSlots.length >= 10) break; // Limit to 10 options for UI clarity
    }

    return availableSlots;
}

/**
 * Creates the actual event in Google Calendar
 */
export async function bookAppointment(userData) {
    const { nome, telefone, horario } = userData;
    
    const start = new Date(horario);
    const end = new Date(start.getTime() + 60 * 60 * 1000); // 1 hour duration

    await calendar.events.insert({
        calendarId: CALENDAR_ID,
        requestBody: {
            summary: `Agendamento: ${nome}`,
            description: `Contato WhatsApp: ${telefone}\nOrigem: WhatsApp Flow Bela Arte`,
            start: { dateTime: start.toISOString() },
            end: { dateTime: end.toISOString() },
            reminders: {
                useDefault: true
            }
        },
    });
}