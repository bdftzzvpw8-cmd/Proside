const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  let body;
  try {
    body = JSON.parse(event.body);
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: 'Invalid JSON' }) };
  }

  const { amount, currency = 'usd', color, quantity, email, shipping } = body;

  if (!amount || typeof amount !== 'number' || amount < 100) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Invalid amount' }) };
  }
  if (amount > 100000) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Amount exceeds limit' }) };
  }

  try {
    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency,
      receipt_email: email,
      shipping,
      metadata: {
        color: color || '',
        quantity: String(quantity || 1),
        product: 'The Pro Side Golf Putting Hole Reducer',
      },
    });

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientSecret: paymentIntent.client_secret }),
    };
  } catch (err) {
    console.error('Stripe error:', err.message);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
};
