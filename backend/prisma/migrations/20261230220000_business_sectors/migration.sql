-- From 14 business sectors to the 21 in src/constants/industries.js.
-- Listed shops whose old sector was split are moved by name, the rest by sector.
UPDATE "Shop" SET "industry" = CASE
  WHEN "industry" = 'food' AND "slug" IN ('rubia-coffee-roasters-rwanda', 'mukamira-dairy', 'inyange-milk-zone', 'fresh-dairy', 'kivu-noir') THEN 'agriculture'
  WHEN "industry" = 'hardware' AND "slug" IN ('davis-and-shirtliff') THEN 'energy'
  WHEN "industry" = 'beauty' AND "slug" IN ('glitz-nails-and-beauty', 'posh-salon-and-spa', 'platinum-salon-and-beauty-spa', 'ilba-hair', 'nappyhood-natural-hair-salon-and-products') THEN 'personal'
  WHEN "industry" IN ('groceries', 'food', 'home', 'kids') THEN 'trade'
  WHEN "industry" = 'beauty' THEN 'fashion'
  WHEN "industry" = 'electronics' THEN 'ict'
  WHEN "industry" = 'hardware' THEN 'construction'
  WHEN "industry" = 'farming' THEN 'agriculture'
  WHEN "industry" = 'services' THEN 'professional'
  WHEN "industry" = 'other' THEN NULL
  ELSE "industry"
END
WHERE "industry" IS NOT NULL;
