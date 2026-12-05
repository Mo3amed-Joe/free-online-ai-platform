# دليل المستخدم — التثبيت والربط والتشغيل

هذا الدليل يشرح المسار المتاح حالياً، ويفصل بين الأنظمة التي يمكن إعداد اتصال لها وبين العناصر الموجودة في دليل الاكتشاف فقط.

![مسارات التثبيت](images/installation-paths.svg)

## 1. طرق التشغيل المتاحة

| الطريقة | الحالة | التوضيح |
| --- | --- | --- |
| الطرفية + Docker Compose | المسار المتاح حالياً | يشغّل PostgreSQL 16 وواجهة API وواجهة الويب على جهاز واحد |
| Windows + PowerShell | سكربت متاح | يحتاج Docker Desktop مع Linux containers وWSL 2 |
| تطبيق Desktop | نسخة تطويرية فقط | إعداد Electron موجود، لكن لا توجد حزم تثبيت موقعة ومنشورة ومختبرة للمستخدم النهائي |
| تثبيت npm عالمي | غير متاح | حزمة npm لم تُنشر بعد |
| Kubernetes أو تشغيل متعدد العقد | غير متاح | لا توجد إعدادات إنتاج معتمدة لهذا النمط |

## 2. التثبيت حسب نظام التشغيل

### Linux

المتطلبات: Docker Engine وDocker Compose v2 وGit وOpenSSL وcurl.

```bash
git clone https://github.com/online-life/free-online-ai-platform.git
cd free-online-ai-platform
chmod +x scripts/free-ai
./scripts/free-ai doctor
./scripts/free-ai install
./scripts/free-ai url
```

### macOS

المتطلبات: Docker Desktop يعمل بمحرك Linux وGit والطرفية.

```bash
git clone https://github.com/online-life/free-online-ai-platform.git
cd free-online-ai-platform
chmod +x scripts/free-ai
./scripts/free-ai doctor
./scripts/free-ai install
./scripts/free-ai url
```

### Windows 10/11

المتطلبات: PowerShell 7 وWSL 2 وDocker Desktop مضبوط على Linux containers مع تفعيل تكامل WSL.

```powershell
git clone https://github.com/online-life/free-online-ai-platform.git
Set-Location free-online-ai-platform
.\scripts\free-ai.ps1 doctor
.\scripts\free-ai.ps1 install
.\scripts\free-ai.ps1 url
```

إذا منع PowerShell تشغيل السكربت، استخدم سياسة مؤقتة لهذه الجلسة فقط:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\scripts\free-ai.ps1 install
```

لا تغيّر سياسة التشغيل على مستوى الجهاز بالكامل. الخدمات تعمل داخل Linux containers، وليست خدمات Windows أصلية.

### Windows عبر WSL 2

فعّل WSL 2 وتكامل Docker Desktop مع توزيعة Linux، ثم نزّل المستودع داخل نظام ملفات Linux مثل `~/src/free-online-ai-platform` واستخدم أوامر Linux السابقة.

## 3. الإعداد الأول

1. افتح رابط الويب الذي يعرضه أمر `url`.
2. اختر **Install Free Online AI Platform** أثناء عدم وجود مالك للمنصة.
3. اقرأ رمز التثبيت من ملف `.env` على الجهاز المضيف:
   - Linux/macOS/WSL: `grep '^BOOTSTRAP_TOKEN=' .env`
   - Windows PowerShell: `Select-String '^BOOTSTRAP_TOKEN=' .env`
4. أدخل الرمز واسم مساحة العمل.
5. احفظ اسم المستخدم وكلمة المرور المؤقتة التي تظهر مرة واحدة في مدير كلمات مرور.
6. سجّل الدخول وغيّر كلمة المرور.
7. بعد إنشاء المالك، احذف `BOOTSTRAP_TOKEN` من `.env` وأعد إنشاء حاوية API.

**مهم:** احتفظ بنسخة آمنة من `SECRETS_MASTER_KEY` مع النسخة الاحتياطية لقاعدة البيانات. فقدان المفتاح يجعل مفاتيح المزودين المخزنة غير قابلة لفك التشفير. لا تضع مفاتيح API أو كلمات المرور في GitHub أو الصور أو المحادثات.

## 4. افهم أنواع الأنظمة قبل الربط

![خريطة منظومة الربط](images/ecosystem-connection-map.svg)

| النوع | وظيفته | مثال |
| --- | --- | --- |
| مزود مباشر | شركة توفر API ونماذج وحساباً ومفتاحاً | OpenAI، Anthropic، Google |
| بوابة مستضافة | خدمة تجمع عدة مصادر نماذج خلف endpoint واحد | OpenRouter |
| بوابة ذاتية الاستضافة | برنامج تشغّله وتربطه بالمزودين من جهتك | FreeLLMAPI، LiteLLM، Bifrost، OmniRoute |
| Runtime محلي | خادم نماذج يعمل على أجهزتك | Ollama، LM Studio، vLLM، SGLang |
| منصة وصول | منصة تقدم الوصول للنماذج وفق حسابها وشروطها | OpenCode Zen |
| عميل برمجي | أداة تستخدم النماذج أو بوابة API، وليست بالضرورة مزود نماذج | Claude Code، Codex CLI، Cline |

وجود اسم في دليل الأنظمة لا يعني أن تكامله مكتمل. القالب الجاهز يملأ عنوان endpoint ولا يثبت أن المزود يعمل أو أن استخدامه مجاني. البوابة لا تجعل النموذج المدفوع مجانياً.

## 5. ربط مزود أو بوابة أو Runtime محلي

1. سجّل الدخول بحساب يملك صلاحية إدارة الموصلات.
2. افتح **Models → Platform-wide policy**. يجب على مالك المنصة تفعيل **custom providers**، وتفعيل **local models** عند الحاجة.
3. افتح **AI Ecosystem** واختر نوع المصدر الصحيح.
4. أضف الاتصال واملأ:
   - **Display name:** الاسم الذي سيظهر في الواجهة.
   - **System type:** نوع البوابة أو الـRuntime.
   - **Base URL:** عنوان API، وغالباً ينتهي بـ `/v1` للواجهات المتوافقة مع OpenAI.
   - **API key:** المفتاح الخاص بك في حقل كلمة المرور الآمن. لا تدخله في وصف الاتصال أو عنوان URL.
5. اضغط **Test connection**. يلزم نجاح الاختبار قبل تفعيل الاتصال، ويعتبر الاختبار صالحاً لمدة خمس دقائق.
6. حمّل النماذج المكتشفة وراجع معرف كل نموذج وتصنيف التكلفة ومصدرها وأسباب المنع.
7. فعّل فقط النماذج التي تريد استخدامها. النموذج ذو التكلفة المجهولة لا يُعامل على أنه مجاني.
8. أرسل طلباً تجريبياً صغيراً، ثم راجع سجل قرار التوجيه والاستخدام.

تغيير عنوان الاتصال أو استبدال المفتاح يبطل فحص الصحة السابق، لذلك يجب إعادة الاختبار. فصل الاتصال يعطّل المصدر ويحذف بيانات الاعتماد المخزنة.

### أمثلة لعناوين API

هذه قوالب إعداد وليست ضماناً لتوافق الخدمة. راجع توثيق المزود لمعرفة العنوان الصحيح لحسابك.

| النظام | عنوان نموذجي |
| --- | --- |
| OpenAI | `https://api.openai.com/v1` |
| Groq | `https://api.groq.com/openai/v1` |
| DeepSeek | `https://api.deepseek.com` |
| OpenRouter | `https://openrouter.ai/api/v1` |
| Mistral | `https://api.mistral.ai/openai/v1` |
| Ollama من داخل Docker | `http://host.docker.internal:11434/v1` |
| LM Studio من داخل Docker | `http://host.docker.internal:1234/v1` |
| vLLM من داخل Docker | `http://host.docker.internal:8000/v1` |
| SGLang من داخل Docker | `http://host.docker.internal:30000/v1` |

داخل الحاوية، يشير `localhost` إلى الحاوية نفسها وليس جهازك. استخدم عنوان المضيف المناسب مثل `host.docker.internal`، وتأكد من أن خادم النماذج يسمح بالاتصال من Docker وأن الجدار الناري يحميه.

## 6. النماذج والتكلفة والتوجيه

![مراحل توجيه الطلب](images/model-routing-lifecycle.svg)

اكتشاف النموذج لا يعني تفعيله تلقائياً. راجع معرف النموذج، والمصدر الفعلي، والقدرات المثبتة، وتصنيف التكلفة، وتاريخ صلاحية دليل التكلفة، وحالة التفعيل.

سياسة المنصة مجانية أولاً: النموذج مجهول التكلفة أو المدفوع أو التجريبي لا يُمرّر عبر المسار المجاني. لا يوجد تحويل صامت إلى نموذج مدفوع. حدود الاستخدام التي يحددها المشغل هي حدود داخل المنصة، وليست مزامنة تلقائية مع الحصة الحقيقية لدى المزود.

## 7. استخدام API أو ربط عميل خارجي

1. أنشئ مشروعاً أو اختر مشروعاً موجوداً.
2. أنشئ Project API Token من واجهة إدارة المشروع بصلاحية مناسبة.
3. اضبط عنوان العميل على نقطة API الخاصة بالمنصة كما هو موضح في [دليل API](api/README.md).
4. استخدم رمز المشروع في حقل API key داخل العميل؛ لا تستخدم مفتاح المزود الأصلي في العميل.
5. اختر نموذجاً متاحاً للمشروع، ثم أرسل طلب اختبار.
6. راجع سجل الاستخدام وقرار التوجيه.

لا تفترض أن وجود `/v1/messages` أو `/v1/responses` يعني توافقاً كاملاً مع Claude Code أو Codex أو كل أدوات البرمجة. دعم الأدوات والبث والخصائص الخاصة يختلف من عميل لآخر.

## 8. أوامر الطرفية اليومية

نفّذ الأوامر من مجلد المستودع:

| الإجراء | Linux / macOS / WSL | Windows PowerShell |
| --- | --- | --- |
| التشخيص | `./scripts/free-ai doctor` | `.\scripts\free-ai.ps1 doctor` |
| التشغيل | `./scripts/free-ai start` | `.\scripts\free-ai.ps1 start` |
| الإيقاف الآمن | `./scripts/free-ai stop` | `.\scripts\free-ai.ps1 stop` |
| إعادة التشغيل | `./scripts/free-ai restart` | `.\scripts\free-ai.ps1 restart` |
| الحالة | `./scripts/free-ai status` | `.\scripts\free-ai.ps1 status` |
| السجلات | `./scripts/free-ai logs` | `.\scripts\free-ai.ps1 logs` |
| فحص الإعداد | `./scripts/free-ai config` | `.\scripts\free-ai.ps1 config` |
| النسخ الاحتياطي | `./scripts/free-ai backup` | `.\scripts\free-ai.ps1 backup` |
| رابط الواجهة | `./scripts/free-ai url` | `.\scripts\free-ai.ps1 url` |

أمر `stop` يحافظ على مجلد بيانات PostgreSQL. لا تستخدم `docker compose down -v` إلا إذا كنت تقصد حذف بيانات قاعدة البيانات نهائياً. خذ نسخة احتياطية من قاعدة البيانات وملف `.env` قبل التحديث.

## 9. معنى الألوان والأيقونات

- السماوي: معلومات أو اتصال نشط.
- الأخضر: نجاح أو اتصال سليم.
- الأصفر/الكهرماني: يحتاج مراجعة أو أن فحصه قديم.
- الأحمر: فشل أو حظر أو انقطاع.
- الرمادي: غير معروف أو لم يتم اختباره.
- علامة المزود تميز الاسم أو النوع فقط؛ لا تعني أن التكامل تم التحقق منه أو أن استخدامه مجاني.

العلامات الحالية في الواجهة هي Monograms ملوّنة مخصصة للمنصة، وليست شعارات رسمية معتمدة من الشركات. حالة التكامل تظهر بشكل منفصل: دليل فقط، قالب اتصال، اختبار Mock، أو تحقق من خدمة حقيقية.

## 10. حدود الإصدار الحالي

- دليل الأنظمة يضم 180 اسماً، وليس 180 تكاملاً جاهزاً.
- توجد 19 قوالب OpenAI-compatible، لكنها لا تثبت مجانية الخدمة أو توافقها الحقيقي.
- المحولات الأصلية لـAnthropic وGemini وCohere وBedrock اختُبرت بمحاكيات فقط، ولم يتم التحقق من حسابات حقيقية.
- اكتشاف أدوات البرمجة لا يعني تشغيل مهام برمجية بها.
- أساسيات MCP موجودة، لكن واجهة إدارة MCP والموافقات لكل استدعاء غير مكتملة.
- دعم توليد الصور محدود ومختبر بمحاكاة؛ الصوت والفيديو غير مبنيين.
- تطبيق Desktop وحزم التثبيت غير منشورة وغير موقعة وغير معتمدة للاستخدام النهائي.
- النشر متعدد العقد وKubernetes وHigh Availability غير مدعومة حالياً.

للمساعدة راجع [استكشاف الأخطاء](troubleshooting/README.md)، [حالة الميزات](overview/status.md)، و[دليل التثبيت](installation/README.md).
