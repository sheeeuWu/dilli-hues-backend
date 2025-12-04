'use strict';

const { Category } = require('../models');

const categories = [
  { id: 1, name: 'historical' },
  { id: 2, name: 'cafe' },
  { id: 3, name: 'adventure' },
  { id: 4, name: 'romantic' },
  { id: 5, name: 'shopping' },
  { id: 6, name: 'religious' },
  { id: 7, name: 'cultural' },
  { id: 8, name: 'entertainment' },
  { id: 9, name: 'nightlife' },
  { id: 10, name: 'family-friendly' },
  { id: 11, name: 'pet-friendly' },
  { id: 12, name: 'hidden-gems' },
];

async function seedCategories() {
  try {
    for (const cat of categories) {
      await Category.findOrCreate({
        where: { id: cat.id },
        defaults: cat,
      });
    }
    console.log('✅ Categories seeded successfully');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding categories:', error);
    process.exit(1);
  }
}

seedCategories();
