import crypto from 'crypto';

/**
 * Decrypts the payload received from WhatsApp Flows
 * @param {Object} encryptedRequest - The body of the POST request
 * @returns {Object} { decryptedBody, aesKey, iv }
 */
export function decryptPayload(encryptedRequest) {
    const { 
        encrypted_aes_key, 
        encrypted_flow_data, 
        initialization_vector 
    } = encryptedRequest;

    // 1. Get Private Key and Passphrase from Environment Variables (GCP Secrets)
    const privateKey = process.env.PRIVATE_KEY.replace(/\\n/g, '\n');
    const passphrase = process.env.PASSPHRASE;

    // 2. Decrypt the AES Key using your RSA Private Key
    const aesKey = crypto.privateDecrypt(
        {
            key: privateKey,
            passphrase: passphrase,
            padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
            oaepHash: 'sha256',
        },
        Buffer.from(encrypted_aes_key, 'base64')
    );

    // 3. Decrypt the Flow Data using AES-256-GCM
    const iv = Buffer.from(initialization_vector, 'base64');
    const encryptedData = Buffer.from(encrypted_flow_data, 'base64');
    
    // The tag is the last 16 bytes of the encrypted data in GCM mode
    const tag = encryptedData.subarray(encryptedData.length - 16);
    const ciphertext = encryptedData.subarray(0, encryptedData.length - 16);

    const decipher = crypto.createDecipheriv('aes-256-gcm', aesKey, iv);
    decipher.setAuthTag(tag);

    const decrypted = Buffer.concat([
        decipher.update(ciphertext),
        decipher.final()
    ]);

    return {
        decryptedBody: JSON.parse(decrypted.toString('utf-8')),
        aesKey,
        iv
    };
}

/**
 * Encrypts the response back to WhatsApp
 * @param {Object} responseData - The JSON response for the Flow
 * @param {Buffer} aesKey - The key recovered during decryption
 * @param {Buffer} iv - The IV recovered during decryption
 * @returns {String} Base64 encrypted string
 */
export function encryptResponse(responseData, aesKey, iv) {
    const plainText = JSON.stringify(responseData);
    
    // We use the same AES key but must flip the IV or increment it for the response
    // WhatsApp expects the response to be encrypted with the same session key
    const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);
    
    const encrypted = Buffer.concat([
        cipher.update(plainText, 'utf8'),
        cipher.final()
    ]);

    const tag = cipher.getAuthTag();

    // The response body must be the ciphertext + tag, base64 encoded
    return Buffer.concat([encrypted, tag]).toString('base64');
}