import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { formatCurrency } from '../utils/formatCurrency';
import App from '../App';

vi.mock('../services/categoryService', () => ({
  categoryService: {
    getCategories: vi.fn().mockResolvedValue([
      {
        id: 1,
        name: 'Home & Living',
        slug: 'home-living',
        description: 'Warm desk lamps and everyday drinkware',
      },
    ]),
  },
}));

vi.mock('../services/productService', () => ({
  productService: {
    getProducts: vi.fn().mockResolvedValue({
      content: [
        {
          id: 1,
          name: 'Minimalist LED Desk Lamp',
          slug: 'minimalist-led-desk-lamp',
          sku: 'HOM-3001',
          description: 'Adjustable aluminum desk lamp.',
          price: 1499,
          stockQuantity: 12,
          imageUrl: null,
          active: true,
          inStock: true,
          category: { id: 1, name: 'Home & Living', slug: 'home-living', description: null },
          createdAt: '2026-12-14T00:00:00Z',
        },
      ],
      page: 0,
      size: 4,
      totalElements: 1,
      totalPages: 1,
      first: true,
      last: true,
    }),
  },
}));

describe('Morrow Market Brand Foundation & Homepage', () => {
  it('formats amounts in INR currency', () => {
    const formatted = formatCurrency(2499);
    expect(formatted).toContain('₹');
    expect(formatted).toContain('2,499.00');
  });

  it('renders Morrow Market brand identity, navigation, footer, and live homepage data', async () => {
    render(<App />);

    expect(screen.getAllByText('Morrow Market').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Find your everyday, beautifully.').length).toBeGreaterThan(0);
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explore the Catalog/i })).toBeInTheDocument();

    expect(await screen.findByText('Minimalist LED Desk Lamp')).toBeInTheDocument();
    expect(screen.getByText(/₹1,499\.00/)).toBeInTheDocument();

    const heroImg = screen.getByRole('img', { name: /Sunlit oak table arranged/i });
    expect(heroImg).toHaveAttribute('src', '/images/hero-everyday-living.jpg');

    fireEvent.error(heroImg);
    expect(await screen.findByText('Crafted Everyday Objects')).toBeInTheDocument();
  });
});
