const filterMetaPings = (req, res, next) => {
  const { action, screen, data } = req.body;

  // 1. Filter Health Checks (Standard Action)
  if (action === 'ping' || action === 'health_check') {
    return res.status(200).json({ status: 'ok', message: 'Pong' });
  }

  // 2. Filter Developer Portal Previews (Optional)
  // Meta often sends a 'preview' flag in the payload for testing.
  if (req.body.preview === true || (data && data.is_test === true)) {
    // You can return mock data here instead of hitting the Google API
    return res.json({
      version: "7.3",
      screen: screen || "AGENDAR",
      data: { available_slots: [{ id: "mock", title: "Mock Slot (Preview Mode)" }] }
    });
  }

  // 3. Identification via User-Agent (Weak but helpful)
  const ua = req.headers['user-agent'] || '';
  if (ua.includes('facebookexternalhit') || ua.includes('WhatsApp/')) {
    // Standard Meta signatures; proceed to Signature Verification
  }

  next(); // Pass to the actual business logic
};


const express = require('express');
const { google } = require('googleapis');
const { getAvailableSlots } = require('./calendarUtils'); // The logic we created earlier

const app = express();
app.use(express.json());

const auth = new google.auth.JWT(
  process.env.GOOGLE_CLIENT_EMAIL,
  null,
  process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  ['https://www.googleapis.com/auth/calendar']
);

const calendar = google.calendar({ version: 'v3', auth });

app.post('/whatsapp-webhook', async (req, res) => {
  const { action, screen, data } = req.body;

  try {
    // SCENARIO A: User just finished the 'RATE' screen, now loading 'AGENDAR'
    if (action === 'navigate' && screen === 'RATE') {
      const slots = await getAvailableSlots(calendar, process.env.CALENDAR_ID);
      
      return res.json({
        "version": "7.3",
        "screen": "AGENDAR",
        "data": {
          ...data, // Keep the previous feedback data
          "available_slots": slots
        }
      });
    }

    // SCENARIO B: User clicked 'Finalizar Agendamento' on the 'AGENDAR' screen
    if (action === 'complete') {
      const { time, nota_atendimento, motivo_recusa, feedback_texto } = data;

      const event = {
        summary: `Agendamento WhatsApp - Nota: ${nota_atendimento}`,
        description: `Motivo: ${motivo_recusa}\nFeedback: ${feedback_texto}`,
        start: { dateTime: time, timeZone: 'America/Sao_Paulo' },
        end: { 
          dateTime: new Date(new Date(time).getTime() + 60 * 60 * 1000).toISOString(), 
          timeZone: 'America/Sao_Paulo' 
        },
      };

      await calendar.events.insert({
        calendarId: process.env.CALENDAR_ID,
        resource: event,
      });

      return res.json({
        "data": {
          "status": "success",
          "message": "Agendamento realizado com sucesso!"
        }
      });
    }
  } catch (error) {
    console.error('Flow Error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.listen(3000, () => console.log('Server running on port 3000'));