-- Normalize existing school values to Japanese campus names
UPDATE students SET school = 'みずほ台' WHERE school IN ('Mizuhodai', '', 'mizuhodai') OR school IS NULL;
