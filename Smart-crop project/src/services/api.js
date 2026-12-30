const API_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api`;

const request = async (path, body) => {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (error) {
    console.error(`Request failed for ${path}:`, error);
    return { error: "Cannot reach the server. Check that the backend is running." };
  }

  let result;
  try {
    result = await response.json();
  } catch (error) {
    console.error(`Invalid JSON response from ${path}:`, error);
    return { error: "The server returned an invalid response." };
  }

  if (!response.ok && !result.error) {
    return { error: `Request failed with status ${response.status}.` };
  }
  return result;
};

export const authenticateUser = (endpoint, credentials) =>
  request(`/auth/${endpoint}`, credentials);

export const submitOrder = (orderData) =>
  request("/orders/checkout", orderData);

export const createPaymentOrder = (amount) =>
  request("/payment/create-order", { amount });

export const askVoiceAssistant = (transcript, language) =>
  request("/assistant/voice", { transcript, language });
