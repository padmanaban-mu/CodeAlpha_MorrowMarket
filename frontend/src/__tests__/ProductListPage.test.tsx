import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProductListPage } from '../pages/ProductListPage';
import { categoryService } from '../services/categoryService';
import { productService } from '../services/productService';

vi.mock('../services/categoryService', () => ({
  categoryService: {
    getCategories: vi.fn(),
  },
}));

vi.mock('../services/productService', () => ({
  productService: {
    getProducts: vi.fn(),
  },
}));

const MOCK_CATEGORIES = [
  { id: 1, name: 'Electronics', slug: 'electronics', description: 'Audio and workspace gear' },
  { id: 2, name: 'Home & Living', slug: 'home-living', description: 'Lamps and drinkware' },
];

const MOCK_PRODUCTS = [
  {
    id: 10,
    name: 'Wireless Noise-Cancelling Headphones',
    slug: 'wireless-noise-cancelling-headphones',
    sku: 'ELC-1001',
    description: 'Over-ear wireless headphones.',
    price: 2499,
    stockQuantity: 15,
    imageUrl: null,
    active: true,
    inStock: true,
    category: MOCK_CATEGORIES[0],
    createdAt: '2026-12-10T00:00:00Z',
  },
  {
    id: 11,
    name: 'Minimalist LED Desk Lamp',
    slug: 'minimalist-led-desk-lamp',
    sku: 'HOM-3001',
    description: 'Warm adjustable aluminum lamp.',
    price: 1499,
    stockQuantity: 3,
    imageUrl: null,
    active: true,
    inStock: true,
    category: MOCK_CATEGORIES[1],
    createdAt: '2026-12-11T00:00:00Z',
  },
  {
    id: 12,
    name: 'Stoneware Mug',
    slug: 'stoneware-mug',
    sku: 'HOM-3009',
    description: 'Hand-glazed stoneware mug.',
    price: 599,
    stockQuantity: 0,
    imageUrl: null,
    active: true,
    inStock: false,
    category: MOCK_CATEGORIES[1],
    createdAt: '2026-12-12T00:00:00Z',
  },
];

function renderCatalog(initialEntry = '/products') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/products" element={<ProductListPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('Stage A — ProductListPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
    vi.mocked(categoryService.getCategories).mockResolvedValue(MOCK_CATEGORIES);
    vi.mocked(productService.getProducts).mockResolvedValue({
      content: MOCK_PRODUCTS,
      page: 0,
      size: 12,
      totalElements: 3,
      totalPages: 2,
      first: true,
      last: false,
    });
  });

  it('loads real categories and products with INR formatting, availability, and detail links', async () => {
    renderCatalog();

    expect(await screen.findByText('Wireless Noise-Cancelling Headphones')).toBeInTheDocument();
    expect(screen.getByText('₹2,499.00')).toBeInTheDocument();
    expect(screen.getByText('Low stock · 3 left')).toBeInTheDocument();
    expect(screen.getByText('Sold out')).toBeInTheDocument();

    const detailLink = screen.getByRole('link', { name: /Wireless Noise-Cancelling Headphones/i });
    expect(detailLink).toHaveAttribute('href', '/products/10');
  });

  it('triggers API requests when filtering by category, searching, sorting, and paginating', async () => {
    renderCatalog();
    await screen.findByText('Wireless Noise-Cancelling Headphones');

    // Category filter
    fireEvent.click(screen.getByRole('button', { name: 'Home & Living' }));
    await waitFor(() => {
      expect(productService.getProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({ categorySlug: 'home-living', page: 0 }),
      );
    });

    // Sort change
    fireEvent.change(screen.getByLabelText(/Sort by/i), { target: { value: 'price_asc' } });
    await waitFor(() => {
      expect(productService.getProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({ categorySlug: 'home-living', sort: 'price_asc', page: 0 }),
      );
    });

    // Search + Price form submission
    fireEvent.change(screen.getByLabelText(/Keyword/i), { target: { value: 'lamp' } });
    fireEvent.change(screen.getByLabelText(/Min \(₹\)/i), { target: { value: '500' } });
    fireEvent.change(screen.getByLabelText(/Max \(₹\)/i), { target: { value: '2000' } });
    fireEvent.click(screen.getByRole('button', { name: /Apply filters/i }));

    await waitFor(() => {
      expect(productService.getProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({
          q: 'lamp',
          minPrice: 500,
          maxPrice: 2000,
          page: 0,
        }),
      );
    });

    // Pagination
    fireEvent.click(screen.getByRole('button', { name: 'Page 2' }));
    await waitFor(() => {
      expect(productService.getProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1 }),
      );
    });
  });

  it('validates minPrice > maxPrice and handles empty and error states gracefully', async () => {
    vi.mocked(productService.getProducts).mockResolvedValueOnce({
      content: [],
      page: 0,
      size: 12,
      totalElements: 0,
      totalPages: 0,
      first: true,
      last: true,
    });

    renderCatalog('/products?q=nonexistent');
    expect(await screen.findByText('No pieces match your selection')).toBeInTheDocument();

    // Invalid price range blocked client-side
    fireEvent.change(screen.getByLabelText(/Min \(₹\)/i), { target: { value: '3000' } });
    fireEvent.change(screen.getByLabelText(/Max \(₹\)/i), { target: { value: '1000' } });
    fireEvent.click(screen.getByRole('button', { name: /Apply filters/i }));

    expect(await screen.findByText('Minimum price cannot exceed maximum price.')).toBeInTheDocument();

    // Error state + retry
    vi.mocked(productService.getProducts).mockRejectedValueOnce(new Error('Network down'));
    fireEvent.click(screen.getByRole('button', { name: /Reset all filters/i }));
    expect(await screen.findByText('Unable to load catalog')).toBeInTheDocument();
  });
});
