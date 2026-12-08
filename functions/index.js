/* Server functions for the Rs 9 yearly premium.
   createOrder: makes a Razorpay order for the signed-in player.
   verifyPayment: checks Razorpay's signature, then grants premium for a year.
   Secrets live in Google Secret Manager, never in the website:
     firebase functions:secrets:set RAZORPAY_KEY_ID
     firebase functions:secrets:set RAZORPAY_KEY_SECRET */
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const admin = require('firebase-admin');
const crypto = require('crypto');
admin.initializeApp();
const KEY_ID = defineSecret('RAZORPAY_KEY_ID');
const KEY_SECRET = defineSecret('RAZORPAY_KEY_SECRET');
const PRICE_PAISE = 900; // Rs 9
const DAYS = 365;
const opts = { region: 'asia-south1', secrets: [KEY_ID, KEY_SECRET], enforceAppCheck: false };

exports.createOrder = onCall(opts, async (req) => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
  const uid = req.auth.uid;
  const user = await admin.firestore().doc(`users/${uid}`).get();
  if (!user.exists) throw new HttpsError('failed-precondition', 'Create your profile first.');
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + Buffer.from(`${KEY_ID.value()}:${KEY_SECRET.value()}`).toString('base64') },
    body: JSON.stringify({ amount: PRICE_PAISE, currency: 'INR', receipt: `sw_${uid.slice(0, 12)}_${Date.now()}`, notes: { uid, product: 'premium_1y' } })
  });
  if (!res.ok) throw new HttpsError('internal', 'Could not create the order. Try again.');
  const order = await res.json();
  return { orderId: order.id, amount: order.amount, currency: order.currency, keyId: KEY_ID.value() };
});

exports.verifyPayment = onCall(opts, async (req) => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
  const { orderId, paymentId, signature } = req.data || {};
  if (!orderId || !paymentId || !signature) throw new HttpsError('invalid-argument', 'Missing payment details.');
  const expected = crypto.createHmac('sha256', KEY_SECRET.value()).update(`${orderId}|${paymentId}`).digest('hex');
  const ok = expected.length === signature.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  if (!ok) throw new HttpsError('permission-denied', 'Payment could not be verified.');
  // confirm with Razorpay that this order belongs to this player and is paid
  const res = await fetch(`https://api.razorpay.com/v1/orders/${orderId}`, { headers: { Authorization: 'Basic ' + Buffer.from(`${KEY_ID.value()}:${KEY_SECRET.value()}`).toString('base64') } });
  const order = await res.json();
  if (!res.ok || order.notes?.uid !== req.auth.uid || order.amount !== PRICE_PAISE || order.status !== 'paid') throw new HttpsError('permission-denied', 'Payment could not be verified.');
  const db = admin.firestore(), ref = db.doc(`users/${req.auth.uid}`), pay = db.doc(`payments/${paymentId}`);
  const until = await db.runTransaction(async (t) => {
    if ((await t.get(pay)).exists) throw new HttpsError('already-exists', 'This payment was already used.');
    const u = await t.get(ref);
    const now = Date.now(), cur = u.get('premiumUntil')?.toMillis?.() || 0;
    const next = admin.firestore.Timestamp.fromMillis(Math.max(now, cur) + DAYS * 864e5);
    t.set(pay, { uid: req.auth.uid, orderId, amount: PRICE_PAISE, at: admin.firestore.FieldValue.serverTimestamp() });
    t.update(ref, { premiumUntil: next });
    return next.toMillis();
  });
  return { premiumUntil: until };
});
