# BKK Geospatial Intelligence

แพลตฟอร์มวิเคราะห์เมืองระดับ **50 เขตกรุงเทพมหานคร** ใช้ข้อมูลจริงจาก กทม., DOPA, กรมการขนส่งทางราง และ OpenStreetMap ผ่าน Python ETL, PostgreSQL/PostGIS, FastAPI และ React/TypeScript/MapLibre

[Built by Pattanachai Sawetbunchoed](https://aoojunhappyman.github.io/My-Profile/)

**เว็บไซต์:** [bkkgeo.vercel.app](https://bkkgeo.vercel.app/) · **ตรวจฐานข้อมูล:** [/api/health](https://bkkgeo.vercel.app/api/health)

## สถานะการเผยแพร่

- Deploy ขึ้น Production บน Vercel แล้ว และตั้งโดเมน `bkkgeo.vercel.app` พร้อม redirect จาก `bkk-geospatial-intelligence.vercel.app`
- ฐานข้อมูลอยู่บน Neon PostgreSQL/PostGIS ภูมิภาค Singapore นำเข้าข้อมูลครบ 50 เขต และตรวจยอดประชากรรวม 5,422,568 คนแล้ว
- API ใช้บัญชี `bkk_api` แยกจากบัญชีนำเข้าข้อมูล มีสิทธิ์อ่านตารางและตั้ง `default_transaction_read_only=on` ตรวจแล้วว่าไม่มีสิทธิ์เขียนตาราง `district` หรือสิทธิ์ superuser/สร้างฐานข้อมูล/สร้าง role
- ใช้ Vercel Hobby และ Neon Free โดย ETL รันจากเครื่องผู้ดูแล ส่วนเว็บและ API อ่านข้อมูลที่นำเข้าไว้

สถานะข้างต้นอ้างอิงการตั้งค่าและผลตรวจเมื่อ 7 พฤศจิกายน 2569 การ deploy สำเร็จยืนยันว่า build ผ่าน แต่ยังต้องตรวจ API และการแสดงข้อมูลบนโดเมนจริงตามขั้นตอนใน [คู่มือ Vercel + Neon](deploy/VERCEL.md)

![Overview](docs/screenshots/overview.png)

ค้นหาเขตจากทุกหน้าด้วย `Ctrl+K` หรือ `⌘K` แล้วพิมพ์ชื่อไทย ชื่ออังกฤษ หรือรหัสเขต เลือกผลลัพธ์เพื่อเปิดแผนที่และค่าอ้างอิง กทม. การเลือกเขตนอกโซนจะยกเลิกตัวกรองโซน โดยเก็บชุดเปรียบเทียบไว้

หน้า Overview ใช้แถบด้านบนเพื่อไปยังแผนที่ กราฟ ตาราง หรืออันดับ ตัวกรองโซนใช้ร่วมกันทั้งหน้า ตัวชี้วัดมีผลกับแผนที่ ตาราง และอันดับ ส่วนกราฟกระจายเปรียบเทียบความหนาแน่นกับพื้นที่ใกล้รถไฟฟ้าเสมอ

กราฟแท่งเล็กในการ์ดสรุปเรียงค่ารายเขตจากน้อยไปมากและแสดงค่าเฉลี่ยของแต่ละกลุ่ม แกนแนวนอนไม่ใช่เวลา ความหนาแน่นบนการ์ดคำนวณจากประชากรรวมหารด้วยพื้นที่รวมของเขตที่เลือก ส่วนเส้นประในกราฟกระจายใช้ค่าเฉลี่ยรายเขตแบบไม่ถ่วงน้ำหนักของทั้งเมือง

## ใช้งานอะไรได้

- Overview: แผนที่ choropleth ครบ 50 เขต สลับ 8 ตัวชี้วัด พร้อมอันดับคำนวณจากฐานข้อมูล
- District Explorer: ค้นหาและสำรวจเขตผ่านแผนที่และตาราง
- District Profile: ประชากร กลุ่มอายุ การเดินทาง ศูนย์สุขภาพ และจุดปัญหาน้ำท่วมรายเขต
- District Compare: เปรียบเทียบ 2–4 เขตผ่านกราฟและค่าจริง
- Data Explorer: ดูแหล่งที่มา ช่วงข้อมูล วันที่นำเข้า checksum วิธีคำนวณ และดาวน์โหลดตาราง CSV

เพิ่มเติมรายหน้า: Overview เลือก 6 กลุ่มเขตของ กทม. และสลับ Top/Bottom 5; Explorer จัดเรียงทุกคอลัมน์และส่งออก CSV ตามตัวกรอง/ลำดับตาราง; Profile มีค่าอ้างอิง กทม. พร้อมสูตร พีระมิดชาย–หญิงตามอายุจริง และคลิกสถานี/ศูนย์สุขภาพเพื่อเลื่อนแผนที่ไปยังจุดนั้น

เมื่ออัปเดต schema หรือข้อมูล ให้รัน `python data-pipeline/pipeline.py` ด้วยบัญชีนำเข้าข้อมูล แล้วเริ่ม API ใหม่ตามสภาพแวดล้อมที่ใช้ Frontend ใช้ฟอนต์ Manrope และ IBM Plex Sans Thai จากไฟล์ที่ bundle ในแอป ไม่เรียก Google Fonts ตอนเปิดหน้า ใบอนุญาตอยู่ใน `frontend/public/licenses/`

### วิเคราะห์หลายเขตในหน้า Overview

กด **ดูพร้อมกัน** เพื่อเปิดแผนที่คู่กับกราฟและตารางด้านล่าง ชี้เขตบนแผนที่ จุดบนกราฟ หรือแถวในตารางเพื่อไฮไลต์เขตเดียวกันทั้งสามมุมมอง คลิกเพื่อคงรายละเอียดของเขตนั้นไว้

- ลากกรอบบนกราฟ หรือกด **ระบุช่วง** เพื่อกรองตามเปอร์เซ็นต์พื้นที่ใกล้รถไฟฟ้าและความหนาแน่นประชากร บนจอสัมผัสให้กด **ลากกรอบเลือก** ก่อนลาก ค่าที่ขอบกรอบนับรวมด้วย เขตที่ขาดค่าแกนใดแกนหนึ่งจะไม่เข้ากรอบ
- กด **เลือกหลายเขต** เพื่อเลือกข้ามแผนที่ กราฟ และตาราง กด **กรอง** เพื่อใช้ชุดที่เลือก หรือกด Esc เพื่อยกเลิกการแก้ไข ชุดวิเคราะห์แยกจากชุดเปรียบเทียบ 2–4 เขต
- เปลี่ยนกลุ่มเขตเพื่อดูเฉพาะส่วนที่ตรงกับตัวกรอง ตัวเลขสรุป อันดับ และ CSV ใช้ชุดที่กรองแล้ว เส้นค่าเฉลี่ยบนกราฟยังอิงทั้งเมือง กด **ล้างชุดกรอง** เพื่อกลับไปดูทุกเขตในกลุ่มเดิม

URL เก็บมุมมอง (`view=linked`) และกรอบ (`brush=เปอร์เซ็นต์ต่ำสุด,เปอร์เซ็นต์สูงสุด,ความหนาแน่นต่ำสุด,ความหนาแน่นสูงสุด`) หรือรายการรหัสเขต (`pick=1007,1030`) เช่น `/?view=linked&metric=transit_coverage&brush=0,30,6000,15000`

![ชี้เขตดุสิตบนกราฟเพื่อดูตำแหน่งและแถวที่ตรงกัน](docs/screenshots/linked-analysis.png)

### สำรวจต่อเนื่องและแชร์มุมมอง

คลิกเขตในแผนที่ Overview, Explorer หรือ Data Explorer เพื่อเปิดแผงรายละเอียดและเน้นขอบเขต โดยไม่เปลี่ยนหน้าและไม่ซูมออกจากมุมมองเดิม เพิ่ม/นำเขตออกจากชุดเปรียบเทียบได้จากแผง ตาราง และหน้าโปรไฟล์ แถบด้านล่างเก็บชุดเดียวกันตลอดการเปลี่ยนหน้าผ่านเมนู และเปิด Compare ได้เมื่อเลือก 2–4 เขต

ปุ่ม “แชร์มุมมองนี้” คัดลอก URL ซึ่งเก็บตัวชี้วัด (`metric`), เขตที่เปิด (`district`), ชุดเปรียบเทียบ (`districts`), คำค้น (`q`), แหล่งข้อมูล (`source`) และชั้นข้อมูลโปรไฟล์ (`layer`) ตามหน้าที่ใช้งาน รองรับ reload, browser back/forward และเปิดลิงก์บนเครื่องอื่นที่เข้าถึงเว็บได้ รหัสเขตที่ไม่รู้จัก/ซ้ำถูกละเว้นและจำกัดชุดเปรียบเทียบสูงสุด 4 เขต มุมกล้องที่ผู้ใช้ลาก/ซูมเองยังไม่บันทึกใน URL ลิงก์ localhost ใช้ได้บนเครื่องที่รัน demo เท่านั้น

![Exploration and comparison flow](docs/screenshots/explore-flow.png)

แผนที่มีแนวแม่น้ำเจ้าพระยาจาก OSM ที่เก็บไว้ในโปรเจกต์ ป้ายชื่อเขตพร้อม halo และการหลบป้ายทับกันตามระดับซูม tooltip ตามเคอร์เซอร์แสดงค่าเทียบเฉลี่ยรายเขตแบบไม่ถ่วงน้ำหนัก และปุ่ม “ดูครบ 50 เขต” ตัวอักษรรองปรับเป็นอย่างน้อย 11–12 px และใช้ skeleton ระหว่างโหลด ดูนิยามเพิ่มเติมใน [Methodology](docs/methodology.md)

ข้อมูลที่นำเข้า: ประชากรทะเบียน ธ.ค. 2568 รวม 5,422,568 คน; สถานีแยกตามสาย 195 รายการ (อยู่ในกรุงเทพฯ 152); ศูนย์บริการสาธารณสุข 69 แห่ง; จุดปัญหาน้ำท่วมจากการถอดบทเรียนปี 2565 จำนวน 737 จุด ข้อมูลแต่ละชุดเป็นคนละช่วงเวลา ไม่มีการอ้างว่าเป็นสถานการณ์สด

## Architecture

```mermaid
flowchart LR
  S[DOPA · BMA · DRT · OSM] --> R[Immutable raw + SHA256]
  R --> E[Python validation / GeoPandas]
  E --> P[PostgreSQL + PostGIS]
  P --> M[Spatial joins + metric materialized view]
  M --> A[FastAPI]
  A --> U[React + MapLibre]
```

ขอบเขตและจุดเก็บใน EPSG:4326; คำนวณพื้นที่/รัศมีใน EPSG:32647; ค้นหาใกล้เคียงใช้ PostGIS geography หน่วยเมตร Frontend ขอข้อมูลวิเคราะห์ผ่าน API ทุกหน้า ไม่มีการอ่าน CSV เพื่อสร้างอันดับใน browser

## รันบนเครื่องนี้ (Windows)

เครื่องนี้ติดตั้ง runtime และฐานข้อมูลแบบ portable ไว้ในโฟลเดอร์ที่ gitignore แล้ว:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/start-local.ps1
```

เปิด <http://127.0.0.1:5173> และเอกสาร API <http://127.0.0.1:8000/docs> สคริปต์เริ่มบริการที่ยังไม่ทำงานเท่านั้น ปิดบริการที่สคริปต์เปิดด้วย `scripts/stop-local.ps1` ฐานข้อมูล local นี้ใช้ trust authentication จำกัดฟังเฉพาะ localhost สำหรับ demo เท่านั้น

## ติดตั้งใหม่ด้วย PostgreSQL/PostGIS

ต้องมี Python 3.13, Node.js 24 และ PostgreSQL 17 พร้อม PostGIS ติดตั้งอยู่ สร้างฐานข้อมูล `bkk` และผู้ใช้ที่มีสิทธิ์สร้าง extension สำหรับขั้น ETL

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r data-pipeline/requirements.txt
$env:DATABASE_URL='postgresql://USER:PASSWORD@127.0.0.1:5432/bkk'
python data-pipeline/pipeline.py
# สร้างบัญชี API แบบอ่านอย่างเดียว (สำหรับ PostgreSQL ที่ดูแลเอง)
$env:API_DATABASE_PASSWORD='REPLACE_WITH_A_DIFFERENT_URL_SAFE_PASSWORD'
python scripts/configure_api_role.py
# เปลี่ยนจากบัญชีนำเข้าข้อมูลเป็นบัญชี API ก่อนเริ่มบริการ
$env:DATABASE_URL='postgresql://bkk_api:REPLACE_WITH_A_DIFFERENT_URL_SAFE_PASSWORD@127.0.0.1:5432/bkk'
python scripts/run_api.py
```

เปิดอีก terminal:

```powershell
cd frontend
npm ci
npm run dev
```

บน Linux/macOS ใช้ `source .venv/bin/activate` และ `export DATABASE_URL=...` แทน PowerShell ค่าเริ่มต้น ETL ใช้ snapshot ที่เก็บไว้ จึงไม่ต้องพึ่งเว็บต้นทางตอนรันซ้ำ `python data-pipeline/pipeline.py --refresh` ดาวน์โหลดชุดข้อมูลจุดใหม่ โดยเก็บ snapshot เดิมไว้ ข้อมูลประชากร/ขอบเขตผูกกับปีฐาน หากจะเปลี่ยนปีต้องปรับ extractor และตรวจนิยามก่อน

เครื่อง Windows ที่ไม่มี PostgreSQL สามารถใช้ `scripts/download_dev_database.py` และ `scripts/unpack_database.py` เพื่อเตรียม binary แบบ portable จากนั้น `initdb -D .local/pgdata -U bkk -A trust -E UTF8 --locale=C`, เริ่ม pg_ctl ฟัง localhost port 55432 และ `createdb -h 127.0.0.1 -p 55432 -U bkk bkk` ก่อนนำเข้า ดู path binary ใน `.local/pgsql/bin` ต้องใช้ trust เฉพาะ demo บนเครื่องส่วนตัว

## Docker

```powershell
Copy-Item .env.example .env
# แก้ POSTGRES_PASSWORD และ API_DATABASE_PASSWORD ให้เป็นค่าสุ่ม URL-safe คนละค่า
docker compose up --build -d
```

เปิด <http://127.0.0.1:8080> ลำดับเริ่มคือ PostGIS → ETL → API → Nginx/Frontend ข้อมูล DB อยู่ใน named volume อย่าใช้ `down -v` หากต้องการเก็บข้อมูล

DB, API และ frontend ใช้ `restart: unless-stopped` เพื่อเริ่มใหม่เมื่อโปรเซสหยุดหรือ Docker daemon กลับมาทำงาน ยกเว้นบริการที่ผู้ดูแลสั่งหยุดเอง ส่วน ETL ใช้ `restart: "no"` เพราะเป็นงานนำเข้าครั้งเดียว ต้องตั้งให้ Docker เริ่มพร้อมเครื่องด้วย restart policy ไม่เริ่ม container ใหม่เพียงเพราะ health check เป็น unhealthy หลังแก้ config ใช้ `docker compose up --build -d` ดูการเปิด HTTPS บนเซิร์ฟเวอร์ที่ดูแลเองใน [คู่มือ Deploy](deploy/README.md)

**ผลการตรวจสอบ:** ทดสอบ Compose จริงจาก checkout ใหม่บน GitHub Actions (Ubuntu) แล้ว: เริ่มด้วยคำสั่งข้างต้น นำเข้าครบ 50 เขต ผ่าน backend tests 9 รายการและ browser tests 15 รายการ โดยไม่ใช้ runtime เดิมในเครื่อง Windows ดู [หลักฐานการทดสอบ](docs/verification.md)

## ทดสอบ

ตั้ง `DATABASE_URL` ให้ชี้ฐานข้อมูลที่นำเข้าแล้ว จาก root:

```powershell
python scripts/test_backend.py
cd frontend
npm run build
npm test
```

Browser tests ใช้ Microsoft Edge บน Windows; CI ใช้ Chromium ผ่าน Playwright (`npx playwright install --with-deps chromium`) Tests ตรวจฐานข้อมูลจริง การรวมยอด ขอบเขต/CRS การคำนวณระยะ การแสดง polygon ครบ 50 เขต การเปรียบเทียบ CSV และสถานะ error/empty/mobile ไม่ mock ค่าสถิติ

## โครงสร้างและเอกสาร

| Path | หน้าที่ |
|---|---|
| `data/raw`, `data/processed` | ต้นฉบับ immutable / ผลแปลงและ validation reports |
| `data-pipeline/` | extract → transform → transactional load |
| `database/` | schema, indexes, SQL aggregates, spatial query examples |
| `backend/` | FastAPI และ integration tests |
| `frontend/` | React, MapLibre และ browser tests |
| `api/index.py`, `vercel.json` | จุดเข้า Python function และการ build/route บน Vercel |
| [Vercel + Neon](deploy/VERCEL.md) | ตั้งค่า Production, บัญชีฐานข้อมูล และตรวจหลัง deploy |
| [Docker deployment](deploy/README.md) | Deploy ด้วย Compose และ HTTPS สำหรับเซิร์ฟเวอร์ที่ดูแลเอง |
| `docs/PROJECT_SPEC.md` | ข้อกำหนดฉบับเต็มจากผู้ใช้ |
| [Architecture](docs/architecture.md) | ตารางฐานข้อมูลและ API |
| [Methodology](docs/methodology.md) | สูตร นิยาม ข้อจำกัด |
| [Sources](docs/data-sources.md) | แหล่งข้อมูลและสิทธิ์การใช้ |
| [Base data](data/README.md) | รายละเอียดประชากร/อายุและการกระทบยอด |

![District comparison](docs/screenshots/compare.png)

MVP ยังไม่มีข้อมูลย้อนหลังหลายปี, เวลาเดินตามโครงข่ายถนน, ความจุบริการ, ML หรือคะแนนรวมความน่าอยู่อาศัย การเปรียบเทียบมีไว้สำรวจหลักฐานและข้อจำกัด ไม่ได้ตัดสินว่าเขตใดดีที่สุด
