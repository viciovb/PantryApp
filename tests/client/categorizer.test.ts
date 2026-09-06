import { describe, it, expect } from 'vitest';
import { inferCategory } from '../../src/client/src/utils/categorizer.js';

describe('Automatic Categorizer', () => {
  it('correctly categorizes dairy and egg products', () => {
    expect(inferCategory('Whole Milk')).toBe('Dairy & Eggs');
    expect(inferCategory('Cathedral City Cheddar Cheese')).toBe('Dairy & Eggs');
    expect(inferCategory('6 Free Range Eggs')).toBe('Dairy & Eggs');
    expect(inferCategory('Latte Intero')).toBe('Dairy & Eggs');
    expect(inferCategory('Burro di fattoria')).toBe('Dairy & Eggs');
  });

  it('correctly categorizes produce (fruits and vegetables)', () => {
    expect(inferCategory('Gala Apples')).toBe('Produce');
    expect(inferCategory('Organic Bananas')).toBe('Produce');
    expect(inferCategory('Mele Golden')).toBe('Produce');
    expect(inferCategory('Pomodori Rossi')).toBe('Produce');
    expect(inferCategory('Red Onions')).toBe('Produce');
    expect(inferCategory('Patate novelle')).toBe('Produce');
  });

  it('correctly categorizes bakery items', () => {
    expect(inferCategory('Sourdough Loaf')).toBe('Bakery');
    expect(inferCategory('Pane Bianco')).toBe('Bakery');
    expect(inferCategory('Wholemeal Bagels')).toBe('Bakery');
  });

  it('correctly categorizes meat and fish', () => {
    expect(inferCategory('Chicken Breast Fillets')).toBe('Meat & Fish');
    expect(inferCategory('Petto di Pollo')).toBe('Meat & Fish');
    expect(inferCategory('Fresh Scottish Salmon')).toBe('Meat & Fish');
    expect(inferCategory('Macinato di Manzo')).toBe('Meat & Fish');
  });

  it('correctly categorizes pantry staples', () => {
    expect(inferCategory('De Cecco Spaghetti')).toBe('Pantry Staples');
    expect(inferCategory('Basmati Rice')).toBe('Pantry Staples');
    expect(inferCategory('Farina 00')).toBe('Pantry Staples');
    expect(inferCategory('Extra Virgin Olive Oil')).toBe('Pantry Staples');
  });

  it('correctly categorizes canned goods', () => {
    expect(inferCategory('Heinz Baked Beans')).toBe('Canned Goods');
    expect(inferCategory('Chopped Tomatoes in can')).toBe('Canned Goods');
    expect(inferCategory('Ceci in scatola')).toBe('Canned Goods');
  });

  it('correctly categorizes beverages', () => {
    expect(inferCategory('Espresso Ground Coffee')).toBe('Beverages');
    expect(inferCategory('Earl Grey Tea')).toBe('Beverages');
    expect(inferCategory('Orange Juice')).toBe('Beverages');
    expect(inferCategory('Succo di frutta')).toBe('Beverages');
  });

  it('correctly categorizes snacks and sweets', () => {
    expect(inferCategory('Dark Chocolate Bar')).toBe('Snacks & Sweets');
    expect(inferCategory('Biscotti al cacao')).toBe('Snacks & Sweets');
    expect(inferCategory('Salted Crisps')).toBe('Snacks & Sweets');
  });

  it('defaults gracefully when unknown or empty', () => {
    expect(inferCategory('')).toBe('Other');
    expect(inferCategory('Mystery Product')).toBe('Pantry Staples');
  });
});
