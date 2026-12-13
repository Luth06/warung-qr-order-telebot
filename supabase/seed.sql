-- ============================================================
-- Data Contoh (Placeholder) Menu & Ekstra
-- Silakan sesuaikan nama menu, harga, dan foto dengan data asli warung.
-- ============================================================

insert into public.menus (code, name, category, price, image_url, is_available, sort_order)
values
  -- Penyetan Utama
  ('M01', 'Ayam Penyet', 'Penyetan Utama', 15000, '/images/menu-penyetan.svg', true, 1),
  ('M02', 'Lele Penyet', 'Penyetan Utama', 13000, '/images/menu-penyetan.svg', true, 2),
  ('M03', 'Bebek Penyet', 'Penyetan Utama', 22000, '/images/menu-penyetan.svg', true, 3),
  ('M04', 'Telur Penyet', 'Penyetan Utama', 10000, '/images/menu-penyetan.svg', true, 4),
  ('M05', 'Tahu Tempe Penyet', 'Penyetan Utama', 10000, '/images/menu-penyetan.svg', true, 5),

  -- Lauk Tambahan
  ('L01', 'Nasi Putih', 'Lauk Tambahan', 4000, '/images/menu-lauk.svg', true, 10),
  ('L02', 'Tahu / Tempe Goreng', 'Lauk Tambahan', 3000, '/images/menu-lauk.svg', true, 11),
  ('L03', 'Terong Goreng', 'Lauk Tambahan', 4000, '/images/menu-lauk.svg', true, 12),
  ('L04', 'Kol Goreng', 'Lauk Tambahan', 4000, '/images/menu-lauk.svg', true, 13),

  -- Minuman
  ('D01', 'Es Teh Manis', 'Minuman', 4000, '/images/menu-minuman.svg', true, 20),
  ('D02', 'Es Jeruk', 'Minuman', 5000, '/images/menu-minuman.svg', true, 21),
  ('D03', 'Teh Hangat', 'Minuman', 3000, '/images/menu-minuman.svg', true, 22),
  ('D04', 'Air Mineral', 'Minuman', 4000, '/images/menu-minuman.svg', true, 23)
on conflict (code) do nothing;

insert into public.extras (code, name, price, is_available, sort_order)
values
  ('E01', 'Nasi Putih', 4000, true, 1),
  ('E02', 'Tahu / Tempe', 3000, true, 2),
  ('E03', 'Terong Goreng', 4000, true, 3),
  ('E04', 'Kol Goreng', 4000, true, 4)
on conflict (code) do nothing;
