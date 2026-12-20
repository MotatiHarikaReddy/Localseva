const twilio = require('twilio');

const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

/**
 * Sends a WhatsApp message via Twilio sandbox.
 * NOTE: the recipient must have already joined the Twilio sandbox
 * (sent the "join <code>" message), otherwise this will fail silently
 * from the user's perspective (Twilio returns an error we log but don't crash on).
 *
 * @param {string} toPhone - recipient's phone number with country code, e.g. +919618882927
 * @param {string} message - plain text message body
 */
const sendWhatsAppMessage = async (toPhone, message) => {
  try {
    const result = await client.messages.create({
      from: process.env.TWILIO_WHATSAPP_FROM, // e.g. whatsapp:+17372508034
      to: `whatsapp:${toPhone}`,
      body: message,
    });
    console.log(`WhatsApp sent to ${toPhone}, SID: ${result.sid}`);
    return { success: true, sid: result.sid };
  } catch (error) {
    // Common causes: recipient hasn't joined sandbox, sandbox session expired (>3 days),
    // or invalid number format. We log and continue rather than crash the request flow.
    console.error(`WhatsApp send failed for ${toPhone}:`, error.message);
    return { success: false, error: error.message };
  }
};

// Pre-built message templates for each status change
const notifyRequestStatus = async (customerPhone, providerName, status) => {
  let message;
  switch (status) {
    case 'accepted':
      message = `Hi! Your service request with ${providerName} on localSeva has been ACCEPTED. They'll be in touch shortly.`;
      break;
    case 'rejected':
      message = `Hi, your service request with ${providerName} on localSeva was DECLINED. Please browse other providers in the app.`;
      break;
    case 'completed':
      message = `Your service with ${providerName} is marked COMPLETE. Please rate your experience on localSeva!`;
      break;
    default:
      message = `Your localSeva request status changed to: ${status}`;
  }
  return sendWhatsAppMessage(customerPhone, message);
};

module.exports = { sendWhatsAppMessage, notifyRequestStatus };
