-- =============================================================================
-- V2: Seed Initial Categories and Catalog Products (INR Pricing)
-- Note: Admin user credentials are never stored in SQL migrations; they are
--       bootstrapped securely via environment variables at runtime.
-- =============================================================================

INSERT INTO categories (name, slug, description) VALUES
    ('Electronics', 'electronics', 'Headphones, keyboards, smart accessories, and audio gear'),
    ('Apparel', 'apparel', 'Everyday clothing, hoodies, t-shirts, and activewear'),
    ('Home & Living', 'home-living', 'Desk lamps, organizers, drinkware, and home essentials'),
    ('Books', 'books', 'Software engineering, design, and productivity reads');

INSERT INTO products (category_id, name, slug, sku, description, price, stock_quantity, image_url, is_active, is_deleted)
VALUES
    (
        (SELECT id FROM categories WHERE slug = 'electronics'),
        'Wireless Noise-Cancelling Headphones',
        'wireless-noise-cancelling-headphones',
        'ELC-1001',
        'Over-ear Bluetooth 5.3 headphones with active noise cancellation, 30-hour battery life, and fast USB-C charging.',
        2499.00,
        25,
        'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80',
        TRUE,
        FALSE
    ),
    (
        (SELECT id FROM categories WHERE slug = 'electronics'),
        'Mechanical Keyboard Pro',
        'mechanical-keyboard-pro',
        'ELC-1002',
        'Compact 75% hot-swappable mechanical keyboard with tactile switches, PBT keycaps, and white LED backlighting.',
        3499.00,
        18,
        'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=800&q=80',
        TRUE,
        FALSE
    ),
    (
        (SELECT id FROM categories WHERE slug = 'apparel'),
        'Essential Cotton Crewneck T-Shirt',
        'essential-cotton-crewneck-tshirt',
        'APP-2001',
        '240 GSM combed organic cotton t-shirt with reinforced collar and breathable everyday fit.',
        699.00,
        60,
        'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=800&q=80',
        TRUE,
        FALSE
    ),
    (
        (SELECT id FROM categories WHERE slug = 'home-living'),
        'Minimalist LED Desk Lamp',
        'minimalist-led-desk-lamp',
        'HOM-3001',
        'Adjustable aluminum LED desk lamp with three color temperatures, stepless dimming, and eye-care diffuser.',
        1499.00,
        30,
        'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80',
        TRUE,
        FALSE
    ),
    (
        (SELECT id FROM categories WHERE slug = 'home-living'),
        'Insulated Stainless Steel Bottle (750ml)',
        'insulated-stainless-steel-bottle-750ml',
        'HOM-3002',
        'Double-wall vacuum-insulated bottle keeping beverages cold for 24 hours or hot for 12 hours.',
        799.00,
        45,
        'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=800&q=80',
        TRUE,
        FALSE
    ),
    (
        (SELECT id FROM categories WHERE slug = 'books'),
        'Clean Architecture & Systems Handbook',
        'clean-architecture-systems-handbook',
        'BOK-4001',
        'Practical guide to modular backend design, relational modeling, and scalable REST API engineering.',
        899.00,
        35,
        'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80',
        TRUE,
        FALSE
    );
