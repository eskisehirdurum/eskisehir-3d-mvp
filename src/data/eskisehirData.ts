export type ProjectType = 'residence' | 'villa' | 'mixed' | 'towers';

export interface ProjectInfo {
  id: string;
  name: string;
  developer: string;
  district: string;
  districtShort: string;
  adaParsel: string;
  status: 'İnşaat Başladı' | 'Ön Satışta' | 'Kaba İnşaat' | 'Teslime Hazır';
  delivery: string;
  startPrice: number;
  unitSummary: string;
  availableUnits: number;
  totalUnits: number;
  sourcePipeline: string;
  modelType: ProjectType;
  coords: [number, number]; // [lng, lat]
  bearing: number; // building yaw in degrees
  camera: {
    zoom: number;
    pitch: number;
    bearing: number;
  };
  parcelPolygon: [number, number][]; // closed GeoJSON ring
  accentColor: string;
  distances: { label: string; value: string }[];
  hasFullPhotorealDemo: boolean;
}

export interface DistrictPreset {
  id: string;
  label: string;
  subtitle: string;
  center: [number, number];
  zoom: number;
  pitch: number;
  bearing: number;
  kfeGrowth: string;
}

export interface PoiItem {
  id: string;
  name: string;
  category: 'landmark' | 'tram' | 'edu_health' | 'park' | 'ev';
  coords: [number, number];
  detail: string;
  photo?: string;
}

export interface FacadeUnit {
  id: string;
  no: number;
  floor: number;
  floorLabel: string;
  title: string;
  type: '3+1' | '4+1' | 'Ticari';
  area: string;
  netM2: number;
  facing: string;
  balcony: string;
  price: number;
  status: 'available' | 'reserved' | 'sold';
  pts: string;
}

export const ESKISEHIR_CENTER: [number, number] = [30.5065, 39.7785];

export const DISTRICT_PRESETS: DistrictPreset[] = [
  {
    id: 'city',
    label: 'Tüm Eskişehir',
    subtitle: 'Tüm Şehir · Tepebaşı & Odunpazarı · ESTRAM',
    center: [30.514, 39.770],
    zoom: 12.15,
    pitch: 46,
    bearing: -10,
    kfeGrowth: 'TR41 · +%22,4',
  },
  {
    id: 'batikent',
    label: 'Batıkent · Uluönder',
    subtitle: 'Tepebaşı Yeni Gelişim & ESTRAM Aksı',
    center: [30.4842, 39.7888],
    zoom: 17.35,
    pitch: 62,
    bearing: -24,
    kfeGrowth: '+%24,6 yıllık',
  },
  {
    id: 'hosnudiye',
    label: 'Hoşnudiye · Espark',
    subtitle: 'Merkez Rezidans & Ticari Aks',
    center: [30.5094, 39.7819],
    zoom: 17.15,
    pitch: 60,
    bearing: 18,
    kfeGrowth: '+%21,8 yıllık',
  },
  {
    id: 'sogutonu',
    label: 'Söğütönü',
    subtitle: 'Müstakil Villa & Bahçeli Konut',
    center: [30.4562, 39.7745],
    zoom: 17.0,
    pitch: 58,
    bearing: -42,
    kfeGrowth: '+%28,2 yıllık',
  },
  {
    id: 'vadisehir',
    label: 'Vadişehir',
    subtitle: 'Odunpazarı Modern Toplu Konut',
    center: [30.5685, 39.7495],
    zoom: 16.9,
    pitch: 60,
    bearing: 32,
    kfeGrowth: '+%23,1 yıllık',
  },
];

// Helper to create rotated rectangular parcel around [lng, lat]
function makeParcel(
  lng: number,
  lat: number,
  halfWidthMeters: number,
  halfDepthMeters: number,
  angleDeg: number
): [number, number][] {
  const rad = (angleDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  const mPerDegLat = 111320;
  const mPerDegLng = 111320 * Math.cos((lat * Math.PI) / 180);

  const corners: [number, number][] = [
    [-halfWidthMeters, -halfDepthMeters],
    [halfWidthMeters, -halfDepthMeters],
    [halfWidthMeters, halfDepthMeters],
    [-halfWidthMeters, halfDepthMeters],
    [-halfWidthMeters, -halfDepthMeters],
  ];

  return corners.map(([x, y]) => {
    const rx = x * cosA - y * sinA;
    const ry = x * sinA + y * cosA;
    return [lng + rx / mPerDegLng, lat + ry / mPerDegLat];
  });
}

export const PROJECTS: ProjectInfo[] = [
  {
    id: 'porsuk-vadi',
    name: 'Porsuk Vadi Rezidans',
    developer: 'Vadi Yapı Mimarlık',
    district: 'Batıkent · Uluönder Aksı · Tepebaşı / Eskişehir',
    districtShort: 'Batıkent',
    adaParsel: 'Ada 14208 / Parsel 4',
    status: 'İnşaat Başladı',
    delivery: 'Q4 2027',
    startPrice: 6450000,
    unitSummary: '3+1, 4+1 Teras, Zemin Ticari',
    availableUnits: 11,
    totalUnits: 16,
    sourcePipeline: 'Revit + 3ds Max / Corona + Drone 360°',
    modelType: 'residence',
    coords: [30.4842, 39.7888],
    bearing: 14,
    camera: { zoom: 17.45, pitch: 63, bearing: -24 },
    parcelPolygon: makeParcel(30.4842, 39.7888, 34, 24, 14),
    accentColor: '#f59e0b',
    distances: [
      { label: 'ESTRAM Uluönder / Batıkent Durağı', value: '2 dk yürüme · 110 m' },
      { label: 'Sazova Kültür Parkı', value: '5 dk araç · 2.4 km' },
      { label: 'Anadolu Üniversitesi', value: '4 dk araç · 2.1 km' },
      { label: 'Espark AVM & YHT Garı', value: '7 dk araç · 3.1 km' },
    ],
    hasFullPhotorealDemo: true,
  },
  {
    id: 'hosnudiye-avlu',
    name: 'Hoşnudiye Park Avlu',
    developer: 'Anadolu Kentsel Gelişim',
    district: 'Hoşnudiye Mah. · Tepebaşı / Eskişehir',
    districtShort: 'Hoşnudiye',
    adaParsel: 'Ada 10845 / Parsel 9',
    status: 'Kaba İnşaat',
    delivery: 'Q2 2027',
    startPrice: 7890000,
    unitSummary: '2+1, 3+1 Rezidans & Cadde Mağaza',
    availableUnits: 8,
    totalUnits: 24,
    sourcePipeline: '3ds Max / V-Ray + DWG BIM',
    modelType: 'mixed',
    coords: [30.5094, 39.7819],
    bearing: -12,
    camera: { zoom: 17.55, pitch: 62, bearing: 22 },
    parcelPolygon: makeParcel(30.5094, 39.7819, 36, 26, -12),
    accentColor: '#38bdf8',
    distances: [
      { label: 'Espark AVM & Cassaba', value: '2 dk yürüme · 150 m' },
      { label: 'ESTRAM Bağlar / Espark', value: '2 dk yürüme · 170 m' },
      { label: 'Eskişehir YHT Garı', value: '4 dk yürüme · 480 m' },
      { label: 'Porsuk Adalar', value: '7 dk yürüme · 650 m' },
    ],
    hasFullPhotorealDemo: true,
  },
  {
    id: 'sogutonu-terra',
    name: 'Söğütönü Terra Villaları',
    developer: 'Eskişehir Premium Konut',
    district: 'Söğütönü Mah. · Tepebaşı / Eskişehir',
    districtShort: 'Söğütönü',
    adaParsel: 'Ada 21940 / Parsel 12',
    status: 'Ön Satışta',
    delivery: 'Q3 2027',
    startPrice: 14900000,
    unitSummary: '5+1 Müstakil Havuzlu Villa (4 Adet)',
    availableUnits: 3,
    totalUnits: 4,
    sourcePipeline: 'Revit + Lumion / 3ds Max',
    modelType: 'villa',
    coords: [30.4562, 39.7745],
    bearing: 8,
    camera: { zoom: 17.5, pitch: 60, bearing: -40 },
    parcelPolygon: makeParcel(30.4562, 39.7745, 44, 32, 8),
    accentColor: '#10b981',
    distances: [
      { label: 'Söğütönü Sosyal Tesis & Park', value: '3 dk yürüme · 280 m' },
      { label: 'Sazova Bilim Parkı', value: '6 dk araç · 3.1 km' },
      { label: 'ESOGÜ & Tıp Fakültesi', value: '9 dk araç · 5.4 km' },
      { label: 'Eskişehir Çevre Yolu', value: '4 dk araç · 2.1 km' },
    ],
    hasFullPhotorealDemo: true,
  },
  {
    id: 'vadisehir-panorama',
    name: 'Vadişehir Panorama Kuleleri',
    developer: 'Odunpazarı Yapı A.Ş.',
    district: 'Vadişehir Mah. · Odunpazarı / Eskişehir',
    districtShort: 'Vadişehir',
    adaParsel: 'Ada 18712 / Parsel 6',
    status: 'İnşaat Başladı',
    delivery: 'Q1 2028',
    startPrice: 5950000,
    unitSummary: '3+1, 4+1 Panoramik Şehir Manzaralı',
    availableUnits: 19,
    totalUnits: 36,
    sourcePipeline: 'Revit + Corona 360° + Drone',
    modelType: 'towers',
    coords: [30.5685, 39.7495],
    bearing: -24,
    camera: { zoom: 17.4, pitch: 62, bearing: 35 },
    parcelPolygon: makeParcel(30.5685, 39.7495, 42, 28, -24),
    accentColor: '#a855f7',
    distances: [
      { label: 'Eskişehir Şehir Hastanesi', value: '4 dk araç · 1.4 km' },
      { label: 'ESTRAM Şehir Hastanesi Hattı', value: '5 dk yürüme · 380 m' },
      { label: 'Odunpazarı Evleri & OMM', value: '9 dk araç · 4.6 km' },
      { label: 'Kentpark', value: '8 dk araç · 3.9 km' },
    ],
    hasFullPhotorealDemo: true,
  },
];

// Real Eskişehir ESTRAM Tramway Corridors (approximate real-world centerlines)
export const ESTRAM_LINES_GEOJSON: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'ESTRAM Batıkent – Espark – Çarşı – Otogar Hattı' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [30.4712, 39.7848],
          [30.4835, 39.7832],
          [30.4882, 39.7824],
          [30.4958, 39.7834],
          [30.5038, 39.7826],
          [30.5112, 39.7805],
          [30.5162, 39.7764],
          [30.5222, 39.7752],
          [30.5315, 39.7758],
          [30.5442, 39.7765],
          [30.5565, 39.7768],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'ESTRAM ESOGÜ – Çarşı – Şehir Hastanesi Hattı' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [30.4885, 39.7495],
          [30.4978, 39.7568],
          [30.5062, 39.7634],
          [30.5142, 39.7695],
          [30.5222, 39.7752],
          [30.5345, 39.7685],
          [30.5482, 39.7615],
          [30.5625, 39.7538],
          [30.5762, 39.7458],
        ],
      },
    },
  ],
};

export const ESKISEHIR_POIS: PoiItem[] = [
  // Simge Yapılar (Landmarks with real photographs!)
  { id: 'omm', name: 'Odunpazarı Modern Müze (OMM)', category: 'landmark', coords: [30.5247, 39.7634], detail: 'Kengo Kuma imzalı, üst üste kurgulanmış ahşap mimari simge müze', photo: 'landmarks/omm.jpg' },
  { id: 'sazova', name: 'Sazova Bilim Kültür Parkı', category: 'park', coords: [30.4765, 39.7662], detail: 'Masal Şatosu, korsan gemisi, gölet ve 400.000 m² yeşil alan', photo: 'landmarks/sazova.jpg' },
  { id: 'adalar', name: 'Porsuk Çayı & Adalar', category: 'landmark', coords: [30.522, 39.7768], detail: 'Eskişehir’in kalbi: gondol turları, kafe ve yürüyüş aksı', photo: 'landmarks/porsuk.jpg' },
  { id: 'odunpazari', name: 'Tarihi Odunpazarı Evleri', category: 'landmark', coords: [30.5256, 39.7646], detail: 'UNESCO geçici miras listesindeki tarihi Osmanlı ahşap konakları', photo: 'landmarks/odunpazari.jpg' },
  { id: 'espark', name: 'Espark AVM & Bağlar', category: 'landmark', coords: [30.5112, 39.7815], detail: 'Şehrin en yoğun alışveriş, gastronomi ve yaşam merkezi', photo: 'landmarks/espark.jpg' },
  { id: 'yht', name: 'Eskişehir YHT Garı', category: 'landmark', coords: [30.515, 39.7777], detail: 'Ankara 1.5 sa · İstanbul 2.5 sa Yüksek Hızlı Tren bağlantısı', photo: 'landmarks/yht.jpg' },
  { id: 'kentpark', name: 'Kentpark', category: 'park', coords: [30.5528, 39.7732], detail: 'Yapay plaj ve Porsuk kenarı rekreasyon alanı', photo: 'landmarks/porsuk.jpg' },
  // Üniversite & Hastane
  { id: 'anadolu', name: 'Anadolu Üniversitesi', category: 'edu_health', coords: [30.5015, 39.7918], detail: 'Yunus Emre Kampüsü — Eskişehir’in köklü üniversite kampüsü', photo: 'landmarks/anadolu.jpg' },
  { id: 'esogu', name: 'ESOGÜ & Tıp Fakültesi', category: 'edu_health', coords: [30.4889, 39.7495], detail: 'Meşelik Kampüsü & Araştırma Hastanesi' },
  { id: 'sehir-hastanesi', name: 'Eskişehir Şehir Hastanesi', category: 'edu_health', coords: [30.5774, 39.7445], detail: '1.081 yataklı bölge hastanesi' },
  { id: 'acibadem', name: 'Acıbadem Eskişehir', category: 'edu_health', coords: [30.5004, 39.7845], detail: 'Özel hastane · Tepebaşı' },
  // ESTRAM Durakları
  { id: 'tram-batikent', name: 'ESTRAM Batıkent / Uluönder', category: 'tram', coords: [30.4851, 39.7895], detail: '4 dk sefer sıklığı · Merkeze 11 dk', photo: 'landmarks/estram.jpg' },
  { id: 'tram-espark', name: 'ESTRAM Espark / Bağlar', category: 'tram', coords: [30.5105, 39.7808], detail: 'Merkez aktarma durağı', photo: 'landmarks/estram.jpg' },
  { id: 'tram-sehir', name: 'ESTRAM Şehir Hastanesi', category: 'tram', coords: [30.5715, 39.7478], detail: 'Vadişehir & Hastane bağlantısı', photo: 'landmarks/estram.jpg' },
  // EV Şarj
  { id: 'ev-batikent', name: 'ZES 180kW DC Şarj', category: 'ev', coords: [30.4895, 39.7834], detail: 'Ultra hızlı DC araç şarj istasyonu' },
  { id: 'ev-espark', name: 'Trugo 180kW DC Şarj', category: 'ev', coords: [30.5125, 39.7822], detail: 'Espark otopark hızlı şarj' },
];

export const FACADE_UNITS: FacadeUnit[] = [
  { id: 'u16', no: 16, floor: 6, floorLabel: '6. Kat (Teras)', title: '4+1 Panoramik Teras Daire', type: '4+1', area: '192 / 235 m²', netM2: 192, facing: 'Güney-Doğu-Batı', balcony: '42 m² Teras', price: 11450000, status: 'available', pts: '530,174 1150,206 1150,248 530,222' },
  { id: 'u14', no: 14, floor: 5, floorLabel: '5. Kat', title: '3+1 Güneybatı Köşe Daire', type: '3+1', area: '138 / 165 m²', netM2: 138, facing: 'Güney-Batı', balcony: '18 m²', price: 7150000, status: 'available', pts: '544,262 748,266 748,325 544,324' },
  { id: 'u15', no: 15, floor: 5, floorLabel: '5. Kat', title: '3+1 Park Cepheli Daire', type: '3+1', area: '132 / 158 m²', netM2: 132, facing: 'Güney', balcony: '16 m²', price: 6950000, status: 'reserved', pts: '866,269 1044,273 1044,331 866,329' },
  { id: 'u13', no: 13, floor: 5, floorLabel: '5. Kat', title: '3+1 Porsuk Manzaralı', type: '3+1', area: '128 / 152 m²', netM2: 128, facing: 'Güney-Doğu', balcony: '14 m²', price: 6850000, status: 'available', pts: '1124,276 1230,278 1230,332 1124,332' },
  { id: 'u11', no: 11, floor: 4, floorLabel: '4. Kat', title: '3+1 Güneybatı Köşe Daire', type: '3+1', area: '138 / 165 m²', netM2: 138, facing: 'Güney-Batı', balcony: '18 m²', price: 6950000, status: 'available', pts: '544,338 748,338 748,401 544,408' },
  { id: 'u12', no: 12, floor: 4, floorLabel: '4. Kat', title: '3+1 Park Cepheli Daire', type: '3+1', area: '132 / 158 m²', netM2: 132, facing: 'Güney', balcony: '16 m²', price: 6790000, status: 'sold', pts: '866,338 1044,338 1044,394 866,398' },
  { id: 'u10', no: 10, floor: 4, floorLabel: '4. Kat', title: '3+1 Porsuk Cepheli', type: '3+1', area: '128 / 152 m²', netM2: 128, facing: 'Güney-Doğu', balcony: '14 m²', price: 6690000, status: 'available', pts: '1124,339 1230,339 1230,391 1124,394' },
  { id: 'u8', no: 8, floor: 3, floorLabel: '3. Kat', title: '3+1 Güneybatı Köşe Daire', type: '3+1', area: '138 / 165 m²', netM2: 138, facing: 'Güney-Batı', balcony: '18 m²', price: 6750000, status: 'reserved', pts: '546,422 748,412 748,476 546,492' },
  { id: 'u9', no: 9, floor: 3, floorLabel: '3. Kat', title: '3+1 Park Cepheli Daire', type: '3+1', area: '132 / 158 m²', netM2: 132, facing: 'Güney', balcony: '16 m²', price: 6620000, status: 'available', pts: '866,408 1044,401 1044,458 866,467' },
  { id: 'u7', no: 7, floor: 3, floorLabel: '3. Kat', title: '3+1 Porsuk Cepheli', type: '3+1', area: '128 / 152 m²', netM2: 128, facing: 'Güney-Doğu', balcony: '14 m²', price: 6550000, status: 'sold', pts: '1124,401 1230,397 1230,449 1124,456' },
  { id: 'u5', no: 5, floor: 2, floorLabel: '2. Kat', title: '3+1 Güneybatı Köşe Daire', type: '3+1', area: '138 / 165 m²', netM2: 138, facing: 'Güney-Batı', balcony: '18 m²', price: 6580000, status: 'available', pts: '550,506 748,490 748,554 550,576' },
  { id: 'u6', no: 6, floor: 2, floorLabel: '2. Kat', title: '3+1 Park Cepheli Daire', type: '3+1', area: '132 / 158 m²', netM2: 132, facing: 'Güney', balcony: '16 m²', price: 6490000, status: 'available', pts: '866,478 1044,466 1044,521 866,536' },
  { id: 'u4', no: 4, floor: 2, floorLabel: '2. Kat', title: '3+1 Porsuk Cepheli', type: '3+1', area: '128 / 152 m²', netM2: 128, facing: 'Güney-Doğu', balcony: '14 m²', price: 6450000, status: 'available', pts: '1124,463 1230,455 1230,504 1124,517' },
  { id: 'u2', no: 2, floor: 1, floorLabel: '1. Kat', title: '3+1 Avlu Manzaralı Daire', type: '3+1', area: '138 / 165 m²', netM2: 138, facing: 'Güney-Batı', balcony: '18 m²', price: 6450000, status: 'sold', pts: '554,592 748,568 748,628 554,658' },
  { id: 'u3', no: 3, floor: 1, floorLabel: '1. Kat', title: '3+1 Cadde & Park Cepheli', type: '3+1', area: '132 / 158 m²', netM2: 132, facing: 'Güney', balcony: '16 m²', price: 6450000, status: 'available', pts: '866,548 1044,530 1044,583 866,605' },
  { id: 'u1', no: 1, floor: 0, floorLabel: 'Zemin Kat', title: 'Köşe Cadde Dükkan & Kafe', type: 'Ticari', area: '185 / 210 m²', netM2: 185, facing: 'Köşe Bulvar', balcony: '65 m² Bahçe', price: 14800000, status: 'available', pts: '575,686 855,634 855,738 595,798' },
];

export const INTERIOR_HOTSPOTS = [
  {
    id: 'kitchen',
    x: 28,
    y: 54,
    label: 'Ada Mutfak',
    title: 'Özel Tasarım Ada Mutfak (14 m²)',
    body: 'Mat kaşmir lake dolaplar, doğal ceviz kaplama ada, çizilmez kuvars tezgah ve 4’lü ankastre set standart teslimata dahildir.',
  },
  {
    id: 'living',
    x: 62,
    y: 62,
    label: 'Salon & Parke',
    title: 'Geniş Salon & Meşe Balıksırtı Zemin (34 m²)',
    body: '2.95 m net tavan yüksekliği, yerden ısıtma uyumlu 1. sınıf doğal meşe parke ve tam boy antrasit ısıcam sürgü sistemi.',
  },
  {
    id: 'smart',
    x: 82,
    y: 44,
    label: 'Akıllı Ev',
    title: 'KNX Akıllı Ev & İklimlendirme',
    body: 'Telefondan yerden ısıtma, motorlu panjur, aydınlatma senaryoları ve görüntülü diyafon kontrolü.',
  },
];

export function formatTRY(amount: number): string {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function createCircleGeoJSON(
  center: [number, number],
  radiusMeters: number,
  steps = 64
): GeoJSON.Feature<GeoJSON.Polygon> {
  const [lng, lat] = center;
  const mPerDegLat = 111320;
  const mPerDegLng = 111320 * Math.cos((lat * Math.PI) / 180);
  const coords: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    coords.push([
      lng + (Math.cos(theta) * radiusMeters) / mPerDegLng,
      lat + (Math.sin(theta) * radiusMeters) / mPerDegLat,
    ]);
  }
  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Polygon',
      coordinates: [coords],
    },
  };
}
