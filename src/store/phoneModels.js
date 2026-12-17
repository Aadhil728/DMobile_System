// Curated phone models (about 2014 onward, focused on what is sold in Sri Lanka).
// Not every phone ever made: customers can always type a model that is not listed.
// Each entry is "<prefix> <model>" so the stored value is a plain string like "Samsung Galaxy A54".
const GROUPS = [
  ['Apple', 'iPhone', ['6', '6 Plus', '6s', '6s Plus', 'SE (2016)', '7', '7 Plus', '8', '8 Plus', 'X', 'XR', 'XS', 'XS Max', '11', '11 Pro', '11 Pro Max', 'SE (2020)', '12 mini', '12', '12 Pro', '12 Pro Max', '13 mini', '13', '13 Pro', '13 Pro Max', 'SE (2022)', '14', '14 Plus', '14 Pro', '14 Pro Max', '15', '15 Plus', '15 Pro', '15 Pro Max', '16e', '16', '16 Plus', '16 Pro', '16 Pro Max', '17', '17 Pro', '17 Pro Max', 'Air']],
  ['Samsung', 'Galaxy', ['S5', 'S6', 'S6 edge', 'S7', 'S7 edge', 'S8', 'S8+', 'S9', 'S9+', 'S10e', 'S10', 'S10+', 'S20', 'S20+', 'S20 Ultra', 'S20 FE', 'S21', 'S21+', 'S21 Ultra', 'S21 FE', 'S22', 'S22+', 'S22 Ultra', 'S23', 'S23+', 'S23 Ultra', 'S23 FE', 'S24', 'S24+', 'S24 Ultra', 'S24 FE', 'S25', 'S25+', 'S25 Ultra', 'S25 Edge',
    'Note 4', 'Note 5', 'Note 8', 'Note 9', 'Note 10', 'Note 10+', 'Note 20', 'Note 20 Ultra',
    'Z Fold', 'Z Fold2', 'Z Fold3', 'Z Fold4', 'Z Fold5', 'Z Fold6', 'Z Flip', 'Z Flip3', 'Z Flip4', 'Z Flip5', 'Z Flip6',
    'A3 (2016)', 'A5 (2016)', 'A7 (2017)', 'A8 (2018)', 'A10', 'A10s', 'A11', 'A12', 'A13', 'A14', 'A15', 'A16', 'A17', 'A20', 'A20s', 'A21s', 'A22', 'A23', 'A24', 'A25', 'A30', 'A30s', 'A31', 'A32', 'A33', 'A34', 'A35', 'A36', 'A50', 'A50s', 'A51', 'A52', 'A52s', 'A53', 'A54', 'A55', 'A56', 'A70', 'A71', 'A72', 'A73', 'A04', 'A04s', 'A05', 'A05s', 'A06', 'A03', 'A03s', 'A02', 'A02s', 'A01',
    'M01', 'M02', 'M10', 'M11', 'M12', 'M13', 'M14', 'M15', 'M20', 'M21', 'M30', 'M30s', 'M31', 'M32', 'M33', 'M34', 'M51', 'M52', 'M53', 'M54', 'M55',
    'F12', 'F13', 'F14', 'F15', 'F22', 'F23', 'F34', 'F41', 'F52', 'F62',
    'J2', 'J3', 'J5', 'J7', 'J7 Pro', 'J2 Prime', 'J7 Prime', 'J4', 'J6', 'J8', 'On5', 'On7']],
  ['Xiaomi', '', ['Mi 4', 'Mi 5', 'Mi 6', 'Mi 8', 'Mi 9', 'Mi 9T', 'Mi 10', 'Mi 10T', 'Mi 10T Pro', 'Mi 11', 'Mi 11 Lite', 'Mi 11T', 'Mi A1', 'Mi A2', 'Mi A3', 'Mi Note 10', 'Mi Max 3', 'Mix 4',
    '11T', '11T Pro', '12', '12 Pro', '12T', '12T Pro', '13', '13 Pro', '13T', '13T Pro', '14', '14 Ultra', '14T', '14T Pro', '15', '15 Ultra', '15T', '15T Pro']],
  ['Xiaomi', 'Redmi', ['2', '3', '3S', '4', '4A', '4X', '5', '5A', '5 Plus', '6', '6A', '6 Pro', '7', '7A', '8', '8A', '9', '9A', '9C', '9T', '10', '10A', '10C', '12', '12C', '13', '13C', 'A1', 'A2', 'A3', 'Go',
    'Note 4', 'Note 5', 'Note 6 Pro', 'Note 7', 'Note 8', 'Note 8 Pro', 'Note 9', 'Note 9 Pro', 'Note 10', 'Note 10 Pro', 'Note 11', 'Note 11 Pro', 'Note 12', 'Note 12 Pro', 'Note 12 Pro+', 'Note 13', 'Note 13 Pro', 'Note 13 Pro+', 'Note 14', 'Note 14 Pro', 'Note 14 Pro+', 'K20', 'K30', 'K40', 'K50']],
  ['Xiaomi', 'POCO', ['F1', 'F2 Pro', 'F3', 'F4', 'F5', 'F5 Pro', 'F6', 'F6 Pro', 'F7', 'X2', 'X3', 'X3 NFC', 'X3 Pro', 'X4 Pro', 'X5', 'X5 Pro', 'X6', 'X6 Pro', 'X7', 'X7 Pro', 'M2', 'M3', 'M4', 'M4 Pro', 'M5', 'M5s', 'M6', 'M6 Pro', 'M7', 'C40', 'C50', 'C55', 'C65', 'C75']],
  ['Oppo', '', ['A3s', 'A5', 'A5s', 'A7', 'A9', 'A12', 'A15', 'A16', 'A17', 'A18', 'A31', 'A38', 'A52', 'A53', 'A54', 'A57', 'A58', 'A74', 'A76', 'A77', 'A78', 'A79', 'A95', 'A96', 'F1s', 'F5', 'F7', 'F9', 'F11', 'F11 Pro', 'F15', 'F17', 'F19', 'F21 Pro', 'F23',
    'Reno', 'Reno2', 'Reno3', 'Reno4', 'Reno4 Pro', 'Reno5', 'Reno5 Pro', 'Reno6', 'Reno6 Pro', 'Reno7', 'Reno7 Pro', 'Reno8', 'Reno8 Pro', 'Reno8 T', 'Reno10', 'Reno10 Pro', 'Reno10 Pro+', 'Reno11', 'Reno11 Pro', 'Reno12', 'Reno12 Pro', 'Reno13', 'Reno13 Pro',
    'Find X', 'Find X2', 'Find X2 Pro', 'Find X3', 'Find X3 Pro', 'Find X5', 'Find X5 Pro', 'Find X6', 'Find X6 Pro', 'Find X7', 'Find X7 Ultra', 'Find X8', 'Find X8 Pro', 'Find N2 Flip', 'Find N3', 'Find N3 Flip']],
  ['Vivo', '', ['V5', 'V5 Plus', 'V7', 'V7+', 'V9', 'V11', 'V11 Pro', 'V15', 'V15 Pro', 'V17', 'V17 Pro', 'V19', 'V20', 'V20 Pro', 'V21', 'V21e', 'V23', 'V23e', 'V25', 'V25e', 'V27', 'V27 Pro', 'V29', 'V29 Pro', 'V29e', 'V30', 'V30 Pro', 'V30e', 'V40', 'V40 Pro', 'V40e', 'V50', 'V50e',
    'Y11', 'Y12', 'Y12s', 'Y15', 'Y17', 'Y20', 'Y20i', 'Y20s', 'Y21', 'Y21s', 'Y22', 'Y22s', 'Y27', 'Y28', 'Y30', 'Y33s', 'Y35', 'Y36', 'Y51', 'Y53s', 'Y55', 'Y56', 'Y69', 'Y71', 'Y81', 'Y91', 'Y93', 'Y95', 'Y02', 'Y02s', 'Y03', 'Y16', 'Y18', 'Y19',
    'X50', 'X50 Pro', 'X60', 'X60 Pro', 'X70 Pro', 'X80', 'X80 Pro', 'X90', 'X90 Pro', 'X100', 'X100 Pro', 'X200', 'X200 Pro', 'T1', 'T1 5G', 'T2', 'T2x', 'T3', 'T3x', 'T3 Ultra']],
  ['Realme', '', ['1', '2', '2 Pro', '3', '3 Pro', '3i', '5', '5 Pro', '5i', '5s', '6', '6 Pro', '6i', '7', '7 Pro', '7i', '8', '8 Pro', '8i', '9', '9 Pro', '9 Pro+', '9i', '10', '10 Pro', '10 Pro+', '11', '11 Pro', '11 Pro+', '12', '12 Pro', '12 Pro+', '12+', '13', '13 Pro', '13 Pro+', '13+', '14 Pro', '14 Pro+',
    'C1', 'C2', 'C3', 'C11', 'C12', 'C15', 'C17', 'C20', 'C21', 'C21Y', 'C25', 'C25s', 'C30', 'C31', 'C33', 'C35', 'C51', 'C53', 'C55', 'C61', 'C63', 'C65', 'C67', 'C71', 'C75',
    'Narzo 10', 'Narzo 20', 'Narzo 30', 'Narzo 50', 'Narzo 50A', 'Narzo 60', 'Narzo 60 Pro', 'Narzo 70', 'Narzo 70 Pro', 'Narzo N53', 'Narzo N55',
    'GT', 'GT Neo 2', 'GT Neo 3', 'GT Neo 5', 'GT 2 Pro', 'GT 3', 'GT 5', 'GT 5 Pro', 'GT 6', 'GT 7 Pro']],
  ['Huawei', '', ['P8', 'P8 Lite', 'P9', 'P9 Lite', 'P10', 'P10 Lite', 'P20', 'P20 Lite', 'P20 Pro', 'P30', 'P30 Lite', 'P30 Pro', 'P40', 'P40 Lite', 'P40 Pro', 'P50', 'P50 Pro', 'P60', 'P60 Pro', 'Pura 70', 'Pura 70 Pro', 'Pura 70 Ultra',
    'Mate 8', 'Mate 9', 'Mate 10', 'Mate 10 Lite', 'Mate 10 Pro', 'Mate 20', 'Mate 20 Lite', 'Mate 20 Pro', 'Mate 30', 'Mate 30 Pro', 'Mate 40 Pro', 'Mate 50', 'Mate 50 Pro', 'Mate 60', 'Mate 60 Pro', 'Mate X', 'Mate Xs', 'Mate X2', 'Mate X3',
    'Nova 3', 'Nova 3i', 'Nova 5T', 'Nova 7', 'Nova 7i', 'Nova 8', 'Nova 9', 'Nova 10', 'Nova 11', 'Nova 12',
    'Y5 (2019)', 'Y6 (2019)', 'Y6p', 'Y7 (2019)', 'Y7 Prime', 'Y7p', 'Y9 (2019)', 'Y9 Prime (2019)', 'Y9a', 'Y9s', 'Y5p', 'Y8p']],
  ['Honor', '', ['6X', '7X', '8', '8X', '9', '9 Lite', '9X', '10', '10 Lite', '20', '20 Lite', '20 Pro', 'View 20', '30', '50', '50 Lite', '70', '90', '90 Lite', 'Magic4 Pro', 'Magic5 Pro', 'Magic6 Pro', 'Magic V2',
    'X5', 'X6', 'X6a', 'X7', 'X7a', 'X8', 'X8a', 'X8b', 'X9', 'X9a', 'X9b', 'Play 7T', 'Play 8T', '200', '200 Pro', '200 Lite']],
  ['Google', 'Pixel', ['', '2', '2 XL', '3', '3 XL', '3a', '3a XL', '4', '4 XL', '4a', '4a (5G)', '5', '5a', '6', '6 Pro', '6a', '7', '7 Pro', '7a', 'Fold', '8', '8 Pro', '8a', '9', '9 Pro', '9 Pro XL', '9 Pro Fold', '9a']],
  ['OnePlus', '', ['One', '2', '3', '3T', '5', '5T', '6', '6T', '7', '7 Pro', '7T', '7T Pro', '8', '8 Pro', '8T', '9', '9 Pro', '9R', '9RT', '10 Pro', '10T', '10R', '11', '11R', '12', '12R', '13', '13R', 'Open',
    'Nord', 'Nord 2', 'Nord 2T', 'Nord 3', 'Nord 4', 'Nord CE', 'Nord CE 2', 'Nord CE 2 Lite', 'Nord CE 3', 'Nord CE 3 Lite', 'Nord CE 4', 'Nord CE 4 Lite', 'Nord N10', 'Nord N20', 'Nord N30']],
  ['Nokia', '', ['1', '2', '3', '3.1', '3.2', '3.4', '4.2', '5', '5.1', '5.3', '5.4', '6', '6.1', '6.2', '7', '7.1', '7.2', '7 Plus', '8', '8.1', '8.3', '9 PureView', 'C01 Plus', 'C1', 'C2', 'C3', 'C10', 'C12', 'C20', 'C21', 'C22', 'C30', 'C31', 'C32', 'G10', 'G11', 'G20', 'G21', 'G22', 'G42', 'G50', 'X10', 'X20', 'X30', 'XR20', '105', '106', '110', '130', '150', '216', '225', '230', '3310', '8110 4G', '2660 Flip']],
  ['Motorola', '', ['Moto G', 'Moto G (2nd gen)', 'Moto G (3rd gen)', 'Moto G4', 'Moto G4 Plus', 'Moto G5', 'Moto G5 Plus', 'Moto G5S', 'Moto G6', 'Moto G6 Plus', 'Moto G7', 'Moto G7 Power', 'Moto G7 Plus', 'Moto G8', 'Moto G8 Plus', 'Moto G8 Power', 'Moto G9 Play', 'Moto G9 Plus', 'Moto G9 Power', 'Moto G10', 'Moto G20', 'Moto G30', 'Moto G31', 'Moto G32', 'Moto G42', 'Moto G52', 'Moto G53', 'Moto G54', 'Moto G62', 'Moto G72', 'Moto G73', 'Moto G84', 'Moto G14', 'Moto G24', 'Moto G34', 'Moto G04', 'Moto G05', 'Moto G15', 'Moto G Power', 'Moto G Stylus', 'Moto G Pure',
    'Moto E4', 'Moto E5', 'Moto E6', 'Moto E7', 'Moto E7 Power', 'Moto E13', 'Moto E20', 'Moto E22', 'Moto E32', 'Moto E40',
    'Moto X', 'Moto X Play', 'Moto X Style', 'Moto X4', 'Moto Z', 'Moto Z Play', 'Moto Z2 Play', 'Moto Z3',
    'Edge', 'Edge+', 'Edge 20', 'Edge 20 Pro', 'Edge 30', 'Edge 30 Pro', 'Edge 30 Ultra', 'Edge 40', 'Edge 40 Pro', 'Edge 50 Fusion', 'Edge 50 Pro', 'Edge 50 Ultra',
    'Razr', 'Razr 2019', 'Razr 5G', 'Razr 40', 'Razr 40 Ultra', 'Razr 50', 'Razr 50 Ultra', 'One Action', 'One Fusion', 'One Vision']],
  ['Infinix', '', ['Hot 4', 'Hot 5', 'Hot 6', 'Hot 6 Pro', 'Hot 7', 'Hot 8', 'Hot 9', 'Hot 9 Play', 'Hot 10', 'Hot 10 Lite', 'Hot 10 Play', 'Hot 10S', 'Hot 11', 'Hot 11S', 'Hot 12', 'Hot 12 Play', 'Hot 20', 'Hot 20i', 'Hot 20S', 'Hot 30', 'Hot 30i', 'Hot 30 Play', 'Hot 40', 'Hot 40i', 'Hot 40 Pro', 'Hot 50', 'Hot 50i',
    'Note 7', 'Note 8', 'Note 10', 'Note 10 Pro', 'Note 11', 'Note 11 Pro', 'Note 12', 'Note 12 Pro', 'Note 30', 'Note 30 Pro', 'Note 40', 'Note 40 Pro', 'Smart 4', 'Smart 5', 'Smart 6', 'Smart 6 Plus', 'Smart 7', 'Smart 8', 'Smart 8 Pro', 'Smart 9',
    'Zero 8', 'Zero X', 'Zero 20', 'Zero 30', 'Zero 40', 'Zero Ultra', 'GT 10 Pro', 'GT 20 Pro']],
  ['Tecno', '', ['Camon 11', 'Camon 12', 'Camon 15', 'Camon 16', 'Camon 17', 'Camon 18', 'Camon 19', 'Camon 19 Pro', 'Camon 20', 'Camon 20 Pro', 'Camon 30', 'Camon 30 Pro', 'Camon 40 Pro',
    'Spark 4', 'Spark 5', 'Spark 6', 'Spark 7', 'Spark 8', 'Spark 8C', 'Spark 8 Pro', 'Spark 9', 'Spark 10', 'Spark 10 Pro', 'Spark 10C', 'Spark 20', 'Spark 20 Pro', 'Spark 20C', 'Spark 30', 'Spark Go 2023', 'Spark Go 2024',
    'Pova', 'Pova 2', 'Pova 3', 'Pova 4', 'Pova 4 Pro', 'Pova 5', 'Pova 5 Pro', 'Pova 6', 'Pova 6 Pro', 'Phantom X', 'Phantom X2', 'Phantom V Fold', 'Pop 5', 'Pop 6', 'Pop 7', 'Pop 8']],
  ['itel', '', ['A27', 'A33', 'A48', 'A49', 'A56', 'A58', 'A60', 'A60s', 'A70', 'P33', 'P36', 'P37', 'P40', 'P55', 'P55+', 'S23', 'S23+', 'S24', 'Vista Q', 'it2160', 'it5026', 'it5606', 'Power 50']],
  ['Sony', 'Xperia', ['Z3', 'Z3 Compact', 'Z5', 'Z5 Compact', 'Z5 Premium', 'X', 'X Compact', 'XA', 'XA1', 'XA2', 'XZ', 'XZ1', 'XZ2', 'XZ3', 'L1', 'L2', 'L3', '1', '1 II', '1 III', '1 IV', '1 V', '1 VI', '5', '5 II', '5 III', '5 IV', '5 V', '10', '10 II', '10 III', '10 IV', '10 V', '10 VI']],
  ['Nothing', 'Phone', ['(1)', '(2)', '(2a)', '(2a) Plus', '(3a)', '(3a) Pro']],
  ['CMF by Nothing', 'Phone', ['1', '2 Pro']],
  ['Asus', '', ['ROG Phone', 'ROG Phone II', 'ROG Phone 3', 'ROG Phone 5', 'ROG Phone 5s', 'ROG Phone 6', 'ROG Phone 6 Pro', 'ROG Phone 7', 'ROG Phone 7 Ultimate', 'ROG Phone 8', 'ROG Phone 8 Pro', 'ROG Phone 9', 'ROG Phone 9 Pro',
    'Zenfone 2', 'Zenfone 3', 'Zenfone 4', 'Zenfone 5', 'Zenfone 5Z', 'Zenfone 6', 'Zenfone 7', 'Zenfone 7 Pro', 'Zenfone 8', 'Zenfone 8 Flip', 'Zenfone 9', 'Zenfone 10', 'Zenfone 11 Ultra', 'Zenfone Max Pro M1', 'Zenfone Max Pro M2', 'Zenfone Max M1', 'Zenfone Max M2']],
  ['Lenovo', '', ['K6 Power', 'K8 Note', 'K9', 'K10 Note', 'Z5', 'Z6 Pro', 'Legion Phone Duel', 'Legion Phone Duel 2', 'Vibe K5', 'Vibe K5 Plus', 'Vibe P1', 'Vibe Shot', 'A6 Note']],
  ['ZTE', '', ['Blade A3', 'Blade A5', 'Blade A7', 'Blade A31', 'Blade A51', 'Blade A52', 'Blade A53', 'Blade A72', 'Blade V10', 'Blade V30', 'Blade V40', 'Blade V50', 'Blade V50 Design', 'Blade V60', 'Axon 7', 'Axon 10 Pro', 'Axon 20 5G', 'Axon 30', 'Axon 40 Ultra', 'Axon 50 Ultra', 'Nubia Z17', 'Nubia Red Magic 5G', 'Nubia Red Magic 6', 'Nubia Red Magic 7', 'Nubia Red Magic 8 Pro', 'Nubia Red Magic 9 Pro']],
];

export const MODEL_BRAND = new Map();
const build = () => {
  const seen = new Set();
  const list = [];
  for (const [brand, line, models] of GROUPS) {
    for (const model of models) {
      const name = [brand, line, model].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
      const key = name.toLowerCase();
      if (!seen.has(key)) { seen.add(key); list.push(name); MODEL_BRAND.set(name, brand); }
    }
  }
  return list;
};

export const PHONE_MODELS = build();
