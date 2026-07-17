# FM Enterprise — منصة النمذجة المالية المؤسسية

## 🚀 التشغيل السريع (5 دقائق)

### المتطلبات
- Node.js v18 أو أحدث
- npm

### الخطوات

```bash
# 1. فك الضغط والدخول للمجلد
cd fm-enterprise

# 2. تثبيت المكتبات
npm install

# 3. إعداد المتغيرات البيئية
cp .env.example .env
# عدّل .env وغيّر JWT_SECRET لقيمة عشوائية طويلة

# 4. تشغيل السيرفر
npm start

# 5. افتح المتصفح
http://localhost:3000
```

### الإعداد الأول
1. افتح `http://localhost:3000`
2. ستظهر صفحة "الإعداد الأول" — أدخل بياناتك
3. اسم المستخدم + كلمة المرور (8 أحرف على الأقل)
4. ابدأ مباشرة!

---

## 🌐 الرفع على السيرفر (Production)

### خيار 1: Railway (الأسهل — مجاني)
```bash
# 1. إنشاء حساب على railway.app
# 2. من داخل المجلد:
npx @railway/cli init
npx @railway/cli up

# 3. إضافة متغيرات البيئة من Dashboard:
# JWT_SECRET = قيمة عشوائية طويلة (32+ حرف)
# PORT = 3000
```

### خيار 2: Render (مجاني)
```bash
# 1. ارفع الكود على GitHub
# 2. افتح render.com → New Web Service
# 3. اختر الـ repo
# Build Command: npm install
# Start Command: npm start
# 4. أضف JWT_SECRET في Environment
```

### خيار 3: VPS (Ubuntu)
```bash
# تثبيت Node.js
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# تثبيت PM2 للإدارة
npm install -g pm2

# تشغيل التطبيق
pm2 start server/index.js --name "fm-enterprise"
pm2 save
pm2 startup

# Nginx reverse proxy (اختياري)
sudo apt install nginx
# إعداد /etc/nginx/sites-available/fm-enterprise
```

---

## 📁 هيكل الملفات
```
fm-enterprise/
├── server/
│   ├── index.js      ← Express server + API routes
│   ├── db.js         ← SQLite database
│   └── auth.js       ← JWT authentication
├── public/
│   ├── index.html    ← Login shell
│   └── app.html      ← FM Enterprise app
├── data/
│   └── fm_enterprise.db  ← SQLite database (auto-created)
├── .env.example      ← Environment template
├── .gitignore
├── package.json
└── README.md
```

---

## 🔐 API Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/health | Server status |
| GET | /api/auth/setup-required | First-time setup check |
| POST | /api/auth/setup | Create first admin |
| POST | /api/auth/login | Login → JWT token |
| GET | /api/auth/me | Current user info |
| GET | /api/projects | List all projects |
| GET | /api/projects/:id | Get project with data |
| POST | /api/projects | Save/update project |
| DELETE | /api/projects/:id | Delete project |

---

## 🔒 الأمان
- JWT tokens (7 أيام) 
- Rate limiting (100 req/15min + 10 login/15min)
- bcrypt password hashing (12 rounds)
- Helmet.js security headers
- Audit log لكل العمليات
