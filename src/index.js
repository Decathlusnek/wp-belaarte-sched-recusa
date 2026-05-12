import express from 'express';
import { decryptPayload, encryptResponse } from './crypto.js';
import { getAvailableSlots, bookAppointment } from './calendar.js';

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 8080;

// 1. Endpoint Verification (GET)
app.get('/webhook', (req, res) => {
    const challenge = req.query['hub.challenge'];
    res.status(200).send(challenge);
});

// 2. Data Exchange (POST)
app.post('/webhook', async (req, res) => {
    try {
        // Step A: Decrypt the incoming request from Meta
        const { decryptedBody, aesKey, iv } = decryptPayload(req.body);

        let responseData;

        // Step B: Handle "navigate" to fetch slots
        if (decryptedBody.action === 'navigate' && decryptedBody.screen === 'WELCOME') {
            const slots = await getAvailableSlots();
            responseData = {
                version: "7.3",
                screen: "CONFIRMAR",
                data: {
                    ...decryptedBody.data,
                    horarios_disponiveis: slots
                }
            };
        } 
        
        // Step C: Handle "complete" to save to Calendar
        else if (decryptedBody.action === 'complete') {
            await bookAppointment(decryptedBody.data);
            responseData = {
                version: "7.3",
                screen: "SUCCESS", // You'll need a success screen in your JSON
                data: { status: "success" }
            };
        }

        // Step D: Encrypt the response back to Meta
        const encryptedResponse = encryptResponse(responseData, aesKey, iv);
        res.status(200).send(encryptedResponse);

    } catch (error) {
        console.error("Webhook Error:", error);
        res.status(500).send("Internal Server Error");
    }
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));