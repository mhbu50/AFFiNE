// Migration plan: Notion "حياتي | Personal Life OS" -> AFFiNE workspace.
// Notion relations become multi-select columns (filter / group by them),
// formulas and rollups become plain number / progress / select columns,
// because AFFiNE databases have no relations, formulas or rollups.

export const AREAS = [
  'المهنة والتطور الوظيفي',
  'الاستقلال المالي',
  'ريادة الأعمال والمشاريع',
  'الصحة واللياقة',
  'الأسرة والعلاقات',
  'التعلم والنمو الشخصي',
  'نمط الحياة والسفر والتجارب',
  'العلاقات الاجتماعية والمساهمة المجتمعية',
  'القيم والجانب الروحي',
];

const o = (value, color) => ({ value, color });
const PRIORITY3 = [o('عالية', 'red'), o('متوسطة', 'yellow'), o('منخفضة', 'gray')];
const PRIORITY4 = [
  o('عاجلة', 'red'),
  o('عالية', 'orange'),
  o('متوسطة', 'yellow'),
  o('منخفضة', 'gray'),
];
const AREA_OPTIONS = AREAS.map(a => o(a));
const rel = name => ({ name, type: 'multi-select' });

export const DATABASES = [
  {
    key: 'areas',
    title: 'مجالات الحياة | Life Areas',
    titleColumnName: 'المجال',
    columns: [
      { name: 'الأولوية', type: 'select', options: PRIORITY3 },
      { name: 'التقييم الحالي', type: 'number' },
      { name: 'التقييم المستهدف', type: 'number' },
      { name: 'الوصف', type: 'rich-text' },
      rel('الأهداف'),
      rel('العادات'),
      rel('المراجعات'),
      { name: 'عدد الأهداف', type: 'number' },
      { name: 'متوسط تقدم الأهداف', type: 'progress' },
      { name: 'ملاحظات', type: 'rich-text' },
    ],
    views: [
      { type: 'table', name: 'كل المجالات' },
      { type: 'kanban', name: 'حسب الأولوية', groupBy: 'الأولوية' },
    ],
    rows: AREAS.map(title => ({ title })),
  },
  {
    key: 'goals',
    title: 'الأهداف | Goals',
    titleColumnName: 'اسم الهدف',
    columns: [
      {
        name: 'نوع الهدف',
        type: 'select',
        options: [o('رؤية 10 سنوات', 'purple'), o('سنوي', 'blue'), o('ربع سنوي', 'green')],
      },
      {
        name: 'الحالة',
        type: 'select',
        options: [
          o('لم يبدأ', 'gray'),
          o('نشط', 'blue'),
          o('متوقف', 'yellow'),
          o('مكتمل', 'green'),
          o('ملغي', 'red'),
        ],
      },
      { name: 'الأولوية', type: 'select', options: PRIORITY3 },
      { name: 'المجال', type: 'multi-select', options: AREA_OPTIONS },
      { name: 'تاريخ البداية', type: 'date' },
      { name: 'تاريخ النهاية', type: 'date' },
      { name: 'القيمة الحالية', type: 'number' },
      { name: 'القيمة المستهدفة', type: 'number' },
      {
        name: 'وحدة القياس',
        type: 'select',
        options: [
          o('ريال', 'green'),
          o('نسبة', 'blue'),
          o('عدد', 'purple'),
          o('مستوى', 'yellow'),
          o('أخرى', 'gray'),
        ],
      },
      { name: 'نسبة الإنجاز', type: 'progress' },
      { name: 'تقدم المشاريع', type: 'progress' },
      { name: 'مؤشر النجاح', type: 'rich-text' },
      { name: 'الوصف', type: 'rich-text' },
      rel('المشاريع'),
      rel('العادات'),
      rel('المراجعات'),
      rel('الحركات المالية'),
    ],
    views: [
      { type: 'table', name: 'كل الأهداف' },
      { type: 'kanban', name: 'لوحة الأهداف', groupBy: 'الحالة' },
      { type: 'kanban', name: 'حسب النوع', groupBy: 'نوع الهدف' },
      {
        type: 'calendar',
        name: 'الخط الزمني',
        startDate: 'تاريخ البداية',
        endDate: 'تاريخ النهاية',
      },
    ],
  },
  {
    key: 'projects',
    title: 'المشاريع | Projects',
    titleColumnName: 'اسم المشروع',
    columns: [
      {
        name: 'الحالة',
        type: 'select',
        options: [
          o('لم يبدأ', 'gray'),
          o('قيد التنفيذ', 'blue'),
          o('بانتظار', 'yellow'),
          o('متوقف', 'orange'),
          o('مكتمل', 'green'),
          o('ملغي', 'red'),
        ],
      },
      { name: 'الأولوية', type: 'select', options: PRIORITY4 },
      rel('الهدف'),
      { name: 'تاريخ البداية', type: 'date' },
      { name: 'الموعد النهائي', type: 'date' },
      { name: 'نسبة التقدم', type: 'progress' },
      { name: 'عدد المهام', type: 'number' },
      rel('المهام'),
      { name: 'الوصف', type: 'rich-text' },
      { name: 'ملاحظات', type: 'rich-text' },
    ],
    views: [
      { type: 'kanban', name: 'لوحة المشاريع', groupBy: 'الحالة' },
      { type: 'table', name: 'كل المشاريع' },
      { type: 'calendar', name: 'المواعيد', startDate: 'الموعد النهائي' },
    ],
  },
  {
    key: 'tasks',
    title: 'المهام | Tasks',
    titleColumnName: 'اسم المهمة',
    columns: [
      {
        name: 'الحالة',
        type: 'select',
        options: [
          o('لم تبدأ', 'gray'),
          o('قيد التنفيذ', 'blue'),
          o('بانتظار', 'yellow'),
          o('مكتملة', 'green'),
          o('ملغاة', 'red'),
        ],
      },
      { name: 'الأولوية', type: 'select', options: PRIORITY4 },
      rel('المشروع'),
      { name: 'تاريخ التنفيذ', type: 'date' },
      { name: 'تاريخ الاستحقاق', type: 'date' },
      { name: 'الوقت المتوقع بالدقائق', type: 'number' },
      {
        name: 'حالة الموعد',
        type: 'select',
        options: [o('متأخرة', 'red'), o('اليوم', 'orange'), o('قادمة', 'blue'), o('بدون موعد', 'gray')],
      },
      { name: 'تم الإنجاز', type: 'checkbox' },
      rel('اليوميات'),
      { name: 'ملاحظات', type: 'rich-text' },
    ],
    views: [
      { type: 'kanban', name: 'مراحل التنفيذ', groupBy: 'الحالة' },
      { type: 'table', name: 'كل المهام' },
      { type: 'kanban', name: 'حسب الأولوية', groupBy: 'الأولوية' },
      { type: 'calendar', name: 'تقويم المهام', startDate: 'تاريخ الاستحقاق' },
    ],
  },
  {
    key: 'habits',
    title: 'العادات | Habits',
    titleColumnName: 'اسم العادة',
    columns: [
      {
        name: 'الحالة',
        type: 'select',
        options: [o('نشطة', 'blue'), o('متوقفة', 'gray'), o('مكتملة', 'green')],
      },
      {
        name: 'التكرار',
        type: 'select',
        options: [
          o('يومي', 'green'),
          o('أسبوعي', 'blue'),
          o('عدة مرات أسبوعياً', 'purple'),
          o('شهري', 'yellow'),
        ],
      },
      {
        name: 'الفترة',
        type: 'select',
        options: [o('صباحاً', 'yellow'), o('ظهراً', 'orange'), o('مساءً', 'purple'), o('مرن', 'gray')],
      },
      {
        name: 'الأيام المستهدفة',
        type: 'multi-select',
        options: ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'].map(
          d => o(d, 'gray')
        ),
      },
      { name: 'المجال', type: 'multi-select', options: AREA_OPTIONS },
      rel('الهدف المرتبط'),
      rel('سجل التنفيذ'),
      { name: 'ملاحظات', type: 'rich-text' },
    ],
    views: [
      { type: 'kanban', name: 'حسب الفترة', groupBy: 'الفترة' },
      { type: 'table', name: 'كل العادات' },
    ],
  },
  {
    key: 'habitLog',
    title: 'سجل العادات | Habit Log',
    titleColumnName: 'اسم التسجيل',
    columns: [
      rel('العادة'),
      { name: 'التاريخ', type: 'date' },
      { name: 'تم التنفيذ؟', type: 'checkbox' },
      { name: 'المدة بالدقائق', type: 'number' },
      { name: 'قيمة الإنجاز', type: 'progress' },
      { name: 'ملاحظات', type: 'rich-text' },
    ],
    views: [
      { type: 'calendar', name: 'تقويم العادات', startDate: 'التاريخ' },
      { type: 'table', name: 'كل التسجيلات' },
    ],
  },
  {
    key: 'journal',
    title: 'اليوميات | Daily Journal',
    titleColumnName: 'عنوان اليوم',
    columns: [
      { name: 'التاريخ', type: 'date' },
      {
        name: 'المزاج',
        type: 'select',
        options: [
          o('ممتاز', 'green'),
          o('جيد', 'blue'),
          o('عادي', 'gray'),
          o('متعب', 'yellow'),
          o('سيئ', 'red'),
        ],
      },
      { name: 'مستوى الطاقة', type: 'number' },
      { name: 'تقييم اليوم', type: 'number' },
      { name: 'أهم 3 أولويات', type: 'rich-text' },
      { name: 'أهم إنجاز', type: 'rich-text' },
      rel('المهام المرتبطة'),
      { name: 'ملاحظات اليوم', type: 'rich-text' },
    ],
    views: [
      { type: 'calendar', name: 'تقويم اليوميات', startDate: 'التاريخ' },
      { type: 'table', name: 'كل الأيام' },
    ],
  },
  {
    key: 'reviews',
    title: 'المراجعات | Reviews',
    titleColumnName: 'اسم المراجعة',
    columns: [
      {
        name: 'نوع المراجعة',
        type: 'select',
        options: [o('أسبوعية', 'blue'), o('شهرية', 'green'), o('ربع سنوية', 'purple'), o('سنوية', 'orange')],
      },
      { name: 'بداية الفترة', type: 'date' },
      { name: 'نهاية الفترة', type: 'date' },
      { name: 'التقييم العام', type: 'number' },
      { name: 'المجالات', type: 'multi-select', options: AREA_OPTIONS },
      rel('الأهداف'),
      { name: 'الإنجازات', type: 'rich-text' },
      { name: 'التحديات', type: 'rich-text' },
      { name: 'الدروس المستفادة', type: 'rich-text' },
      { name: 'القرارات القادمة', type: 'rich-text' },
    ],
    views: [
      { type: 'table', name: 'كل المراجعات' },
      { type: 'kanban', name: 'حسب النوع', groupBy: 'نوع المراجعة' },
      {
        type: 'calendar',
        name: 'تقويم المراجعات',
        startDate: 'بداية الفترة',
        endDate: 'نهاية الفترة',
      },
    ],
  },
  {
    key: 'finance',
    title: 'الحركات المالية | Finance',
    titleColumnName: 'وصف الحركة',
    columns: [
      { name: 'التاريخ', type: 'date' },
      {
        name: 'النوع',
        type: 'select',
        options: [o('دخل', 'green'), o('مصروف', 'red'), o('ادخار', 'blue')],
      },
      {
        name: 'التصنيف',
        type: 'select',
        options: [
          o('دخل وظيفي', 'green'),
          o('دخل أعمال', 'green'),
          o('سكن', 'gray'),
          o('طعام', 'gray'),
          o('نقل', 'gray'),
          o('أسرة', 'pink'),
          o('صحة', 'blue'),
          o('تعليم', 'purple'),
          o('سفر', 'yellow'),
          o('استثمار', 'green'),
          o('ادخار', 'blue'),
          o('أخرى', 'gray'),
        ],
      },
      { name: 'المبلغ', type: 'number' },
      { name: 'صافي التدفق', type: 'number' },
      { name: 'الشهر', type: 'rich-text' },
      rel('الهدف المالي'),
      { name: 'ملاحظات', type: 'rich-text' },
    ],
    views: [
      { type: 'table', name: 'كل الحركات' },
      { type: 'kanban', name: 'حسب النوع', groupBy: 'النوع' },
      { type: 'calendar', name: 'تقويم الحركات', startDate: 'التاريخ' },
    ],
  },
];

export const MAIN_DOC = {
  title: 'حياتي | Personal Life OS',
  markdown: `> نظام شخصي لإدارة الرؤية والأهداف والمشاريع والتنفيذ والمراجعة.

**أفق الرؤية:** 2027–2036
**سنة البداية:** 2027
**اللغة:** العربية
**الإدارة المالية:** Basic

## ⭐ الواجهة اليومية

افتح صفحة **الرئيسية | مركز القيادة** (الرابط في آخر الصفحة) لاستخدام اللوحات والتقويم بدلاً من الجداول التفصيلية.

## ابدأ من هنا

1. الرؤية الشخصية 2027–2036
2. مجالات الحياة التسعة
3. الأهداف الاستراتيجية والسنوية
4. المشاريع والمهام
5. العادات واليوميات
6. المراجعات الدورية
7. المتابعة المالية الأساسية

## مبادئ النظام

- نتيجة الهدف أهم من عدد المهام.
- كل مشروع يخدم هدفاً واضحاً.
- كل مهمة تنتمي إلى مشروع متى أمكن.
- مراجعة أسبوعية لتحديث الأولويات.
- لا تنشئ قواعد بيانات مكررة؛ استخدم العروض (Views) داخل كل قاعدة بيانات.

## الرؤية الشخصية

**كيف أريد أن تكون حياتي في نهاية 2036؟**

اكتب هنا وصفاً متكاملاً لحياتك المهنية والمالية والعائلية والصحية والشخصية.

## ملاحظة عن الربط بين الجداول

في AFFiNE لا توجد علاقات (Relations) أو معادلات (Formulas) بين قواعد البيانات كما في Notion. أعمدة الربط (مثل المجال، المشروع، الهدف) أصبحت أعمدة وسوم متعددة: اكتب فيها اسم العنصر المرتبط، ثم استخدمها للتصفية والتجميع. أعمدة النسب والإنجاز أصبحت أعمدة تقدم (0–100) تُحدَّث يدوياً.

## صفحات النظام وقواعد البيانات

روابط صفحات النظام أدناه، تليها قواعد البيانات التسع.
`,
};

export const SUBPAGES = [
  {
    key: 'home',
    title: 'الرئيسية | مركز القيادة',
    markdown: `> **صمّم حياتك بوعي. نفّذ أولوياتك بهدوء. راجع تقدمك باستمرار.**

\`2027 — 2036\` · الرؤية العشرية · لوحة شخصية

---

## 🚀 ابدأ يومك

### 🎯 التنفيذ اليومي

- **المهام** · اختر ثلاث أولويات.
- **المشاريع** · حدد الخطوة التالية.

### 🌱 العادات والتأمل

- **سجل العادات** · سجل إنجازك.
- **اليوميات** · راجع يومك.

### 🧭 التخطيط والمراجعة

- **الأهداف** · راجع تقدمك.
- **المراجعات** · صحح المسار.

## 🧭 وجهتك

- **الرؤية الشخصية:** أين تريد أن تصل بنهاية 2036؟
- **الأهداف:** النتائج التي ستقيس بها تقدمك.
- **مجالات الحياة:** حافظ على التوازن بين المجالات التسعة.

## 📌 طريقة استخدام اللوحة

- استخدم بطاقات المشاريع لتعرف ما هو نشط وما ينتظر.
- اسحب المهام بين مراحل التنفيذ لتحديث حالتها.
- افتح بطاقة الهدف لتراجع مؤشر النجاح والمشاريع المرتبطة.
- استخدم تقويم العادات للتسجيل اليومي.
- اترك الجداول التفصيلية لإدخال البيانات والتحليل، وليس كواجهة يومية.

---

*قاعدة بسيطة: إذا لم يخدم العمل هدفاً أو قيمة مهمة، فتوقف واسأل لماذا تفعله.*

## 🗂️ صفحات النظام
`,
  },
  {
    key: 'dashboard',
    title: 'لوحة التحكم | Dashboard',
    markdown: `> نقطة البداية اليومية لإدارة وقتك وأولوياتك ومتابعة تقدمك.

## اليوم

ابدأ بمراجعة المهام المستحقة، ثم حدد أهم ثلاث أولويات.

## التنفيذ

تابع المهام والمشاريع النشطة من لوحات Kanban في قاعدتي المهام والمشاريع.

## الأهداف

راجع الأهداف التي تعمل عليها حالياً، وتأكد أن كل مشروع يخدم نتيجة مهمة.

## العادات

سجل تنفيذ العادات في تقويم سجل العادات.

## مراجعة المال

سجل الدخل والمصروف والادخار عند حدوثها.

## 🗂️ صفحات النظام
`,
  },
  {
    key: 'vision',
    title: 'الرؤية الشخصية | 2027–2036',
    markdown: `## من أريد أن أكون في نهاية 2036؟

اكتب وصفاً لحياتك في المجالات التسعة، بما يشمل نوع العمل والمسؤولية المهنية، الاستقلال المالي، الأعمال، الصحة، الأسرة، التعلم، التجارب، الأثر الاجتماعي، والقيم.

## رسالتي الشخصية

ما الأثر الذي أريد أن أتركه؟ وما الذي يجعل حياتي ذات معنى؟

## معايير النجاح

- المهنة والتطور الوظيفي
- الاستقلال المالي
- ريادة الأعمال والمشاريع
- الصحة واللياقة
- الأسرة والعلاقات
- التعلم والنمو الشخصي
- نمط الحياة والسفر والتجارب
- العلاقات الاجتماعية والمساهمة المجتمعية
- القيم والجانب الروحي

## مبادئي غير القابلة للتنازل

اكتب القيم والحدود التي تريد أن توجه قراراتك خلال السنوات العشر.

## محطات الرؤية

- 2027–2028: التأسيس وبناء العادات والاتجاه.
- 2029–2031: التوسع وتعميق النتائج.
- 2032–2034: ترسيخ الاستقلال والأثر.
- 2035–2036: مراجعة الرؤية وتحقيق المحطات النهائية.

هذه المحطات إطار تخطيطي أولي وليست التزامات أو أهدافاً محددة.

## 🗂️ صفحات النظام
`,
  },
];

// links appended at the end of each page (keys: main + SUBPAGES keys)
export const LINKS = {
  main: ['home', 'dashboard', 'vision'],
  home: ['main', 'dashboard', 'vision'],
  dashboard: ['main', 'home', 'vision'],
  vision: ['main', 'home', 'dashboard'],
};
