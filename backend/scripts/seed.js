// Demo data for local testing. Safe to run twice: it stops if the demo restaurant already exists.
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDB } from '../config/db.js';
import Restaurant from '../models/Restaurant.js';
import User from '../models/User.js';
import Table from '../models/Table.js';
import Floor from '../models/Floor.js';
import MenuCategory from '../models/MenuCategory.js';
import MenuItem from '../models/MenuItem.js';

await connectDB(env.mongoUri);

if (await Restaurant.exists({ code: 'SPICEHUB' })) {
  console.log('Demo restaurant already exists. Nothing changed.');
  await mongoose.disconnect();
  process.exit(0);
}

const restaurant = await Restaurant.create({
  name: 'Spice Hub Restaurant',
  code: 'SPICEHUB',
  address: '123 Food Street, Nagpur',
  phone: '+91 98765 43210',
  upiId: 'spicehub@upi',
});

const people = [
  ['demo.owner', 'Rohan Sharma', 'owner', 'Owner@1234'],
  ['demo.amit', 'Amit Patel', 'waiter', 'Waiter@1234'],
  ['demo.neha', 'Neha Joshi', 'waiter', 'Waiter@1234'],
  ['demo.rohit', 'Rohit Kumar', 'kitchen', 'Kitchen@1234'],
];
for (const [username, name, role, password] of people) {
  await User.create({ restaurant: restaurant._id, name, username, role, passwordHash: await bcrypt.hash(password, 12) });
}

await Floor.insertMany([
  { restaurant: restaurant._id, name: 'Ground Floor', sortOrder: 0, sections: [{ name: 'Dining Hall' }, { name: 'Garden' }] },
  { restaurant: restaurant._id, name: 'First Floor', sortOrder: 1, sections: [{ name: 'Lounge' }] },
]);

// [name, capacity, shape, floor, section, x, y]
const layout = [
  ['T01', 4, 'square', 'Ground Floor', 'Dining Hall', 20, 30],
  ['T02', 4, 'circle', 'Ground Floor', 'Dining Hall', 50, 30],
  ['T03', 6, 'rect', 'Ground Floor', 'Dining Hall', 80, 30],
  ['T04', 2, 'square', 'Ground Floor', 'Dining Hall', 20, 70],
  ['T05', 4, 'circle', 'Ground Floor', 'Dining Hall', 50, 70],
  ['T06', 4, 'square', 'Ground Floor', 'Dining Hall', 80, 70],
  ['T07', 2, 'circle', 'Ground Floor', 'Garden', 20, 50],
  ['T08', 4, 'square', 'Ground Floor', 'Garden', 50, 50],
  ['T09', 4, 'rect', 'Ground Floor', 'Garden', 80, 50],
  ['T10', 4, 'circle', 'First Floor', 'Lounge', 25, 40],
  ['T11', 6, 'rect', 'First Floor', 'Lounge', 60, 40],
  ['T12', 2, 'square', 'First Floor', 'Lounge', 85, 70],
];
await Table.insertMany(
  layout.map(([name, capacity, shape, floor, section, x, y]) => ({ restaurant: restaurant._id, name, capacity, shape, floor, section, x, y }))
);

const menu = {
  Starters: [['Paneer Tikka', 280, true], ['Veg Spring Rolls', 220, true], ['Chicken Wings', 320, false], ['Garlic Bread', 180, true]],
  'Main Course': [['Dal Makhani', 260, true], ['Paneer Butter Masala', 290, true], ['Chicken Biryani', 340, false]],
  'Indian Breads': [['Butter Naan', 60, true], ['Garlic Naan', 80, true]],
  Beverages: [['Masala Chai', 40, true], ['Cold Coffee', 80, true]],
  Desserts: [['Gulab Jamun', 120, true]],
};
let sort = 0;
for (const [category, items] of Object.entries(menu)) {
  const cat = await MenuCategory.create({ restaurant: restaurant._id, name: category, sortOrder: sort++ });
  await MenuItem.insertMany(items.map(([name, price, isVeg]) => ({ restaurant: restaurant._id, category: cat._id, name, price, isVeg })));
}

console.log('Demo data created.');
console.log('Owner: demo.owner / Owner@1234   Waiter: demo.amit / Waiter@1234   Kitchen: demo.rohit / Kitchen@1234');
await mongoose.disconnect();
