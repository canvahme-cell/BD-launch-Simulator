# নদীর রাজা (Nodir Raja)

বাংলাদেশের আসল নদীপথে সদরঘাটের লঞ্চ চালানোর 3D ব্রাউজার গেম। Three.js + TypeScript + Vite.

```bash
npm install
npm run dev       # খেলুন: http://localhost:5173
npm run build     # dist/ ফোল্ডার যেকোনো স্ট্যাটিক হোস্টে দেওয়া যায়
```

## মানচিত্র
নদী, চর, গাছপালা ও শহর ১:১ মাপে স্যাটেলাইট ডেটা থেকে নেওয়া; নৌপথ সেই পানির ওপর হিসাব করা; সেতু জরিপ করা অবস্থানে।

- ভূমি: © ESA WorldCover project / Contains modified Copernicus Sentinel data (2021), CC BY 4.0
- সেতু: © OpenStreetMap contributors (ODbL), Overture Maps Foundation (release 2026-12-16.0)
- হাতে করা সংশোধন (`tools/cover.py`): সদরঘাটে নোঙর করা লঞ্চ ও নদীর ওপরের সেতু ডেটায় "দালান" হিসেবে ছিল, সেগুলো পানি করা হয়েছে।
- ঘাটের অবস্থান আনুমানিক এবং নিকটতম পাড়ে বসানো। নদীর গভীরতার ডেটা নেই, তাই ডুবোচর নেই।

ডেটা আবার বানাতে একটি আলাদা কাজের ফোল্ডারে ক্রমানুসারে চালান: `tools/cover.py`, `tools/bridges.py 0 2`, `tools/bridges.py 1 2`, `tools/route.py`, `tools/pack.py . <repo>/public/geo`
(প্রয়োজন: `pip install rasterio numpy pillow scipy scikit-image pyarrow shapely`)

## লঞ্চ
`src/data.ts`-এ নাম ও রুট। `src: 'news'` মানে সংবাদে ওই রুটে নাম পাওয়া গেছে, `'known'` মানে প্রচলিত নাম, আলাদা করে যাচাই হয়নি। রং, মাপ, গতি ও দাম গেমের জন্য ধরা।
