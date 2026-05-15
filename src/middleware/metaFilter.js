function filterMetaPings(req, res, next) {
  const { action, screen, data } = req.body;

  if (action === 'ping' || action === 'health_check') {
    return res.status(200).json({ status: 'ok', message: 'Pong' });
  }

  if (req.body.preview === true || (data && data.is_test === true)) {
    return res.json({
      version: "7.3",
      screen: screen || "AGENDAR",
      data: { available_slots: [{ id: "mock", title: "Mock Slot (Preview Mode)" }] }
    });
  }

  next();
}

module.exports = { filterMetaPings };