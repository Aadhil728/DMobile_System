-- Before IMEI units existed the "IMEI tracked" switch defaulted to ON and did nothing. Products that have no units yet
-- would otherwise become unsellable (the POS would ask for an IMEI that was never recorded), so switch them off.
-- Turn tracking on again from Edit product and enter the IMEIs.
UPDATE products SET imei_tracked=false
 WHERE imei_tracked AND NOT EXISTS (SELECT 1 FROM inventory_units u WHERE u.product_id=products.id);
