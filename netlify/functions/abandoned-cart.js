const https = require('https');

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const FROM_EMAIL     = process.env.FROM_EMAIL || 'The Pro Side <hello@theproside.com>';
const SITE_URL       = process.env.URL        || 'https://www.theproside.com';

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method not allowed' };
  }

  if (!RESEND_API_KEY) {
    console.warn('RESEND_API_KEY not set — abandoned cart email skipped');
    return { statusCode: 200, body: JSON.stringify({ ok: true, skipped: true }) };
  }

  let body;
  try {
    body = JSON.parse(event.body);
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: 'Invalid JSON' }) };
  }

  const { email, firstName, color, quantity, total, discountCode = 'PUTT15' } = body;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Invalid email' }) };
  }

  const name = firstName ? `, ${firstName}` : '';
  const itemLine = `${quantity}× The Pro Side — ${color}`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>You left something behind</title></head>
<body style="margin:0;padding:0;background:#f8f9f6;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8f9f6;padding:40px 16px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#166534 0%,#14532d 100%);padding:36px 40px 28px;text-align:center;">
            <p style="margin:0;font-family:'Helvetica Neue',sans-serif;font-size:28px;font-weight:900;letter-spacing:0.04em;color:#ffffff;">The <span style="color:#d97706;">PRO</span>SIDE</p>
            <p style="margin:12px 0 0;color:rgba(255,255,255,0.75);font-size:14px;">You left something on the green ⛳</p>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td style="padding:36px 40px;">
            <p style="margin:0 0 16px;font-size:16px;color:#111a13;">Hey${name},</p>
            <p style="margin:0 0 24px;font-size:15px;color:#3d5140;line-height:1.6;">
              You had something great in your cart. Come back and finish your order — we've held your spot.
            </p>

            <!-- Cart summary -->
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#eef2eb;border-radius:12px;padding:20px;margin-bottom:24px;">
              <tr>
                <td style="font-size:14px;color:#3d5140;">${itemLine}</td>
                <td align="right" style="font-size:18px;font-weight:700;color:#166534;">$${total}</td>
              </tr>
            </table>

            <!-- Discount offer -->
            <table width="100%" cellpadding="0" cellspacing="0" style="border:2px dashed #22c55e;border-radius:14px;padding:20px;margin-bottom:28px;text-align:center;">
              <tr><td>
                <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#6b7d6e;">Exclusive offer for you</p>
                <p style="margin:0;font-size:32px;font-weight:900;letter-spacing:0.1em;color:#166534;">${discountCode}</p>
                <p style="margin:6px 0 0;font-size:13px;color:#3d5140;">15% off your order — applied at checkout</p>
              </td></tr>
            </table>

            <!-- CTA -->
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr><td align="center">
                <a href="${SITE_URL}?utm_source=email&utm_medium=abandoned_cart&utm_campaign=recovery"
                   style="display:inline-block;background:#166534;color:#ffffff;text-decoration:none;padding:16px 40px;border-radius:50px;font-size:15px;font-weight:700;letter-spacing:0.06em;">
                  Complete My Order →
                </a>
              </td></tr>
            </table>

            <p style="margin:28px 0 0;font-size:13px;color:#6b7d6e;line-height:1.6;text-align:center;">
              Free shipping on orders over $50 &nbsp;·&nbsp; 30-day money-back guarantee<br>
              Questions? Reply to this email — we're happy to help.
            </p>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="background:#eef2eb;padding:20px 40px;text-align:center;">
            <p style="margin:0;font-size:11px;color:#6b7d6e;">
              © The Pro Side · You're receiving this because you started a checkout at theproside.com.<br>
              <a href="${SITE_URL}" style="color:#166534;text-decoration:none;">theproside.com</a>
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;

  // Send via Resend API
  const payload = JSON.stringify({
    from: FROM_EMAIL,
    to:   [email],
    subject: `${firstName ? firstName + ', you' : 'You'} left something behind ⛳`,
    html,
  });

  try {
    await new Promise((resolve, reject) => {
      const req = https.request(
        {
          hostname: 'api.resend.com',
          path:     '/emails',
          method:   'POST',
          headers: {
            'Authorization': `Bearer ${RESEND_API_KEY}`,
            'Content-Type':  'application/json',
            'Content-Length': Buffer.byteLength(payload),
          },
        },
        (res) => {
          let data = '';
          res.on('data', chunk => { data += chunk; });
          res.on('end', () => {
            if (res.statusCode >= 200 && res.statusCode < 300) resolve(data);
            else reject(new Error(`Resend ${res.statusCode}: ${data}`));
          });
        }
      );
      req.on('error', reject);
      req.write(payload);
      req.end();
    });

    return { statusCode: 200, body: JSON.stringify({ ok: true }) };
  } catch (err) {
    console.error('Resend error:', err.message);
    // Return 200 so the client doesn't surface an error to the user
    return { statusCode: 200, body: JSON.stringify({ ok: false, error: err.message }) };
  }
};
