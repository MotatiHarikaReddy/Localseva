// Run with: npm run seed
// Populates demo providers/customers/admin so the app isn't empty on demo day.
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Provider = require('../models/Provider');

const demoUsers = [
  { name: 'Admin User', email: 'admin@localseva.com', phone: '+910000000000', password: 'admin123', role: 'admin' },
  {
    name: 'Ravi Kumar',
    email: 'ravi.electrician@localseva.com',
    phone: '+919000000001',
    password: 'password123',
    role: 'provider',
    serviceCategory: 'Electrician',
    city: 'Hyderabad',
    area: 'Gachibowli',
  },
  {
    name: 'Suresh Reddy',
    email: 'suresh.plumber@localseva.com',
    phone: '+919000000002',
    password: 'password123',
    role: 'provider',
    serviceCategory: 'Plumber',
    city: 'Hyderabad',
    area: 'Madhapur',
  },
  {
    name: 'Lakshmi Devi',
    email: 'lakshmi.tutor@localseva.com',
    phone: '+919000000003',
    password: 'password123',
    role: 'provider',
    serviceCategory: 'Tutor',
    city: 'Vijayawada',
    area: 'Benz Circle',
  },
  {
    name: 'Anil Carpenter',
    email: 'anil.carpenter@localseva.com',
    phone: '+919000000004',
    password: 'password123',
    role: 'provider',
    serviceCategory: 'Carpenter',
    city: 'Hyderabad',
    area: 'Kukatpally',
  },
  {
    name: 'Priya Beautician',
    email: 'priya.beauty@localseva.com',
    phone: '+919000000005',
    password: 'password123',
    role: 'provider',
    serviceCategory: 'Beautician',
    city: 'Vijayawada',
    area: 'MG Road',
  },
  {
    name: 'Test Customer',
    email: 'customer@localseva.com',
    phone: '+919618882927', // use the real test number here so WhatsApp demo works
    password: 'password123',
    role: 'customer',
  },
];

const seed = async () => {
  await connectDB();
  console.log('Clearing existing data...');
  await User.deleteMany({});
  await Provider.deleteMany({});

  console.log('Seeding users...');
  for (const u of demoUsers) {
    const user = await User.create({
      name: u.name,
      email: u.email,
      phone: u.phone,
      password: u.password,
      role: u.role,
    });

    if (u.role === 'provider') {
      await Provider.create({
        user: user._id,
        serviceCategory: u.serviceCategory,
        location: { city: u.city, area: u.area },
        bio: `Experienced ${u.serviceCategory.toLowerCase()} serving ${u.city} and nearby areas.`,
        priceRange: { min: 200, max: 1500 },
        yearsOfExperience: Math.floor(Math.random() * 10) + 1,
        isVerified: true,
        isAvailable: true,
      });
    }
  }

  console.log('Seed complete!');
  console.log('Login with: admin@localseva.com / admin123 (admin)');
  console.log('            customer@localseva.com / password123 (customer)');
  console.log('            ravi.electrician@localseva.com / password123 (provider)');
  process.exit(0);
};

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
