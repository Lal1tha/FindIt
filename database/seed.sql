USE findit_db;
INSERT INTO categories(category_name) VALUES
('Electronics'),
('Books and Stationery'),
('ID Cards'),
('Wallets and Purses'),
('Keys'),
('Bags'),
('Clothing'),
('Accessories'),
('Other')
ON DUPLICATE KEY UPDATE category_name=category_name;
