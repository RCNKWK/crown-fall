# Crownfall — ศึกชิงเมือง

บอร์ดเกมผจญภัย 3D แบบผลัดกันเดิน สำหรับ 2–6 คน สร้างตัวละครและฉากใหม่ทั้งหมดใน Three.js มีทอยเต๋า ต่อสู้ ชิงเมือง ร้านค้า ไอเทม และบอท เล่นในเบราว์เซอร์โดยมี game server ตัดสินทุก action

## เปิดเล่น

ใช้ Node **22.18 ขึ้นไป** (มี `.nvmrc`):

```sh
nvm use
npm install
npm run build
npm start
```

เปิด **http://localhost:2568** → สร้างการผจญภัย → เพิ่มบอท หรือส่งลิงก์เชิญให้เพื่อน → เริ่มการผจญภัย

- ทดสอบหลายคนบนเครื่องเดียวกัน: เปิดลิงก์เชิญในแท็บใหม่ **แบบไม่ duplicate แท็บเดิม** แล้วเลือกอาชีพและกดเข้าร่วมห้อง แท็บที่ duplicate อาจมี resume token เดียวกันและแทนที่กัน
- เล่นสองเครื่องใน Wi-Fi เดียวกัน: ทุกเครื่องใช้ `http://<LAN-IP-เครื่องเซิร์ฟเวอร์>:2568` (ต้องให้ firewall อนุญาต) อย่าส่งลิงก์ localhost ให้เครื่องอื่น
- ถ้าเบราว์เซอร์คัดลอกลิงก์อัตโนมัติไม่ได้ เกมจะแสดงลิงก์เชิญให้คัดลอกเอง
- พัฒนาแบบ hot reload: `npm run dev` เปิด http://localhost:5174 (Vite proxy WebSocket ไป 2568)
- ถ้าเครื่องใช้ Node รุ่นเก่าเป็นค่าเริ่มต้น ให้รัน `nvm use` ใน terminal นั้นก่อนทุกครั้ง

## วิธีเล่น

ทอยลูกเต๋า → เลือกช่องปลายทาง → ต่อสู้/ซื้อของ/ยึดเมือง → จบเทิร์น ใช้ของในกระเป๋าได้หนึ่งชิ้นก่อนทอย เมืองจ่ายรายได้เมื่อขึ้นรอบใหม่ คะแนนสุดท้ายคือเงินสด + มูลค่าเมือง + ราคาอุปกรณ์ที่สวม + มงกุฎบอส

ตายแล้วสุ่มพัก 1–3 เทิร์นของตัวเองที่ปราสาทและฟื้น HP เต็มเมื่อกลับมา เมืองที่ครองอยู่ยังเป็นของเดิม เทิร์นละ 2 นาที หมดเวลาเซิร์ฟเวอร์เดินให้ ผู้ที่โค่นราชามังกรที่ช่อง 36 ชนะทันที ถ้ายังไม่มีใครโค่นเมื่อครบ 55 นาที จัดอันดับตามทรัพย์สิน

ลากฉากเพื่อหมุน, scroll/pinch เพื่อซูม, ปุ่ม ◈ คืนมุมกล้อง เสียงปิดเป็นค่าเริ่มต้น เปิดได้จากไอคอนลำโพง มีปุ่มลดการเคลื่อนไหว และปุ่ม ? อ่านกติกา ดูรายละเอียดและตัวเลขใน [docs/rules.md](docs/rules.md)

## ระบบที่มี

- หมู่เกาะอรุณ 4 เขต 36 ช่อง เชื่อมกันด้วยสะพาน 8 แห่ง มีเหตุการณ์สุ่มเมื่อหยุดเดิน และลานราชามังกรเป็นจุดหมายท้ายเกม
- มอนสเตอร์ ผู้พิทักษ์เมือง และบอสเก็บ HP ตามช่องเมื่อยังถูกปราบไม่สำเร็จ ให้คนที่มาถึงทีหลังสู้ต่อได้
- ดูเส้นทางและผลของปลายทางก่อนยืนยันเดิน ช่องโชคชะตาสุ่มและแสดงผลทันทีเมื่อลงช่อง พักการสู้ PvE ได้หลังยกแรกและกลับมาสู้ต่อในเทิร์นถัดไป
- เมือง 8 แห่งมีโมเดลจุดสังเกต ป้ายชื่อเจ้าของ และธงสีผู้เล่น บอสมีโมเดลและป้าย HP บนกระดาน
- เลือกได้ 11 อาชีพ พร้อมทรัพยากรและคอมโบเฉพาะ เช่น ธาตุ พิษ พลังโล่ ความเดือด คำสัตย์ ศรัทธา ร่างจำแลง กระสุน และคำสาป สกิลปลดที่เลเวล 1 และ 3 อัปได้ถึงแรงก์ 3 ผ่านเมนูสกิลก่อนทอย แต่ละท่าพักแยกกัน 1 ยก
- อุปกรณ์ระดับ 0–3 ไอเทม 3 ชนิด และเมืองระดับ 1–3
- ต่อสู้ PvE และดวล PvP ด้วยตัวเลือกที่ไม่เปิดเผยจนทั้งสองฝ่ายเลือก ครั้งละ 3 ยกแล้วสู้ต่อในเทิร์นถัดไปจนจบ PvP หยุดเวลาเพื่อรอให้ทั้งสองฝ่ายเลือก
- Server authoritative, ตรวจ phase/เจ้าของเทิร์น/สิทธิ์/เงิน, จำกัด WebSocket message 4 KB และ 30 ข้อความ/วินาที
- Reconnect ด้วย resume token: ที่นั่งเดิม หนึ่ง socket ต่อคน; lobby เก็บที่นั่งตอนหลุด 2 นาที ระหว่างแมตช์เก็บจนจบ
- ผู้เล่นหลุดเกิน 30 วินาทีมีบอททำ action แทน; ก่อนนั้นยังมี turn timeout ปกติ
- ห้อง local ที่ไม่มีคนเชื่อมต่อ 2 นาทีถูกเก็บกวาด; ห้องจบเก็บ 5 นาที
- รายงานอันดับพร้อมคิวลงดิสก์ก่อนส่งสำหรับ NAKALITE; retry ทุกนาทีและเมื่อ server เริ่มใหม่

## เชื่อม NAKALITE

คัดลอก `.env.example` เป็น `.env` และตั้ง:

```dotenv
PLATFORM=naka
NAKA_API_URL=https://<platform-api>/api
NAKA_SERVER_KEY=<per-game-key-from-admin>
NAKA_PENDING_FILE=/data/pending-results.json
ALLOWED_ORIGINS=https://<game-client-origin>
```

ลงทะเบียนเกมประเภท **match**, 2–6 คน, `launchUrl` เป็นหน้าเกม HTTPS ที่ฝัง iframe ได้ ใช้ server host ที่เปิด WebSocket ค้างได้และมีดิสก์ถาวร เช่น Orbit Docker runtime โดย mount `/data` แล้วตั้งค่าข้างต้น

- iframe เปิด `?session=<id>#token=<JWT>`; client ลบ token จาก URL แล้วส่งให้ game server identify
- หน้าเตรียมตัวใช้ชื่อและรูปโปรไฟล์ (ถ้ามี) จาก NAKALITE ผู้เล่นแต่ละคนเลือกและยืนยันอาชีพของตัวเอง
- เริ่มแมตช์อัตโนมัติเมื่อผู้เล่นใน roster เข้าเกมครบและยืนยันอาชีพแล้ว มีเวลาเตรียมตัว 90 วินาที
- รับเฉพาะรายชื่อใน session ไม่มี local lobby/rematch ในโหมด platform
- `ready`, `ended`, `leave` เป็น UI message เท่านั้น ผลมาจาก server-to-server API
- เกมส่งอันดับและ score ทรัพย์สิน ส่วนเหรียญและ XP บัญชีให้ platform ตัดสินเอง
- `NAKA_SERVER_KEY` ห้ามใส่ `VITE_*`, client bundle หรือ Git
- บน Render ใช้โดเมน `onrender.com` ของ Web Service จาก `RENDER_EXTERNAL_URL` อัตโนมัติเมื่อเว้น `ALLOWED_ORIGINS` ไว้ ถ้าใช้ custom domain หรือแยกโฮสต์ให้ตั้ง `ALLOWED_ORIGINS` เป็น origin ของหน้าเกมที่เชื่อม WebSocket
- ถ้าแยก client/server host ให้ตั้ง `VITE_WS_URL` ตอน build เป็น `wss://.../ws`
- ผลที่ถูกปฏิเสธถาวรถูกเก็บใน `pending-results.json.rejected` ให้ผู้ดูแลตรวจ; 401 เก็บคิวรอแก้ key
- คิวใช้ atomic rename และ serialize writes สำหรับ **server process เดียวต่อไฟล์** ไม่ใช่ distributed queue

ทดสอบ contract กับ API จำลองแล้ว แต่ยังไม่ได้ deploy หรือทดสอบ end-to-end กับ staging จริง เพราะต้องมี key/registration จาก Admin

## โครงสร้าง

```text
shared/        pure rules, graph, state/protocol, balance constants
server/        room lifecycle, HTTP/static + ws, NAKALITE adapter
client/src/    Three.js scene, DOM UI, network, procedural audio
client/public/ original crown icon
 tests/        rules, real-socket integration, API/durable queue, UI helpers
 docs/         approved design, plan, execution log, game rules
```

Assets ภายในเกมสร้างจาก geometry และ SVG ของเรา เสียงสร้างด้วย Web Audio; ฟอนต์ Noto Sans Thai/Outfit โหลดจาก Google Fonts พร้อม system fallback หากออฟไลน์

## ตรวจงาน

```sh
npm run typecheck
npm test
npm run build
```

ชุดทดสอบใช้พอร์ต loopback ชั่วคราว จึงต้องรันใน environment ที่อนุญาตเปิด local sockets

## ข้อจำกัดรุ่นนี้

- แมตช์ที่กำลังเล่นอยู่เก็บใน memory; **รีสตาร์ต game server ทำให้แมตช์นั้นต้องเริ่มใหม่** ผลที่เขียนลงคิวสำเร็จแล้วรอด restart
- คิวที่เขียนดิสก์ไม่ได้จะ retry ใน process และยังไม่ลบห้อง; หาก process ล่มก่อนเขียนสำเร็จ ผลยังสูญหายได้
- บอทมีกลยุทธ์พื้นฐาน ไม่ใช่ AI ที่ปรับความยากตามผู้เล่น
- ตรวจ layout บน browser viewport จำลอง ไม่ใช่ผลทดสอบประสิทธิภาพ 60 FPS บนมือถือจริง
- ยังไม่มี matchmaking ข้ามหลาย game server, บันทึกกลางแมตช์ หรือ host migration ข้ามเครื่อง
- โลกและ reward-flow เอกสารเก่าใน docs/game-kit และ WORLD-STARTER คงไว้เป็นข้อมูลอ้างอิง เกมนี้ใช้ match contract เท่านั้น
