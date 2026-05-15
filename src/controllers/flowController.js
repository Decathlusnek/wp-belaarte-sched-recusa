const { getAvailableSlots, insertCalendarEvent } = require('../services/calendarService');

async function handleFlowState(req, res) {
  const { action, screen, data } = req.body;

  if (action === 'INIT') {
    return res.json({ version: "7.3", screen: "MOTIVO", data: {} });
  }

  if (action === 'complete') {
    try {
      await insertCalendarEvent(
        data.time,
        data.nota_atendimento,
        data.motivo_recusa,
        data.observacoes_finais
      );
      return res.json({ data: { status: "success" } });
    } catch (err) {
      return res.status(500).json({ error: "Failed to create event" });
    }
  }

  // Switchboard for navigating between screens
  switch (screen) {
    case 'MOTIVO':
      // Short-circuiting: Zero external APIs called here
      return res.json({
        version: "7.3",
        screen: "RATE",
        data: {
          screen_0_Choose_one_0: data.prev_motivo,
          screen_0_Leave_a_comment_1: data.prev_comentario
        }
      });

    case 'RATE':
      // Expensive Path: Only called when user triggers transition to AGENDAR
      try {
        const slots = await getAvailableSlots();
        return res.json({
          version: "7.3",
          screen: "AGENDAR",
          data: {
            ...data, // Carry ratings over
            available_slots: slots
          }
        });
      } catch (error) {
        return res.json({ version: "7.3", screen: "AGENDAR", data: { available_slots: [] } });
      }

    default:
      return res.status(400).json({ error: "Invalid flow state" });
  }
}

module.exports = { handleFlowState };