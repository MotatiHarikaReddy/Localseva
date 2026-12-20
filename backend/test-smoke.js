// Local smoke test using an in-memory MongoDB (since the sandbox can't reach Atlas).
// Run with: node test-smoke.js
// This exercises the real route code - just swaps the DB connection target.
require('dotenv').config();
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

let PASS = 0;
let FAIL = 0;

function assert(cond, label) {
  if (cond) {
    PASS++;
    console.log(`  PASS: ${label}`);
  } else {
    FAIL++;
    console.log(`  FAIL: ${label}`);
  }
}

async function run() {
  const mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongod.getUri();
  process.env.JWT_SECRET = 'test_secret';

  // Build the app without calling the real connectDB (we connect manually to the memory server)
  await mongoose.connect(process.env.MONGODB_URI);

  const express = require('express');
  const cors = require('cors');
  const authRoutes = require('./src/routes/auth');
  const customerRoutes = require('./src/routes/customer');
  const providerRoutes = require('./src/routes/provider');
  const adminRoutes = require('./src/routes/admin');

  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/customer', customerRoutes);
  app.use('/api/provider', providerRoutes);
  app.use('/api/admin', adminRoutes);

  const server = app.listen(0);
  const port = server.address().port;
  const base = `http://localhost:${port}/api`;

  const req = async (path, opts = {}) => {
    const res = await fetch(`${base}${path}`, {
      method: opts.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  };

  console.log('\n--- Auth: register customer ---');
  let r = await req('/auth/register', {
    method: 'POST',
    body: { name: 'Test Customer', email: 'cust@test.com', phone: '+919618882927', password: 'pass123', role: 'customer' },
  });
  assert(r.status === 201 && r.data.success, 'customer registers successfully');
  const customerToken = r.data.token;

  console.log('\n--- Auth: register provider ---');
  r = await req('/auth/register', {
    method: 'POST',
    body: {
      name: 'Test Electrician',
      email: 'provider@test.com',
      phone: '+919000000001',
      password: 'pass123',
      role: 'provider',
      serviceCategory: 'Electrician',
      city: 'Hyderabad',
    },
  });
  assert(r.status === 201 && r.data.success, 'provider registers successfully');
  const providerToken = r.data.token;

  console.log('\n--- Auth: register admin (via register endpoint blocked, test invalid role) ---');
  r = await req('/auth/register', {
    method: 'POST',
    body: { name: 'X', email: 'x@test.com', phone: '+911111111111', password: 'pass123', role: 'admin' },
  });
  assert(r.status === 400, 'admin role rejected at public register endpoint (expected - admins are seeded, not self-registered)');

  console.log('\n--- Auth: login ---');
  r = await req('/auth/login', { method: 'POST', body: { email: 'cust@test.com', password: 'pass123' } });
  assert(r.status === 200 && r.data.token, 'customer can log in');

  r = await req('/auth/login', { method: 'POST', body: { email: 'cust@test.com', password: 'wrongpass' } });
  assert(r.status === 401, 'wrong password rejected');

  console.log('\n--- Provider: profile needs verification to appear in search ---');
  r = await req('/customer/providers');
  assert(r.status === 200 && r.data.providers.length === 0, 'unverified provider does NOT show in public search');

  // Manually verify provider via DB (simulating admin action) to continue the flow
  const Provider = require('./src/models/Provider');
  const providerDoc = await Provider.findOne({});
  providerDoc.isVerified = true;
  await providerDoc.save();

  r = await req('/customer/providers');
  assert(r.status === 200 && r.data.providers.length === 1, 'verified provider appears in search');
  const providerId = r.data.providers[0]._id;

  console.log('\n--- Customer: send a request (requires auth) ---');
  r = await req('/customer/requests', { method: 'POST', body: { providerId, description: 'Fix fan' } });
  assert(r.status === 401, 'unauthenticated request is rejected');

  r = await req('/customer/requests', {
    method: 'POST',
    token: customerToken,
    body: { providerId, description: 'Fix ceiling fan wiring' },
  });
  assert(r.status === 201 && r.data.request.status === 'pending', 'customer can send a request, starts pending');
  const requestId = r.data.request._id;

  console.log('\n--- Provider: sees incoming request ---');
  r = await req('/provider/requests', { token: providerToken });
  assert(r.status === 200 && r.data.requests.length === 1, 'provider sees the incoming request');

  console.log('\n--- Provider: invalid status transition rejected ---');
  r = await req(`/provider/requests/${requestId}/status`, { method: 'PATCH', token: providerToken, body: { status: 'completed' } });
  assert(r.status === 400, 'cannot jump straight from pending to completed');

  console.log('\n--- Provider: accept request (WhatsApp send will fail gracefully - no real Twilio in test) ---');
  r = await req(`/provider/requests/${requestId}/status`, { method: 'PATCH', token: providerToken, body: { status: 'accepted' } });
  assert(r.status === 200 && r.data.request.status === 'accepted', 'provider can accept a pending request');

  console.log('\n--- Provider: mark completed ---');
  r = await req(`/provider/requests/${requestId}/status`, { method: 'PATCH', token: providerToken, body: { status: 'completed' } });
  assert(r.status === 200 && r.data.request.status === 'completed', 'provider can mark accepted request completed');

  console.log('\n--- Customer: leave a review ---');
  r = await req('/customer/reviews', { method: 'POST', token: customerToken, body: { requestId, rating: 5, comment: 'Great job!' } });
  assert(r.status === 201, 'customer can review a completed request');

  r = await req('/customer/reviews', { method: 'POST', token: customerToken, body: { requestId, rating: 4 } });
  assert(r.status === 400, 'cannot review the same request twice');

  console.log('\n--- Provider rating updated ---');
  r = await req(`/customer/providers/${providerId}`);
  assert(r.status === 200 && r.data.provider.avgRating === 5, 'provider avgRating updated after review');

  console.log('\n--- Role protection: customer cannot access provider routes ---');
  r = await req('/provider/requests', { token: customerToken });
  assert(r.status === 403, 'customer blocked from provider-only route');

  console.log('\n--- Role protection: non-admin cannot access admin routes ---');
  r = await req('/admin/stats', { token: customerToken });
  assert(r.status === 403, 'customer blocked from admin-only route');

  server.close();
  await mongoose.disconnect();
  await mongod.stop();

  console.log(`\n=== RESULTS: ${PASS} passed, ${FAIL} failed ===`);
  process.exit(FAIL > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('Test script crashed:', err);
  process.exit(1);
});
